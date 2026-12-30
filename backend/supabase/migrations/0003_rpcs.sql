-- AxlePulse Fleet Telemetry — 0003 Atomic PL/pgSQL RPCs
-- Enforces monotonic odometers, generated trip mileage, and transactional updates.

-- ---------------------------------------------------------------------------
-- Helper: Provision Expected Tire Slots for a Wheel Config
-- ---------------------------------------------------------------------------
create or replace function public.fn_provision_vehicle_slots(
  p_org_id uuid,
  p_vehicle_id text,
  p_wheel_config text,
  p_current_odometer integer
)
returns void
language plpgsql
as $$
declare
  v_axles jsonb;
  v_axle jsonb;
  v_side text;
  v_pair_id text;
  v_sub text;
  v_slot_id text;
  v_is_dual boolean;
  v_axle_id text;
begin
  v_axles := case p_wheel_config
    when '10' then '[
      {"axle_id":"steer-1","isDual":false},
      {"axle_id":"rear-1","isDual":true},
      {"axle_id":"rear-2","isDual":true}
    ]'::jsonb
    when '12' then '[
      {"axle_id":"steer-1","isDual":false},
      {"axle_id":"steer-2","isDual":false},
      {"axle_id":"rear-1","isDual":true},
      {"axle_id":"rear-2","isDual":true}
    ]'::jsonb
    when '14' then '[
      {"axle_id":"steer-1","isDual":false},
      {"axle_id":"rear-1","isDual":true},
      {"axle_id":"rear-2","isDual":true},
      {"axle_id":"rear-3","isDual":true}
    ]'::jsonb
    when '14_lift' then '[
      {"axle_id":"steer-1","isDual":false},
      {"axle_id":"steer-2","isDual":false},
      {"axle_id":"rear-1","isDual":true},
      {"axle_id":"rear-2","isDual":true},
      {"axle_id":"lift-1","isDual":false}
    ]'::jsonb
    when '16' then '[
      {"axle_id":"steer-1","isDual":false},
      {"axle_id":"steer-2","isDual":false},
      {"axle_id":"rear-1","isDual":true},
      {"axle_id":"rear-2","isDual":true},
      {"axle_id":"rear-3","isDual":true}
    ]'::jsonb
    else null
  end;

  if v_axles is null then
    raise exception 'Unsupported wheel_config: %', p_wheel_config;
  end if;

  for v_axle in select * from jsonb_array_elements(v_axles) loop
    v_axle_id := v_axle->>'axle_id';
    v_is_dual := (v_axle->>'isDual')::boolean;

    foreach v_side in array array['L', 'R'] loop
      v_pair_id := format('%s__%s__%s', p_vehicle_id, v_axle_id, v_side);
      if not v_is_dual then
        v_slot_id := v_pair_id || '__single';
        insert into public.tire_positions (
          id, org_id, vehicle_id, axle_id, side, sub_position, pair_id,
          tire_type, brand, fitted_odo, fitted_date, target_km
        ) values (
          v_slot_id, p_org_id, p_vehicle_id, v_axle_id, v_side, 'single', v_pair_id,
          'Original', 'MRF Muscle Lug 295/90R20', p_current_odometer, current_date, 65000
        ) on conflict (vehicle_id, axle_id, side, sub_position) do nothing;
      else
        foreach v_sub in array array['outer', 'inner'] loop
          v_slot_id := format('%s__%s', v_pair_id, v_sub);
          insert into public.tire_positions (
            id, org_id, vehicle_id, axle_id, side, sub_position, pair_id,
            tire_type, brand, fitted_odo, fitted_date, target_km
          ) values (
            v_slot_id, p_org_id, p_vehicle_id, v_axle_id, v_side, v_sub, v_pair_id,
            'Original', 'MRF Muscle Lug 295/90R20', p_current_odometer, current_date, 65000
          ) on conflict (vehicle_id, axle_id, side, sub_position) do nothing;
        end loop;
      end if;
    end loop;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC 1: Log Handover Trip (Atomic Trip + Optional Driver + Vehicle Odo Sync)
