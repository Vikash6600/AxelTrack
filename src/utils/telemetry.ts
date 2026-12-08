import type {
  Driver,
  HealthStatus,
  OilService,
  OilServiceType,
  RouteMaster,
  TirePosition,
  Trip,
  Vehicle,
} from '../types/fleet';

export const DEFAULT_TIRE_TARGET_KM = {
  Original: 65000,
  Retreaded: 40000,
} as const;

export const OIL_SERVICE_META: Record<
  OilServiceType,
  { label: string; shortLabel: string; subtitle: string; defaultIntervalKm: number }
> = {
  engine_oil: {
    label: 'Engine Oil',
    shortLabel: 'Engine',
    subtitle: '15W-40 Heavy Duty + Filter',
    defaultIntervalKm: 80000,
  },
  crown_oil: {
    label: 'Crown (Differential) Oil',
    shortLabel: 'Crown',
    subtitle: '85W-140 Hypoid Gear Oil',
    defaultIntervalKm: 100000,
  },
  gearbox_oil: {
    label: 'Gearbox Oil',
    shortLabel: 'Gearbox',
    subtitle: '80W-90 Transmission Fluid',
    defaultIntervalKm: 100000,
  },
  wheel_grease: {
    label: 'Wheel Hub Grease',
    shortLabel: 'Grease',
    subtitle: 'AP3 / Lithium Complex Repack',
    defaultIntervalKm: 50000,
  },
};

export function getHealthStatus(percentUsed: number): HealthStatus {
  if (percentUsed > 90) return 'critical';
  if (percentUsed >= 70) return 'warning';
  return 'healthy';
}

export function getHealthLabel(status: HealthStatus): string {
  switch (status) {
    case 'healthy':
      return 'Good';
    case 'warning':
      return 'Due Soon';
    case 'critical':
      return 'Change Now';
  }
}

export function getOilHealthLabel(status: HealthStatus): string {
  switch (status) {
    case 'healthy':
      return 'Good';
    case 'warning':
      return 'Service Soon';
    case 'critical':
      return 'Overdue';
  }
}

export interface TireTelemetry {
  kmRun: number;
  targetKm: number;
  percentUsed: number;
  remainingKm: number;
  health: HealthStatus;
}

export function computeTireTelemetry(
  tire: Pick<TirePosition, 'fitted_odo' | 'target_km'>,
  currentOdometer: number
): TireTelemetry {
  const safeTarget = tire.target_km > 0 ? tire.target_km : 1;
  const kmRun = Math.max(0, currentOdometer - tire.fitted_odo);
  const rawPercent = (kmRun / safeTarget) * 100;
  const percentUsed = Math.max(0, Math.round(rawPercent * 10) / 10);
  const remainingKm = Math.max(0, tire.target_km - kmRun);
  const health = getHealthStatus(percentUsed);

  return {
    kmRun,
    targetKm: tire.target_km,
    percentUsed,
    remainingKm,
    health,
  };
}

export interface PairTelemetry {
  tires: TirePosition[];
  primary: TirePosition;
  kmRun: number;
  targetKm: number;
  percentUsed: number;
  remainingKm: number;
  health: HealthStatus;
  hasSplitWear: boolean;
}

export function computePairTelemetry(
  tiresInPair: TirePosition[],
  currentOdometer: number
): PairTelemetry | null {
  if (tiresInPair.length === 0) return null;

  const sorted = [...tiresInPair].sort((a, b) =>
    a.sub_position === 'outer' ? -1 : b.sub_position === 'outer' ? 1 : 0
  );
  const metrics = sorted.map((t) => ({
    tire: t,
    telemetry: computeTireTelemetry(t, currentOdometer),
  }));

  const worst = metrics.reduce((prev, curr) =>
    curr.telemetry.percentUsed > prev.telemetry.percentUsed ? curr : prev
  );

  const hasSplitWear =
    sorted.length > 1 &&
    (sorted[0].fitted_odo !== sorted[1].fitted_odo ||
      sorted[0].tire_type !== sorted[1].tire_type ||
      sorted[0].target_km !== sorted[1].target_km);

  return {
    tires: sorted,
    primary: worst.tire,
    kmRun: worst.telemetry.kmRun,
    targetKm: worst.telemetry.targetKm,
    percentUsed: worst.telemetry.percentUsed,
    remainingKm: worst.telemetry.remainingKm,
    health: worst.telemetry.health,
    hasSplitWear,
  };
}

