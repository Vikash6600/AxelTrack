// Supabase Edge Function: fleet-alert-digest
// Aggregates warning (>=70%) and critical (>90%) tyre positions and oil intervals
// per organization for owner inspection (daily 07:00 IST digest or manual trigger).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

interface AlertItem {
  kind: 'tire' | 'oil';
  vehicle_id: string;
  reg_number: string;
  label: string;
  percent_used: number;
  remaining_km: number;
  severity: 'warning' | 'critical';
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST' && req.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!url || !serviceKey) {
    return new Response(JSON.stringify({ error: 'Missing Supabase environment variables' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const orgId = new URL(req.url).searchParams.get('org_id');
  const supabase = createClient(url, serviceKey);

  let vehicleQuery = supabase
    .from('vehicles')
    .select('id, org_id, reg_number, current_odometer')
    .is('deleted_at', null);

  if (orgId) vehicleQuery = vehicleQuery.eq('org_id', orgId);

  const [{ data: vehicles }, { data: tires }, { data: oils }] = await Promise.all([
    vehicleQuery,
    supabase.from('tire_positions').select('*'),
    supabase.from('oil_services').select('*'),
  ]);

  const vehicleMap = new Map((vehicles ?? []).map((v) => [v.id, v]));
  const alerts: AlertItem[] = [];

  for (const t of tires ?? []) {
    const v = vehicleMap.get(t.vehicle_id);
    if (!v) continue;
    const kmRun = Math.max(0, v.current_odometer - t.fitted_odo);
    const pct = Math.round((kmRun / Math.max(1, t.target_km)) * 1000) / 10;
    if (pct >= 70) {
      alerts.push({
        kind: 'tire',
        vehicle_id: v.id,
        reg_number: v.reg_number,
        label: `${t.axle_id} (${t.side} ${t.sub_position}) · ${t.brand}`,
        percent_used: pct,
        remaining_km: Math.max(0, t.target_km - kmRun),
        severity: pct > 90 ? 'critical' : 'warning',
      });
    }
  }

  for (const s of oils ?? []) {
    const v = vehicleMap.get(s.vehicle_id);
    if (!v) continue;
    const kmRun = Math.max(0, v.current_odometer - s.last_changed_odo);
    const pct = Math.round((kmRun / Math.max(1, s.interval_km)) * 1000) / 10;
    if (pct >= 70) {
      alerts.push({
        kind: 'oil',
        vehicle_id: v.id,
        reg_number: v.reg_number,
        label: s.service_type,
        percent_used: pct,
        remaining_km: Math.max(0, s.interval_km - kmRun),
        severity: pct > 90 ? 'critical' : 'warning',
      });
    }
  }

  alerts.sort((a, b) => b.percent_used - a.percent_used);

  return new Response(
    JSON.stringify({
      generated_at: new Date().toISOString(),
      critical_count: alerts.filter((a) => a.severity === 'critical').length,
      warning_count: alerts.filter((a) => a.severity === 'warning').length,
      alerts,
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );
});
