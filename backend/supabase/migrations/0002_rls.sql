-- AxlePulse Fleet Telemetry — 0002 Row Level Security & Least-Privilege Grants

-- ---------------------------------------------------------------------------
-- Helper Functions
-- ---------------------------------------------------------------------------
create or replace function public.is_org_member(target_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.org_members m
    where m.org_id = target_org_id
      and m.user_id = auth.uid()
  );
$$;

create or replace function public.has_org_role(target_org_id uuid, allowed_roles text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.org_members m
    where m.org_id = target_org_id
      and m.user_id = auth.uid()
      and m.role = any (allowed_roles)
  );
$$;

-- ---------------------------------------------------------------------------
-- Enable RLS Across All Business Tables
-- ---------------------------------------------------------------------------
alter table public.organizations       enable row level security;
alter table public.org_members         enable row level security;
alter table public.user_preferences    enable row level security;
alter table public.vehicles            enable row level security;
alter table public.routes              enable row level security;
alter table public.drivers             enable row level security;
alter table public.trips               enable row level security;
alter table public.tire_positions      enable row level security;
alter table public.tire_history        enable row level security;
alter table public.oil_services        enable row level security;
alter table public.oil_service_history enable row level security;
alter table public.sync_mutations      enable row level security;

-- ---------------------------------------------------------------------------
-- Policies
-- ---------------------------------------------------------------------------
drop policy if exists orgs_member_select on public.organizations;
create policy orgs_member_select on public.organizations
  for select to authenticated using (public.is_org_member(id));

drop policy if exists org_members_select on public.org_members;
create policy org_members_select on public.org_members
  for select to authenticated using (public.is_org_member(org_id));

drop policy if exists org_members_owner_write on public.org_members;
create policy org_members_owner_write on public.org_members
  for all to authenticated
  using (public.has_org_role(org_id, array['owner']))
  with check (public.has_org_role(org_id, array['owner']));

drop policy if exists user_preferences_own on public.user_preferences;
create policy user_preferences_own on public.user_preferences
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array[
    'vehicles',
    'routes',
    'drivers',
    'trips',
    'tire_positions',
    'tire_history',
    'oil_services',
    'oil_service_history'
  ] loop
    execute format('drop policy if exists %1$s_member_select on public.%1$s', t);
    execute format(
      'create policy %1$s_member_select on public.%1$s for select to authenticated
         using (public.is_org_member(org_id))', t);

    execute format('drop policy if exists %1$s_staff_insert on public.%1$s', t);
    execute format(
      'create policy %1$s_staff_insert on public.%1$s for insert to authenticated
         with check (public.has_org_role(org_id, array[''owner'', ''manager'']))', t);

    execute format('drop policy if exists %1$s_staff_update on public.%1$s', t);
    execute format(
      'create policy %1$s_staff_update on public.%1$s for update to authenticated
         using (public.has_org_role(org_id, array[''owner'', ''manager'']))
         with check (public.has_org_role(org_id, array[''owner'', ''manager'']))', t);
  end loop;
end $$;

-- Trips: drivers may also log a handover trip (RPC still enforces validation)
drop policy if exists trips_driver_insert on public.trips;
create policy trips_driver_insert on public.trips
  for insert to authenticated
  with check (public.has_org_role(org_id, array['owner', 'manager', 'driver']));

-- Sync ledger: org members can read/insert idempotency records
drop policy if exists sync_mutations_member_select on public.sync_mutations;
create policy sync_mutations_member_select on public.sync_mutations
  for select to authenticated using (public.is_org_member(org_id));

drop policy if exists sync_mutations_member_insert on public.sync_mutations;
create policy sync_mutations_member_insert on public.sync_mutations
  for insert to authenticated with check (public.is_org_member(org_id));

-- ---------------------------------------------------------------------------
-- Least-Privilege Table Grants (No hard DELETE exposed to clients)
-- ---------------------------------------------------------------------------
revoke all on public.organizations, public.org_members, public.user_preferences,
              public.vehicles, public.routes, public.drivers, public.trips,
              public.tire_positions, public.tire_history, public.oil_services,
              public.oil_service_history, public.sync_mutations
  from anon, authenticated;

grant select on public.organizations, public.org_members to authenticated;
grant select, insert, update on public.user_preferences, public.vehicles, public.routes,
  public.drivers, public.trips, public.tire_positions, public.tire_history,
  public.oil_services, public.oil_service_history to authenticated;
grant select, insert on public.sync_mutations to authenticated;