export interface OilTelemetry {
  kmRun: number;
  intervalKm: number;
  percentUsed: number;
  remainingKm: number;
  health: HealthStatus;
}

export function computeOilTelemetry(
  service: Pick<OilService, 'last_changed_odo' | 'interval_km'>,
  currentOdometer: number
): OilTelemetry {
  const safeInterval = service.interval_km > 0 ? service.interval_km : 1;
  const kmRun = Math.max(0, currentOdometer - service.last_changed_odo);
  const rawPercent = (kmRun / safeInterval) * 100;
  const percentUsed = Math.max(0, Math.round(rawPercent * 10) / 10);
  const remainingKm = Math.max(0, service.interval_km - kmRun);
  const health = getHealthStatus(percentUsed);

  return {
    kmRun,
    intervalKm: service.interval_km,
    percentUsed,
    remainingKm,
    health,
  };
}

export interface DriverStats {
  driver: Driver;
  tripCount: number;
  totalDistanceKm: number;
  totalDieselLiters: number;
  avgMileage: number;
  bestMileage: number;
  lastTripDate: string | null;
}

export function computeDriverStats(
  drivers: Driver[],
  trips: Trip[]
): DriverStats[] {
  return drivers
    .map((driver) => {
      const driverTrips = trips.filter((t) => t.driver_id === driver.id);
      const totalDistanceKm = driverTrips.reduce(
        (sum, t) => sum + Math.max(0, t.distance_km),
        0
      );
      const totalDieselLiters = driverTrips.reduce(
        (sum, t) => sum + Math.max(0, t.diesel_liters),
        0
      );
      const avgMileage =
        totalDieselLiters > 0 ? totalDistanceKm / totalDieselLiters : 0;
      const bestMileage = driverTrips.reduce(
        (max, t) => (t.avg_mileage > max ? t.avg_mileage : max),
        0
      );
      const sortedDates = driverTrips
        .map((t) => t.completed_at)
        .sort((a, b) => b.localeCompare(a));

      return {
        driver,
        tripCount: driverTrips.length,
        totalDistanceKm,
        totalDieselLiters,
        avgMileage,
        bestMileage,
        lastTripDate: sortedDates[0] ?? null,
      };
    })
    .sort((a, b) => b.avgMileage - a.avgMileage || b.totalDistanceKm - a.totalDistanceKm);
}

export interface RouteStats {
  route: RouteMaster;
  tripCount: number;
  totalDistanceKm: number;
  totalDieselLiters: number;
  avgMileage: number;
  varianceFromTarget: number;
}

export function computeRouteStats(
  routes: RouteMaster[],
  trips: Trip[]
): RouteStats[] {
  return routes.map((route) => {
    const matched = trips.filter(
      (t) =>
        t.route_id === route.id ||
        t.route.trim().toLowerCase() === route.name.trim().toLowerCase()
    );
    const totalDistanceKm = matched.reduce(
      (sum, t) => sum + Math.max(0, t.distance_km),
      0
    );
    const totalDieselLiters = matched.reduce(
      (sum, t) => sum + Math.max(0, t.diesel_liters),
      0
    );
    const avgMileage =
      totalDieselLiters > 0 ? totalDistanceKm / totalDieselLiters : 0;
    const varianceFromTarget =
      avgMileage > 0 ? avgMileage - route.target_mileage_kml : 0;

    return {
      route,
      tripCount: matched.length,
      totalDistanceKm,
      totalDieselLiters,
      avgMileage,
      varianceFromTarget,
    };
  });
}

