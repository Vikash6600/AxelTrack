-- Read-only compatibility check for AxlePulse. Run in the Supabase SQL Editor.
-- Checks installed function signatures and implementation markers, not deployment history.
with routines as (
  select proname, pronargs, proargnames, prosrc
  from pg_catalog.pg_proc
  where pronamespace = 'public'::regnamespace
)
select
  to_regclass('public.vehicles') is not null and
  to_regclass('public.trips') is not null and
  to_regclass('public.sync_mutations') is not null as core_tables_present,
  exists (select from routines where proname = 'rpc_add_or_update_vehicle'
          and prosrc ilike '%v_vehicle.current_odometer,%current_date%'
          and prosrc not ilike '%current_odometer - 12000%')
  and (select count(distinct proname) from routines
       where proname in ('rpc_replace_tires','rpc_log_oil_service')
       and prosrc ilike '%user_id = auth.uid()%') = 2 as fleet_sync_0005,
  exists (select from routines where proname = 'rpc_log_handover_trip'
          and pronargs = 14 and 'p_trip_id' = any(proargnames))
  and not exists (select from routines where proname = 'rpc_log_handover_trip' and pronargs = 13)
  and to_regprocedure('public.rpc_update_trip(uuid,text,integer,numeric,text)') is not null
  as trip_edits_0006;
