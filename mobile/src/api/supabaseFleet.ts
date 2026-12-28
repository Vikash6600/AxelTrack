import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  Driver,
  FleetState,
  OilService,
  OilServiceRecord,
  RouteMaster,
  TireHistoryRecord,
  TirePosition,
  Trip,
  Vehicle,
} from '../types/fleet';
import type { BackendPreferences, SyncActionType } from './fleetApi';
import { isSupabaseConfigured, supabase, supabaseUrl } from './supabaseClient';

export interface SupabaseOrgContext {
  userId: string;
  orgId: string;
  orgName: string;
  role: 'owner' | 'manager' | 'driver';
}

export async function fetchOrgMembership(
  userId: string
): Promise<{ ok: true; membership: SupabaseOrgContext } | { ok: false; error: string }> {
  if (!isSupabaseConfigured) {
    return { ok: false, error: 'Supabase is not configured in mobile/.env.' };
  }

  const key = JSON.stringify(['axlepulse_membership', supabaseUrl, userId]);
  const { data: memberRow, error: memberErr, status } = await supabase
    .from('org_members')
    .select('org_id, role')
    .eq('user_id', userId)
    .order('created_at')
    .limit(1)
    .maybeSingle();

  // Only a transport failure can use the signed-in user's last successful membership.
  if (memberErr && status === 0) {
    try {
      const raw = await AsyncStorage.getItem(key);
      const cached = raw && JSON.parse(raw);
      if (cached?.userId === userId && cached.orgId) return { ok: true, membership: cached };
    } catch { /* Fall through to the authentication error. */ }
  }
  if (memberErr) {
    return { ok: false, error: memberErr.message };
  }
  if (!memberRow) {
    try { await AsyncStorage.removeItem(key); } catch { /* No storage available. */ }
    return {
      ok: false,
      error:
        'Your account is signed in, but not yet linked in public.org_members. Run the SQL INSERT into public.org_members.',
    };
  }

  const { data: orgRow } = await supabase
    .from('organizations')
    .select('name')
    .eq('id', memberRow.org_id)
    .maybeSingle();

  const membership: SupabaseOrgContext = {
      userId,
      orgId: String(memberRow.org_id),
      orgName: orgRow?.name || 'AxlePulse Fleet',
      role: memberRow.role as 'owner' | 'manager' | 'driver',
  };
  try { await AsyncStorage.setItem(key, JSON.stringify(membership)); } catch { /* Online only. */ }
  return { ok: true, membership };
}

