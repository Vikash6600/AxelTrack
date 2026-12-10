-- AxlePulse — Fresh Production Org Setup (NO Sample / NO Transactional Data)
-- Run this in Supabase SQL Editor if you want a completely clean database with ONLY:
--   1. Your Fleet Organization (`public.organizations`)
--   2. Your Owner Login Link (`public.org_members`)
-- And ZERO sample lorries, trips, tyres, oil records, routes, or drivers.
--
-- Replace the email and organization name below before clicking Run.

do $$
declare
  v_org_id uuid := '11111111-1111-4111-8111-111111111111'::uuid;
  v_org_name text := 'My Lorry Fleet';
  v_city text := 'Namakkal';
  v_owner_email text := 'your-owner-email@example.com';
  v_user_id uuid;
begin
  -- 1. Create or rename the organization master
  insert into public.organizations (id, name, city)
  values (v_org_id, v_org_name, v_city)
  on conflict (id) do update
    set name = excluded.name,
        city = excluded.city,
        updated_at = now();

  -- 2. Wipe any demo/sample or transactional rows cleanly (if 0004_seed was run earlier)
  delete from public.sync_mutations where org_id = v_org_id;
  delete from public.trips where org_id = v_org_id;
  delete from public.tire_history where org_id = v_org_id;
  delete from public.tire_positions where org_id = v_org_id;
  delete from public.oil_service_history where org_id = v_org_id;
  delete from public.oil_services where org_id = v_org_id;
  delete from public.vehicles where org_id = v_org_id;
  delete from public.routes where org_id = v_org_id;
  delete from public.drivers where org_id = v_org_id;

  -- 3. Link your Supabase Auth login as owner
  select id into v_user_id
  from auth.users
  where lower(email) = lower(trim(v_owner_email))
  limit 1;

  if v_user_id is null then
    raise exception 'No user found in auth.users for email %. Create the user in Authentication -> Users first.', v_owner_email;
  end if;

  insert into public.org_members (org_id, user_id, role)
  values (v_org_id, v_user_id, 'owner')
  on conflict (org_id, user_id) do update
    set role = 'owner';
end $$;
