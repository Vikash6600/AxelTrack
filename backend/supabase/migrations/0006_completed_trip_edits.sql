-- Replace the old signature to keep PostgREST resolution unambiguous.
-- Its original arguments still work because p_trip_id defaults to null.
drop function if exists public.rpc_log_handover_trip(uuid, text, text, text, text, text, text, text, integer, integer, numeric, date, text);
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
  p_notes text default null,
  p_trip_id text default null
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
    perform pg_advisory_xact_lock(hashtextextended(p_client_mutation_id, 0));
    select response_snapshot into v_cached
    from public.sync_mutations
    where org_id = p_org_id and user_id = auth.uid() and client_mutation_id = p_client_mutation_id and action_type = 'LOG_HANDOVER_TRIP' and status = 'applied';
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
    -- The client reserves the new driver's ID as this trip's mutation key.
    v_driver_id := case when p_client_mutation_id ~ '^drv-[a-zA-Z0-9-]{1,70}$'
      then p_client_mutation_id
      else 'drv-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10) end;
    insert into public.drivers (id, org_id, name, phone)
    values (
      v_driver_id,
      p_org_id,
      trim(p_new_driver_name),
      coalesce(nullif(trim(coalesce(p_new_driver_phone, '')), ''), '+91 —')
    );
  end if;

  if not exists (select 1 from public.drivers where id = v_driver_id and org_id = p_org_id and deleted_at is null) then
    raise exception 'Driver not found in this fleet';
  end if;

  -- Resolve route master if omitted
  v_route_id := nullif(trim(coalesce(p_route_id, '')), '');
  if v_route_id is null then
    select id into v_route_id
    from public.routes
    where org_id = p_org_id and deleted_at is null and lower(trim(name)) = lower(trim(p_route))
    limit 1;
  end if;

  if v_route_id is not null and not exists (
    select 1 from public.routes where id = v_route_id and org_id = p_org_id and deleted_at is null
  ) then raise exception 'Route not found in this fleet'; end if;

  v_trip_id := coalesce(trim(p_trip_id), 'trip-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));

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
    active_route = case when p_end_odo >= current_odometer then trim(p_route) else active_route end,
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
    );
  end if;

  return v_result;
end;
$$;

create or replace function public.rpc_update_trip(
  p_org_id uuid,
  p_trip_id text,
  p_end_odo integer,
  p_diesel_liters numeric,
  p_client_mutation_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trip public.trips%rowtype;
  v_vehicle public.vehicles%rowtype;
  v_result jsonb;
begin
  if not public.has_org_role(p_org_id, array['owner', 'manager']) then
    raise exception 'Only fleet owners and managers can edit completed trips' using errcode = '42501';
  end if;

  if nullif(trim(p_client_mutation_id), '') is not null then
    perform pg_advisory_xact_lock(hashtextextended(p_client_mutation_id, 0));
    select response_snapshot into v_result from public.sync_mutations
    where org_id = p_org_id and user_id = auth.uid() and client_mutation_id = p_client_mutation_id
      and action_type = 'UPDATE_TRIP' and status = 'applied';
    if found then return v_result; end if;
  end if;

  -- Serialize handovers and corrections for the same lorry.
  select v.* into v_vehicle from public.vehicles v
  join public.trips t on t.vehicle_id = v.id and t.org_id = v.org_id
  where t.id = p_trip_id and t.org_id = p_org_id and v.deleted_at is null for update of v;
  if not found then raise exception 'Trip not found in this fleet' using errcode = 'P0002'; end if;
  select * into strict v_trip from public.trips where id = p_trip_id and org_id = p_org_id for update;

  if p_end_odo is null or p_end_odo <= v_trip.start_odo then
    raise exception 'Closing odometer must exceed starting odometer' using errcode = '22023';
  end if;
  if p_diesel_liters is null or p_diesel_liters < 0.1 or round(p_diesel_liters, 2) >= 100000000 then
    raise exception 'Enter a valid diesel amount of at least 0.1 liters' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.trips where org_id = p_org_id and vehicle_id = v_vehicle.id
      and id <> p_trip_id and start_odo >= v_trip.end_odo and start_odo < p_end_odo
  ) then
    raise exception 'Closing odometer exceeds the start of another trip' using errcode = '22023';
  end if;

  update public.trips set end_odo = p_end_odo, diesel_liters = round(p_diesel_liters, 2)
  where id = v_trip.id and org_id = p_org_id returning * into v_trip;
  if p_end_odo > v_vehicle.current_odometer then
    update public.vehicles set current_odometer = p_end_odo, updated_at = now()
    where id = v_vehicle.id and org_id = p_org_id returning * into v_vehicle;
  end if;

  v_result := jsonb_build_object('trip', to_jsonb(v_trip), 'vehicle', to_jsonb(v_vehicle));
  if nullif(trim(p_client_mutation_id), '') is not null then
    insert into public.sync_mutations (client_mutation_id, org_id, user_id, action_type, payload, response_snapshot, status)
    values (p_client_mutation_id, p_org_id, auth.uid(), 'UPDATE_TRIP',
      jsonb_build_object('trip_id', p_trip_id, 'end_odo', p_end_odo, 'diesel_liters', v_trip.diesel_liters),
      v_result, 'applied');
  end if;
  return v_result;
end;
$$;

revoke all on function public.rpc_update_trip(uuid, text, integer, numeric, text) from public;
grant execute on function public.rpc_update_trip(uuid, text, integer, numeric, text) to authenticated;