export async function fetchSupabaseSnapshot(
  ctx: { userId: string; orgId: string }
): Promise<{ data: FleetState; preferences?: BackendPreferences }> {
  const [
    vehiclesRes,
    routesRes,
    driversRes,
    tripsRes,
    tiresRes,
    tireHistRes,
    oilsRes,
    oilHistRes,
    prefsRes,
  ] = await Promise.all([
    supabase
      .from('vehicles')
      .select('id, reg_number, model_name, wheel_config, current_odometer, active_route, status')
      .eq('org_id', ctx.orgId)
      .is('deleted_at', null)
      .order('created_at', { ascending: true }),
    supabase
      .from('routes')
      .select('id, name, approx_distance_km, target_mileage_kml')
      .eq('org_id', ctx.orgId)
      .is('deleted_at', null)
      .order('name', { ascending: true }),
    supabase
      .from('drivers')
      .select('id, name, phone')
      .eq('org_id', ctx.orgId)
      .is('deleted_at', null)
      .order('name', { ascending: true }),
    supabase
      .from('trips')
      .select(
        'id, vehicle_id, driver_id, route_id, route, start_odo, end_odo, distance_km, diesel_liters, avg_mileage, completed_at, notes'
      )
      .eq('org_id', ctx.orgId)
      .order('completed_at', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('tire_positions')
      .select(
        'id, vehicle_id, axle_id, side, sub_position, pair_id, tire_type, brand, fitted_odo, fitted_date, target_km'
      )
      .eq('org_id', ctx.orgId),
    supabase
      .from('tire_history')
      .select(
        'id, vehicle_id, position_id, axle_id, side, sub_position, pair_id, tire_type, brand, fitted_odo, removed_odo, total_km_run, removed_date'
      )
      .eq('org_id', ctx.orgId)
      .order('removed_date', { ascending: false }),
    supabase
      .from('oil_services')
      .select('id, vehicle_id, service_type, interval_km, last_changed_odo, last_changed_date')
      .eq('org_id', ctx.orgId),
    supabase
      .from('oil_service_history')
      .select('id, oil_service_id, changed_odo, changed_date, brand_note')
      .eq('org_id', ctx.orgId)
      .order('changed_date', { ascending: false }),
    supabase
      .from('user_preferences')
      .select('theme_mode, home_sections')
      .eq('user_id', ctx.userId)
      .maybeSingle(),
  ]);

  for (const res of [
    vehiclesRes,
    routesRes,
    driversRes,
    tripsRes,
    tiresRes,
    tireHistRes,
    oilsRes,
    oilHistRes,
  ]) {
    if (res.error) throw new Error(res.error.message);
  }

  const historyByService = new Map<string, OilServiceRecord[]>();
  for (const h of oilHistRes.data ?? []) {
    const arr = historyByService.get(String(h.oil_service_id)) ?? [];
    arr.push({
      id: String(h.id),
      changed_odo: Number(h.changed_odo),
      changed_date: String(h.changed_date),
      brand_note: h.brand_note ?? undefined,
    });
    historyByService.set(String(h.oil_service_id), arr);
  }

  const vehicles: Vehicle[] = (vehiclesRes.data ?? []).map((v) => ({
    id: String(v.id),
    reg_number: String(v.reg_number),
    model_name: v.model_name ?? undefined,
    wheel_config: v.wheel_config as Vehicle['wheel_config'],
    current_odometer: Number(v.current_odometer),
    active_route: String(v.active_route),
    status: v.status as Vehicle['status'],
  }));

  const routes: RouteMaster[] = (routesRes.data ?? []).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    approx_distance_km: Number(r.approx_distance_km),
    target_mileage_kml: Number(r.target_mileage_kml),
  }));

  const drivers: Driver[] = (driversRes.data ?? []).map((d) => ({
    id: String(d.id),
    name: String(d.name),
    phone: String(d.phone),
  }));

  const trips: Trip[] = (tripsRes.data ?? []).map((t) => ({
    id: String(t.id),
    vehicle_id: String(t.vehicle_id),
    driver_id: String(t.driver_id),
    route_id: t.route_id ? String(t.route_id) : undefined,
    route: String(t.route),
    start_odo: Number(t.start_odo),
    end_odo: Number(t.end_odo),
    distance_km: Number(t.distance_km),
    diesel_liters: Number(t.diesel_liters),
    avg_mileage: Number(t.avg_mileage),
    completed_at: String(t.completed_at),
    notes: t.notes ?? undefined,
  }));

  const tire_positions: TirePosition[] = (tiresRes.data ?? []).map((t) => ({
    id: String(t.id),
    vehicle_id: String(t.vehicle_id),
    axle_id: String(t.axle_id),
    side: t.side as TirePosition['side'],
    sub_position: t.sub_position as TirePosition['sub_position'],
    pair_id: String(t.pair_id),
    tire_type: t.tire_type as TirePosition['tire_type'],
    brand: String(t.brand),
    fitted_odo: Number(t.fitted_odo),
    fitted_date: String(t.fitted_date),
    target_km: Number(t.target_km),
  }));

  const tire_history: TireHistoryRecord[] = (tireHistRes.data ?? []).map((h) => ({
    id: String(h.id),
    vehicle_id: String(h.vehicle_id),
    position_id: String(h.position_id),
    axle_id: String(h.axle_id),
    side: h.side as TireHistoryRecord['side'],
    sub_position: h.sub_position as TireHistoryRecord['sub_position'],
    pair_id: String(h.pair_id),
    tire_type: h.tire_type as TireHistoryRecord['tire_type'],
    brand: String(h.brand),
    fitted_odo: Number(h.fitted_odo),
    removed_odo: Number(h.removed_odo),
    total_km_run: Number(h.total_km_run),
    removed_date: String(h.removed_date),
  }));

  const oil_services: OilService[] = (oilsRes.data ?? []).map((s) => ({
    id: String(s.id),
    vehicle_id: String(s.vehicle_id),
    service_type: s.service_type as OilService['service_type'],
    interval_km: Number(s.interval_km),
    last_changed_odo: Number(s.last_changed_odo),
    last_changed_date: String(s.last_changed_date),
    history: historyByService.get(String(s.id)) ?? [],
  }));

  const preferences = prefsRes.data
    ? {
        theme_mode: (prefsRes.data.theme_mode || 'light') as BackendPreferences['theme_mode'],
        home_sections: {
          heroMileage: true,
          quickActions: true,
          fleetLorries: true,
          needsAction: true,
          lastHandover: true,
          ...(prefsRes.data.home_sections ?? {}),
        },
      }
    : undefined;

  return {
    data: {
      vehicles,
      routes,
      drivers,
      trips,
      tire_positions,
      tire_history,
      oil_services,
    },
    preferences,
  };
}

