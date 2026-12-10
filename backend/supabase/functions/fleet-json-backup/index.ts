// Supabase Edge Function: fleet-json-backup
// Exports the full maintenance & mileage snapshot for an organization (no billing data).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async (req: Request) => {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const supabase = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const [vehicles, routes, drivers, trips, tire_positions, tire_history, oil_services, oil_history] =
    await Promise.all([
      supabase.from('vehicles').select('*').is('deleted_at', null),
      supabase.from('routes').select('*').is('deleted_at', null),
      supabase.from('drivers').select('*').is('deleted_at', null),
      supabase.from('trips').select('*').order('completed_at', { ascending: false }),
      supabase.from('tire_positions').select('*'),
      supabase.from('tire_history').select('*').order('removed_date', { ascending: false }),
      supabase.from('oil_services').select('*'),
      supabase.from('oil_service_history').select('*').order('changed_date', { ascending: false }),
    ]);

  const oilHistoryById = new Map<string, unknown[]>();
  for (const h of oil_history.data ?? []) {
    const arr = oilHistoryById.get(h.oil_service_id) ?? [];
    arr.push({
      id: h.id,
      changed_odo: h.changed_odo,
      changed_date: h.changed_date,
      brand_note: h.brand_note ?? undefined,
    });
    oilHistoryById.set(h.oil_service_id, arr);
  }

  const hydratedOils = (oil_services.data ?? []).map((s) => ({
    ...s,
    history: oilHistoryById.get(s.id) ?? [],
  }));

  return new Response(
    JSON.stringify({
      exported_at: new Date().toISOString(),
      schema_version: 'axlepulse.v1',
      fleet: {
        vehicles: vehicles.data ?? [],
        routes: routes.data ?? [],
        drivers: drivers.data ?? [],
        trips: trips.data ?? [],
        tire_positions: tire_positions.data ?? [],
        tire_history: tire_history.data ?? [],
        oil_services: hydratedOils,
      },
    }),
    {
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="axlepulse-backup-${new Date().toISOString().slice(0, 10)}.json"`,
      },
    }
  );
});