-- ---------------------------------------------------------------------------
create or replace function public.rpc_log_handover_trip(
  p_org_id uuid,
  p_client_mutation_id text,
  p_vehicle_id text,
  p_driver_id text,
  p_new_driver_name text,
  p_new_driver_phone text,
  p_route_id text,
  p_route text,
  p_start_odo integer,
  p_end_odo integer,
  p_diesel_liters numeric,
  p_completed_at date,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cached jsonb;
  v_driver_id text;
  v_trip_id text;
  v_route_id text;
  v_vehicle public.vehicles%rowtype;
  v_result jsonb;
begin
  if not public.has_org_role(p_org_id, array['owner', 'manager', 'driver']) then
    raise exception 'Unauthorized for org %', p_org_id using errcode = '42501';
  end if;

  -- Idempotency check
  if p_client_mutation_id is not null and char_length(trim(p_client_mutation_id)) > 0 then
    select response_snapshot into v_cached
    from public.sync_mutations
    where client_mutation_id = p_client_mutation_id and status = 'applied';
    if v_cached is not null then
      return v_cached;
    end if;
  end if;

  if p_end_odo <= p_start_odo then
    raise exception 'Closing odometer (%) must be greater than starting odometer (%)', p_end_odo, p_start_odo
      using errcode = '22023';
  end if;
  if p_diesel_liters is null or p_diesel_liters <= 0 then
    raise exception 'Total diesel filled must be greater than 0 liters'
      using errcode = '22023';
  end if;

  select * into v_vehicle
  from public.vehicles
  where id = p_vehicle_id and org_id = p_org_id and deleted_at is null
  for update;

  if not found then
    raise exception 'Selected lorry (%) not found in organization', p_vehicle_id
      using errcode = 'P0002';
  end if;

  v_driver_id := nullif(trim(coalesce(p_driver_id, '')), '');
  if v_driver_id is null then
    if nullif(trim(coalesce(p_new_driver_name, '')), '') is null then
      raise exception 'Please select a driver or enter a new driver name' using errcode = '22023';
    end if;
    v_driver_id := 'drv-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
    insert into public.drivers (id, org_id, name, phone)
    values (
      v_driver_id,
      p_org_id,
      trim(p_new_driver_name),
      coalesce(nullif(trim(coalesce(p_new_driver_phone, '')), ''), '+91 —')
    );
  end if;

  -- Resolve route master if omitted
  v_route_id := nullif(trim(coalesce(p_route_id, '')), '');
  if v_route_id is null then
    select id into v_route_id
    from public.routes
    where org_id = p_org_id and deleted_at is null and lower(trim(name)) = lower(trim(p_route))
    limit 1;
  end if;

  v_trip_id := 'trip-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);

  insert into public.trips (
    id, org_id, vehicle_id, driver_id, route_id, route,
    start_odo, end_odo, diesel_liters, completed_at, notes
  ) values (
    v_trip_id, p_org_id, p_vehicle_id, v_driver_id, v_route_id, trim(p_route),
    p_start_odo, p_end_odo, p_diesel_liters, p_completed_at, nullif(trim(coalesce(p_notes, '')), '')
  );

  update public.vehicles
  set
    current_odometer = greatest(current_odometer, p_end_odo),
    active_route = trim(p_route),
    updated_at = now()
  where id = p_vehicle_id
  returning * into v_vehicle;

  select jsonb_build_object(
    'trip', (select row_to_json(t) from public.trips t where t.id = v_trip_id),
    'vehicle', row_to_json(v_vehicle),
    'driver', (select row_to_json(d) from public.drivers d where d.id = v_driver_id)
  ) into v_result;

  if p_client_mutation_id is not null and char_length(trim(p_client_mutation_id)) > 0 then
    insert into public.sync_mutations (client_mutation_id, org_id, user_id, action_type, payload, response_snapshot, status)
    values (
      p_client_mutation_id, p_org_id, auth.uid(), 'LOG_HANDOVER_TRIP',
      jsonb_build_object('vehicle_id', p_vehicle_id, 'start_odo', p_start_odo, 'end_odo', p_end_odo),
      v_result, 'applied'
    ) on conflict (client_mutation_id) do nothing;
  end if;

  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC 2: Replace Tyres (Archive Old Position -> History & Reset New Counter)
-- ---------------------------------------------------------------------------
create or replace function public.rpc_replace_tires(
  p_org_id uuid,
  p_client_mutation_id text,
  p_vehicle_id text,
  p_position_ids text[],
  p_tire_type text,
  p_brand text,
  p_fitted_odo integer,
  p_fitted_date date,
  p_target_km integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cached jsonb;
  v_pos public.tire_positions%rowtype;
  v_safe_odo integer;
  v_hist_id text;
  v_archived jsonb := '[]'::jsonb;
  v_updated jsonb := '[]'::jsonb;
  v_result jsonb;
begin
  if not public.has_org_role(p_org_id, array['owner', 'manager']) then
    raise exception 'Unauthorized for org %', p_org_id using errcode = '42501';
  end if;

  if p_client_mutation_id is not null and char_length(trim(p_client_mutation_id)) > 0 then
    select response_snapshot into v_cached
    from public.sync_mutations where client_mutation_id = p_client_mutation_id and status = 'applied';
    if v_cached is not null then return v_cached; end if;
  end if;

  if coalesce(array_length(p_position_ids, 1), 0) = 0 then
    raise exception 'At least one tyre position is required' using errcode = '22023';
  end if;
  if p_target_km <= 0 then
    raise exception 'Target km must be positive' using errcode = '22023';
  end if;

  for v_pos in
    select * from public.tire_positions
    where org_id = p_org_id and vehicle_id = p_vehicle_id and id = any (p_position_ids)
    for update
  loop
    v_safe_odo := greatest(p_fitted_odo, v_pos.fitted_odo);
    v_hist_id := 'th-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);

    insert into public.tire_history (
      id, org_id, vehicle_id, position_id, axle_id, side, sub_position, pair_id,
      tire_type, brand, fitted_odo, removed_odo, removed_date
    ) values (
      v_hist_id, p_org_id, v_pos.vehicle_id, v_pos.id, v_pos.axle_id, v_pos.side, v_pos.sub_position, v_pos.pair_id,
      v_pos.tire_type, v_pos.brand, v_pos.fitted_odo, v_safe_odo, p_fitted_date
    );

    update public.tire_positions
    set
      tire_type = p_tire_type,
      brand = trim(p_brand),
      fitted_odo = p_fitted_odo,
      fitted_date = p_fitted_date,
      target_km = p_target_km,
      updated_at = now()
    where id = v_pos.id
    returning * into v_pos;

    v_archived := v_archived || jsonb_build_array((select row_to_json(h) from public.tire_history h where h.id = v_hist_id));
    v_updated := v_updated || jsonb_build_array(row_to_json(v_pos));
  end loop;

  update public.vehicles
  set current_odometer = greatest(current_odometer, p_fitted_odo), updated_at = now()
  where id = p_vehicle_id and org_id = p_org_id;

  v_result := jsonb_build_object('archived', v_archived, 'updated_positions', v_updated);

  if p_client_mutation_id is not null and char_length(trim(p_client_mutation_id)) > 0 then
    insert into public.sync_mutations (client_mutation_id, org_id, user_id, action_type, payload, response_snapshot, status)
    values (
      p_client_mutation_id, p_org_id, auth.uid(), 'REPLACE_TIRES',
      jsonb_build_object('vehicle_id', p_vehicle_id, 'position_ids', p_position_ids),
      v_result, 'applied'
    ) on conflict (client_mutation_id) do nothing;
  end if;

  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC 3: Log Oil / Grease Service (Insert History + Reset Counter)
-- ---------------------------------------------------------------------------
create or replace function public.rpc_log_oil_service(
  p_org_id uuid,
  p_client_mutation_id text,
  p_service_id text,
  p_changed_odo integer,
  p_changed_date date,
  p_brand_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cached jsonb;
  v_service public.oil_services%rowtype;
  v_hist_id text;
  v_result jsonb;
begin
  if not public.has_org_role(p_org_id, array['owner', 'manager']) then
    raise exception 'Unauthorized for org %', p_org_id using errcode = '42501';
  end if;

  if p_client_mutation_id is not null and char_length(trim(p_client_mutation_id)) > 0 then
    select response_snapshot into v_cached
    from public.sync_mutations where client_mutation_id = p_client_mutation_id and status = 'applied';
    if v_cached is not null then return v_cached; end if;
  end if;

  select * into v_service
  from public.oil_services
  where id = p_service_id and org_id = p_org_id
  for update;

  if not found then
    raise exception 'Oil service (%) not found', p_service_id using errcode = 'P0002';
  end if;

  v_hist_id := 'oilh-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);

  insert into public.oil_service_history (
    id, org_id, oil_service_id, changed_odo, changed_date, brand_note
  ) values (
    v_hist_id, p_org_id, v_service.id, p_changed_odo, p_changed_date, nullif(trim(coalesce(p_brand_note, '')), '')
  );

  update public.oil_services
  set
    last_changed_odo = p_changed_odo,
    last_changed_date = p_changed_date,
    updated_at = now()
  where id = v_service.id
  returning * into v_service;

  update public.vehicles
  set current_odometer = greatest(current_odometer, p_changed_odo), updated_at = now()
  where id = v_service.vehicle_id;

  v_result := jsonb_build_object(
    'service', row_to_json(v_service),
    'history_entry', (select row_to_json(h) from public.oil_service_history h where h.id = v_hist_id)
  );

  if p_client_mutation_id is not null and char_length(trim(p_client_mutation_id)) > 0 then
    insert into public.sync_mutations (client_mutation_id, org_id, user_id, action_type, payload, response_snapshot, status)
    values (
      p_client_mutation_id, p_org_id, auth.uid(), 'LOG_OIL_SERVICE',
      jsonb_build_object('service_id', p_service_id, 'changed_odo', p_changed_odo),
      v_result, 'applied'
    ) on conflict (client_mutation_id) do nothing;
  end if;

  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC 4: Add Vehicle (Provision 10/12/14/14_lift/16 Tyres & 4 Oil Services)
-- ---------------------------------------------------------------------------
create or replace function public.rpc_add_or_update_vehicle(
  p_org_id uuid,
  p_vehicle_id text,
  p_reg_number text,
  p_wheel_config text,
  p_current_odometer integer,
  p_active_route text,
  p_status text,
  p_model_name text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id text;
  v_vehicle public.vehicles%rowtype;
  v_oil_types text[] := array['engine_oil', 'crown_oil', 'gearbox_oil', 'wheel_grease'];
  v_intervals integer[] := array[80000, 100000, 100000, 50000];
  v_idx integer;
begin
  if not public.has_org_role(p_org_id, array['owner', 'manager']) then
    raise exception 'Unauthorized for org %', p_org_id using errcode = '42501';
  end if;

  v_id := coalesce(
    nullif(trim(coalesce(p_vehicle_id, '')), ''),
    'veh-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)
  );

  insert into public.vehicles (
    id, org_id, reg_number, model_name, wheel_config, current_odometer, active_route, status
  ) values (
    v_id, p_org_id, upper(trim(p_reg_number)), nullif(trim(coalesce(p_model_name, '')), ''),
    p_wheel_config, p_current_odometer, coalesce(nullif(trim(coalesce(p_active_route, '')), ''), 'Namakkal Yard'),
    p_status
  )
  on conflict (id) do update set
    reg_number = excluded.reg_number,
    model_name = excluded.model_name,
    wheel_config = excluded.wheel_config,
    current_odometer = greatest(public.vehicles.current_odometer, excluded.current_odometer),
    active_route = excluded.active_route,
    status = excluded.status,
    updated_at = now()
  returning * into v_vehicle;

  perform public.fn_provision_vehicle_slots(p_org_id, v_id, p_wheel_config, v_vehicle.current_odometer);

  for v_idx in 1..4 loop
    insert into public.oil_services (
      id, org_id, vehicle_id, service_type, interval_km, last_changed_odo, last_changed_date
    ) values (
      v_id || '__' || v_oil_types[v_idx],
      p_org_id,
      v_id,
      v_oil_types[v_idx],
      v_intervals[v_idx],
      greatest(0, v_vehicle.current_odometer - 12000),
      current_date
    ) on conflict (vehicle_id, service_type) do nothing;
  end loop;

  return jsonb_build_object('vehicle', row_to_json(v_vehicle));
end;
$$;