export async function executeSupabaseMutation(
  ctx: { userId: string; orgId: string },
  actionType: SyncActionType,
  payload: Record<string, unknown>,
  clientMutationId: string
): Promise<void> {
  switch (actionType) {
    case 'ADD_VEHICLE': {
      const { error } = await supabase.rpc('rpc_add_or_update_vehicle', {
        p_org_id: ctx.orgId,
        p_vehicle_id: (payload.id as string) ?? null,
        p_reg_number: String(payload.reg_number ?? ''),
        p_wheel_config: String(payload.wheel_config ?? '10'),
        p_current_odometer: Math.round(Number(payload.current_odometer ?? 0)),
        p_active_route: String(payload.active_route ?? 'Namakkal Yard'),
        p_status: String(payload.status ?? 'At Yard'),
        p_model_name: (payload.model_name as string) ?? null,
      });
      if (error) throw new Error(error.message);
      return;
    }

    case 'UPDATE_VEHICLE': {
      const vehicleId = String(payload.vehicleId ?? '');
      const patch = (payload.patch ?? payload) as Record<string, unknown>;
      const { data: existing, error: fetchErr } = await supabase
        .from('vehicles')
        .select('*')
        .eq('id', vehicleId)
        .eq('org_id', ctx.orgId)
        .single();
      if (fetchErr || !existing) throw new Error(fetchErr?.message ?? 'Vehicle not found');

      const { error } = await supabase.rpc('rpc_add_or_update_vehicle', {
        p_org_id: ctx.orgId,
        p_vehicle_id: vehicleId,
        p_reg_number: String(patch.reg_number ?? existing.reg_number),
        p_wheel_config: String(patch.wheel_config ?? existing.wheel_config),
        p_current_odometer: Math.round(Number(patch.current_odometer ?? existing.current_odometer)),
        p_active_route: String(patch.active_route ?? existing.active_route),
        p_status: String(patch.status ?? existing.status),
        p_model_name: (patch.model_name as string | undefined) ?? existing.model_name ?? null,
      });
      if (error) throw new Error(error.message);
      return;
    }

    case 'ADD_ROUTE': {
      const { error } = await supabase.from('routes').upsert({
        id: String(payload.id ?? `rte-${Date.now().toString(36)}`),
        org_id: ctx.orgId,
        name: String(payload.name ?? '').trim(),
        approx_distance_km: Math.round(Number(payload.approx_distance_km ?? 1)),
        target_mileage_kml: Number(payload.target_mileage_kml ?? 4),
      }, { onConflict: 'id', ignoreDuplicates: true });
      if (error) throw new Error(error.message);
      return;
    }

    case 'UPDATE_ROUTE': {
      const { error } = await supabase
        .from('routes')
        .update({
          name: String(payload.name ?? '').trim(),
          approx_distance_km: Math.round(Number(payload.approx_distance_km ?? 1)),
          target_mileage_kml: Number(payload.target_mileage_kml ?? 4),
          updated_at: new Date().toISOString(),
        })
        .eq('id', String(payload.routeId))
        .eq('org_id', ctx.orgId);
      if (error) throw new Error(error.message);
      return;
    }

    case 'DELETE_ROUTE': {
      const { error } = await supabase
        .from('routes')
        .update({ deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq('id', String(payload.routeId))
        .eq('org_id', ctx.orgId);
      if (error) throw new Error(error.message);
      return;
    }

    case 'ADD_DRIVER': {
      const { error } = await supabase.from('drivers').upsert({
        id: String(payload.id ?? `drv-${Date.now().toString(36)}`),
        org_id: ctx.orgId,
        name: String(payload.name ?? '').trim(),
        phone: String(payload.phone ?? '+91 —').trim() || '+91 —',
      }, { onConflict: 'id', ignoreDuplicates: true });
      if (error) throw new Error(error.message);
      return;
    }

    case 'UPDATE_DRIVER': {
      const { error } = await supabase
        .from('drivers')
        .update({
          name: String(payload.name ?? '').trim(),
          phone: String(payload.phone ?? '+91 —').trim() || '+91 —',
          updated_at: new Date().toISOString(),
        })
        .eq('id', String(payload.driverId))
        .eq('org_id', ctx.orgId);
      if (error) throw new Error(error.message);
      return;
    }

    case 'UPDATE_TRIP': {
      const { error } = await supabase.rpc('rpc_update_trip', {
        p_org_id: ctx.orgId,
        p_client_mutation_id: clientMutationId,
        p_trip_id: payload.trip_id,
        p_end_odo: payload.end_odo,
        p_diesel_liters: payload.diesel_liters,
      });
      if (error) throw new Error(error.message);
      return;
    }

    case 'LOG_HANDOVER_TRIP': {
      const { error } = await supabase.rpc('rpc_log_handover_trip', {
        p_trip_id: payload.trip_id ?? null,
        p_org_id: ctx.orgId,
        p_client_mutation_id: clientMutationId,
        p_vehicle_id: String(payload.vehicle_id ?? ''),
        p_driver_id: (payload.driver_id as string) ?? null,
        p_new_driver_name: (payload.new_driver_name as string) ?? null,
        p_new_driver_phone: (payload.new_driver_phone as string) ?? null,
        p_route_id: (payload.route_id as string) ?? null,
        p_route: String(payload.route ?? ''),
        p_start_odo: Math.round(Number(payload.start_odo ?? 0)),
        p_end_odo: Math.round(Number(payload.end_odo ?? 0)),
        p_diesel_liters: Number(payload.diesel_liters ?? 0),
        p_completed_at: String(payload.completed_at ?? new Date().toISOString().slice(0, 10)),
        p_notes: (payload.notes as string) ?? null,
      });
      if (error) throw new Error(error.message);
      return;
    }

    case 'REPLACE_TIRES': {
      const { error } = await supabase.rpc('rpc_replace_tires', {
        p_org_id: ctx.orgId,
        p_client_mutation_id: clientMutationId,
        p_vehicle_id: String(payload.vehicleId ?? ''),
        p_position_ids: (payload.positionIds as string[]) ?? [],
        p_tire_type: String(payload.tire_type ?? 'Original'),
        p_brand: String(payload.brand ?? ''),
        p_fitted_odo: Math.round(Number(payload.fitted_odo ?? 0)),
        p_fitted_date: String(payload.fitted_date ?? new Date().toISOString().slice(0, 10)),
        p_target_km: Math.round(Number(payload.target_km ?? 65000)),
      });
      if (error) throw new Error(error.message);
      return;
    }

    case 'UPDATE_TIRE_TARGET': {
      const positionIds = (payload.positionIds as string[]) ?? [];
      const targetKm = Math.round(Number(payload.target_km ?? payload.targetKm ?? 65000));
      const { error } = await supabase
        .from('tire_positions')
        .update({ target_km: targetKm, updated_at: new Date().toISOString() })
        .in('id', positionIds)
        .eq('org_id', ctx.orgId);
      if (error) throw new Error(error.message);
      return;
    }

    case 'LOG_OIL_SERVICE': {
      const { error } = await supabase.rpc('rpc_log_oil_service', {
        p_org_id: ctx.orgId,
        p_client_mutation_id: clientMutationId,
        p_service_id: String(payload.serviceId ?? ''),
        p_changed_odo: Math.round(Number(payload.changed_odo ?? 0)),
        p_changed_date: String(payload.changed_date ?? new Date().toISOString().slice(0, 10)),
        p_brand_note: (payload.brand_note as string) ?? null,
      });
      if (error) throw new Error(error.message);
      return;
    }

    case 'UPDATE_OIL_INTERVAL': {
      const { error } = await supabase
        .from('oil_services')
        .update({
          interval_km: Math.round(Number(payload.interval_km ?? 50000)),
          updated_at: new Date().toISOString(),
        })
        .eq('id', String(payload.serviceId))
        .eq('org_id', ctx.orgId);
      if (error) throw new Error(error.message);
      return;
    }

    case 'UPDATE_PREFERENCES': {
      const patch: Record<string, unknown> = {
        user_id: ctx.userId,
        org_id: ctx.orgId,
        updated_at: new Date().toISOString(),
      };
      if (payload.theme_mode) patch.theme_mode = payload.theme_mode;
      if (payload.home_sections) patch.home_sections = payload.home_sections;

      const { error } = await supabase
        .from('user_preferences')
        .upsert(patch, { onConflict: 'user_id' });
      if (error) throw new Error(error.message);
      return;
    }
  }
}