export interface TripBenchmarkResult {
  status: 'above' | 'on_target' | 'low' | 'none';
  targetKml: number | null;
  deltaKml: number;
  label: string;
}

export function computeTripBenchmarkStatus(
  trip: Pick<Trip, 'avg_mileage' | 'route_id' | 'route'>,
  routes: RouteMaster[]
): TripBenchmarkResult {
  const matched =
    routes.find((r) => r.id === trip.route_id) ??
    routes.find(
      (r) => r.name.trim().toLowerCase() === trip.route.trim().toLowerCase()
    );

  if (!matched || matched.target_mileage_kml <= 0) {
    return { status: 'none', targetKml: null, deltaKml: 0, label: 'No target set' };
  }

  const delta = trip.avg_mileage - matched.target_mileage_kml;
  if (delta >= 0.08) {
    return {
      status: 'above',
      targetKml: matched.target_mileage_kml,
      deltaKml: delta,
      label: `+${delta.toFixed(2)} above target`,
    };
  }
  if (delta <= -0.15) {
    return {
      status: 'low',
      targetKml: matched.target_mileage_kml,
      deltaKml: delta,
      label: `${delta.toFixed(2)} below target`,
    };
  }
  return {
    status: 'on_target',
    targetKml: matched.target_mileage_kml,
    deltaKml: delta,
    label: 'On Route Target',
  };
}

export interface VehicleFleetSummary {
  vehicle: Vehicle;
  healthyTires: number;
  warningTires: number;
  criticalTires: number;
  tireAlerts: number;
  oilWarningCount: number;
  oilCriticalCount: number;
  oilAlerts: number;
  totalAlerts: number;
  tripCount: number;
  totalDistanceKm: number;
  totalDieselLiters: number;
  avgMileage: number;
  nextOilDue: {
    label: string;
    shortLabel: string;
    remainingKm: number;
    health: HealthStatus;
  } | null;
}

export function computeVehicleFleetSummary(
  vehicle: Vehicle,
  tires: TirePosition[],
  oils: OilService[],
  trips: Trip[]
): VehicleFleetSummary {
  let healthyTires = 0;
  let warningTires = 0;
  let criticalTires = 0;

  for (const t of tires) {
    const h = computeTireTelemetry(t, vehicle.current_odometer).health;
    if (h === 'critical') criticalTires++;
    else if (h === 'warning') warningTires++;
    else healthyTires++;
  }

  let oilWarningCount = 0;
  let oilCriticalCount = 0;
  let nextOilDue: VehicleFleetSummary['nextOilDue'] = null;
  let lowestRemaining = Infinity;

  for (const o of oils) {
    const tel = computeOilTelemetry(o, vehicle.current_odometer);
    if (tel.health === 'critical') oilCriticalCount++;
    else if (tel.health === 'warning') oilWarningCount++;

    if (tel.remainingKm < lowestRemaining) {
      lowestRemaining = tel.remainingKm;
      const meta = OIL_SERVICE_META[o.service_type];
      nextOilDue = {
        label: meta.label,
        shortLabel: meta.shortLabel,
        remainingKm: tel.remainingKm,
        health: tel.health,
      };
    }
  }

  const totalDistanceKm = trips.reduce((s, t) => s + Math.max(0, t.distance_km), 0);
  const totalDieselLiters = trips.reduce(
    (s, t) => s + Math.max(0, t.diesel_liters),
    0
  );
  const avgMileage =
    totalDieselLiters > 0 ? totalDistanceKm / totalDieselLiters : 0;

  const tireAlerts = warningTires + criticalTires;
  const oilAlerts = oilWarningCount + oilCriticalCount;

  return {
    vehicle,
    healthyTires,
    warningTires,
    criticalTires,
    tireAlerts,
    oilWarningCount,
    oilCriticalCount,
    oilAlerts,
    totalAlerts: tireAlerts + oilAlerts,
    tripCount: trips.length,
    totalDistanceKm,
    totalDieselLiters,
    avgMileage,
    nextOilDue,
  };
}
