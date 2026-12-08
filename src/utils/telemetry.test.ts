import { describe, expect, it } from 'vitest';
import { getExpectedTireSlots } from './axleLayouts';
import { formatIndianNumber, formatKm } from './format';
import {
  computeDriverStats,
  computeOilTelemetry,
  computeRouteStats,
  computeTireTelemetry,
  computeTripBenchmarkStatus,
  computeVehicleFleetSummary,
} from './telemetry';

describe('Indian formatting', () => {
  it('formats lakhs and thousands with Indian comma grouping', () => {
    expect(formatIndianNumber(248600)).toBe('2,48,600');
    expect(formatKm(100000)).toBe('1,00,000 km');
    expect(formatKm(65000)).toBe('65,000 km');
  });
});

describe('Axle layout tire slot generation', () => {
  it('generates exact tire counts for 10W, 12W, 14W, 14W-Lift, and 16W', () => {
    expect(getExpectedTireSlots('v1', '10')).toHaveLength(10);
    expect(getExpectedTireSlots('v1', '12')).toHaveLength(12);
    expect(getExpectedTireSlots('v1', '14')).toHaveLength(14);
    expect(getExpectedTireSlots('v1', '14_lift')).toHaveLength(14);
    expect(getExpectedTireSlots('v1', '16')).toHaveLength(16);
  });
});

describe('Tire & Oil telemetry thresholds and guards', () => {
  it('classifies <70% Good, 70-90% Due Soon, and >90% Change Now', () => {
    expect(
      computeTireTelemetry({ fitted_odo: 200000, target_km: 65000 }, 230000)
        .health
    ).toBe('healthy');
    expect(
      computeTireTelemetry({ fitted_odo: 200000, target_km: 65000 }, 250000)
        .health
    ).toBe('warning');
    expect(
      computeTireTelemetry({ fitted_odo: 200000, target_km: 65000 }, 260000)
        .health
    ).toBe('critical');
  });

  it('guards against zero targets and negative odometer differences', () => {
    const tire = computeTireTelemetry(
      { fitted_odo: 250000, target_km: 0 },
      240000
    );
    expect(tire.kmRun).toBe(0);
    expect(tire.percentUsed).toBe(0);

    const oil = computeOilTelemetry(
      { last_changed_odo: 150000, interval_km: 100000 },
      242400
    );
    expect(oil.kmRun).toBe(92400);
    expect(oil.health).toBe('critical');
  });

  it('aggregates weighted driver-wise average mileage without division by zero', () => {
    const stats = computeDriverStats(
      [
        { id: 'd1', name: 'Senthil', phone: '1' },
        { id: 'd2', name: 'Empty', phone: '2' },
      ],
      [
        {
          id: 't1',
          vehicle_id: 'v1',
          driver_id: 'd1',
          route: 'Namakkal -> Delhi',
          start_odo: 1000,
          end_odo: 2000,
          distance_km: 1000,
          diesel_liters: 250,
          avg_mileage: 4,
          completed_at: '2026-12-01',
        },
        {
          id: 't2',
          vehicle_id: 'v1',
          driver_id: 'd1',
          route: 'Namakkal -> Mumbai',
          start_odo: 2000,
          end_odo: 4000,
          distance_km: 2000,
          diesel_liters: 500,
          avg_mileage: 4,
          completed_at: '2026-12-05',
        },
      ]
    );

    expect(stats[0].avgMileage).toBe(4);
    expect(stats[0].totalDistanceKm).toBe(3000);
    expect(stats[1].avgMileage).toBe(0);
  });

  it('computes Route Master stats and trip benchmark status accurately', () => {
    const routes = [
      {
        id: 'r1',
        name: 'Namakkal → Delhi → Namakkal',
        approx_distance_km: 5000,
        target_mileage_kml: 4.0,
      },
    ];
    const trips = [
      {
        id: 'tr1',
        vehicle_id: 'v1',
        driver_id: 'd1',
        route_id: 'r1',
        route: 'Namakkal → Delhi → Namakkal',
        start_odo: 10000,
        end_odo: 14200,
        distance_km: 4200,
        diesel_liters: 1000,
        avg_mileage: 4.2,
        completed_at: '2026-12-01',
      },
      {
        id: 'tr2',
        vehicle_id: 'v1',
        driver_id: 'd1',
        route_id: 'r1',
        route: 'Namakkal → Delhi → Namakkal',
        start_odo: 14200,
        end_odo: 17800,
        distance_km: 3600,
        diesel_liters: 1000,
        avg_mileage: 3.6,
        completed_at: '2026-12-05',
      },
    ];

    const routeStats = computeRouteStats(routes, trips);
    expect(routeStats[0].tripCount).toBe(2);
    expect(routeStats[0].totalDieselLiters).toBe(2000);
    expect(routeStats[0].avgMileage).toBe(3.9);

    expect(computeTripBenchmarkStatus(trips[0], routes).status).toBe('above');
    expect(computeTripBenchmarkStatus(trips[1], routes).status).toBe('low');
  });

  it('summarizes vehicle fleet tire, oil, and diesel metrics together', () => {
    const summary = computeVehicleFleetSummary(
      {
        id: 'v1',
        reg_number: 'TN 28 AB 4521',
        wheel_config: '12',
        current_odometer: 250000,
        active_route: 'Namakkal → Delhi',
        status: 'Service Bay',
      },
      [
        {
          id: 't1',
          vehicle_id: 'v1',
          axle_id: 'steer-1',
          side: 'L',
          sub_position: 'single',
          pair_id: 'p1',
          tire_type: 'Original',
          brand: 'MRF',
          fitted_odo: 220000,
          fitted_date: '2026-08-01',
          target_km: 65000,
        },
        {
          id: 't2',
          vehicle_id: 'v1',
          axle_id: 'rear-1',
          side: 'L',
          sub_position: 'outer',
          pair_id: 'p2',
          tire_type: 'Retreaded',
          brand: 'MRF',
          fitted_odo: 212000,
          fitted_date: '2026-06-01',
          target_km: 40000,
        },
      ],
      [
        {
          id: 'o1',
          vehicle_id: 'v1',
          service_type: 'engine_oil',
          interval_km: 80000,
          last_changed_odo: 180000,
          last_changed_date: '2026-05-01',
          history: [],
        },
      ],
      [
        {
          id: 'tr1',
          vehicle_id: 'v1',
          driver_id: 'd1',
          route: 'Namakkal → Delhi',
          start_odo: 246000,
          end_odo: 250000,
          distance_km: 4000,
          diesel_liters: 1000,
          avg_mileage: 4,
          completed_at: '2026-12-05',
        },
      ]
    );

    expect(summary.healthyTires).toBe(1);
    expect(summary.criticalTires).toBe(1);
    expect(summary.oilWarningCount).toBe(1);
    expect(summary.totalAlerts).toBe(2);
    expect(summary.avgMileage).toBe(4);
    expect(summary.nextOilDue?.shortLabel).toBe('Engine');
  });
});
