import type {
  FleetState,
  OilService,
  OilServiceType,
  RouteMaster,
  TireHistoryRecord,
  TirePosition,
  TireType,
  Vehicle,
} from '../types/fleet';
import { getExpectedTireSlots } from '../utils/axleLayouts';
import { DEFAULT_TIRE_TARGET_KM, OIL_SERVICE_META } from '../utils/telemetry';

export const DEFAULT_SEED_ROUTES: RouteMaster[] = [
  {
    id: 'rte-delhi',
    name: 'Namakkal → Delhi → Madurai → Namakkal',
    approx_distance_km: 5150,
    target_mileage_kml: 4.0,
  },
  {
    id: 'rte-kolkata',
    name: 'Namakkal → Kolkata → Vijayawada → Namakkal',
    approx_distance_km: 3950,
    target_mileage_kml: 3.9,
  },
  {
    id: 'rte-mumbai',
    name: 'Namakkal → Mumbai → Coimbatore → Namakkal',
    approx_distance_km: 2750,
    target_mileage_kml: 4.25,
  },
  {
    id: 'rte-guwahati',
    name: 'Namakkal → Guwahati → Chennai → Namakkal',
    approx_distance_km: 6400,
    target_mileage_kml: 3.55,
  },
];

function buildVehicleTires(
  vehicle: Vehicle,
  overrides: Record<
    string,
    {
      tire_type?: TireType;
      brand?: string;
      kmRun?: number;
      fitted_date?: string;
      target_km?: number;
    }
  > = {}
): TirePosition[] {
  const slots = getExpectedTireSlots(vehicle.id, vehicle.wheel_config);

  return slots.map((slot, idx) => {
    const key = `${slot.axle_id}_${slot.side}_${slot.sub_position}`;
    const pairKey = `${slot.axle_id}_${slot.side}`;
    const ov = overrides[key] ?? overrides[pairKey] ?? {};

    const defaultType: TireType =
      slot.axle_id.startsWith('steer')
        ? 'Original'
        : idx % 4 === 0
        ? 'Retreaded'
        : 'Original';

    const tire_type = ov.tire_type ?? defaultType;
    const target_km = ov.target_km ?? DEFAULT_TIRE_TARGET_KM[tire_type];
    const defaultKmRun =
      slot.axle_id === 'steer-1'
        ? 28400
        : slot.axle_id === 'rear-1'
        ? Math.round(target_km * 0.56)
        : Math.round(target_km * 0.35);

    const kmRun = ov.kmRun ?? defaultKmRun;
    const fitted_odo = Math.max(0, vehicle.current_odometer - kmRun);

    return {
      id: slot.id,
      vehicle_id: vehicle.id,
      axle_id: slot.axle_id,
      side: slot.side,
      sub_position: slot.sub_position,
      pair_id: slot.pair_id,
      tire_type,
      brand:
        ov.brand ??
        (tire_type === 'Original'
          ? idx % 2 === 0
            ? 'MRF Muscle Lug 295/90R20'
            : 'Apollo EnduRace RA'
          : 'MRF Hot-Cure Tread (295/90R20)'),
      fitted_odo,
      fitted_date: ov.fitted_date ?? '2026-07-14',
      target_km,
    };
  });
}

export function buildDefaultOilServices(
  vehicle: Vehicle,
  kmRunOverrides: Partial<
    Record<OilServiceType, { kmRun: number; date: string; note?: string }>
  > = {}
): OilService[] {
  const types: OilServiceType[] = [
    'engine_oil',
    'crown_oil',
    'gearbox_oil',
    'wheel_grease',
  ];

  return types.map((type) => {
    const meta = OIL_SERVICE_META[type];
    const ov = kmRunOverrides[type];
    const kmRun = ov?.kmRun ?? Math.round(meta.defaultIntervalKm * 0.42);
    const lastOdo = Math.max(0, vehicle.current_odometer - kmRun);
    const date = ov?.date ?? '2026-08-05';

    return {
      id: `${vehicle.id}__${type}`,
      vehicle_id: vehicle.id,
      service_type: type,
      interval_km: meta.defaultIntervalKm,
      last_changed_odo: lastOdo,
      last_changed_date: date,
      history: [
        {
          id: `${vehicle.id}__${type}__h1`,
          changed_odo: lastOdo,
          changed_date: date,
          brand_note: ov?.note ?? 'Standard scheduled bay service',
        },
      ],
    };
  });
}

export function createSeedFleetState(): FleetState {
  const vehicles: Vehicle[] = [
    {
      id: 'veh-tn28-4521',
      reg_number: 'TN 28 AB 4521',
      wheel_config: '12',
      current_odometer: 248600,
      active_route: 'Namakkal → Delhi → Madurai → Namakkal',
      status: 'Service Bay',
      model_name: 'Ashok Leyland 3520 12W',
    },
    {
      id: 'veh-tn88-9014',
      reg_number: 'TN 88 K 9014',
      wheel_config: '14',
      current_odometer: 312450,
      active_route: 'Namakkal → Kolkata → Vijayawada → Namakkal',
      status: 'On Trip',
      model_name: 'BharatBenz 4228R 14W',
    },
    {
      id: 'veh-tn28-7742',
      reg_number: 'TN 28 BX 7742',
      wheel_config: '10',
      current_odometer: 184200,
      active_route: 'Namakkal → Mumbai → Coimbatore → Namakkal',
      status: 'Idle / Handover',
      model_name: 'Tata Prima 2825.K 10W',
    },
    {
      id: 'veh-tn34-5508',
      reg_number: 'TN 34 M 5508',
      wheel_config: '16',
      current_odometer: 406900,
      active_route: 'Namakkal → Guwahati → Chennai → Namakkal',
      status: 'On Trip',
      model_name: 'Ashok Leyland 4825 16W',
    },
  ];

  const routes = DEFAULT_SEED_ROUTES.map((r) => ({ ...r }));

  const drivers = [
    { id: 'drv-senthil', name: 'Senthil Kumar', phone: '+91 98422 11408' },
    { id: 'drv-murugan', name: 'Muruganandam R', phone: '+91 97894 60312' },
    { id: 'drv-karthik', name: 'Karthikeyan P', phone: '+91 94430 82195' },
    { id: 'drv-velu', name: 'Velmurugan S', phone: '+91 99426 53710' },
  ];

  const tire_positions: TirePosition[] = [
    ...buildVehicleTires(vehicles[0], {
      'steer-1_L': {
        tire_type: 'Original',
        brand: 'Michelin X Multi Z',
        kmRun: 26400,
        fitted_date: '2026-09-12',
      },
      'steer-1_R': {
        tire_type: 'Original',
        brand: 'Michelin X Multi Z',
        kmRun: 26400,
        fitted_date: '2026-09-12',
      },
      'steer-2_L': {
        tire_type: 'Original',
        brand: 'MRF Steel Muscle S3L',
        kmRun: 51800,
        fitted_date: '2026-05-03',
      },
      'steer-2_R': {
        tire_type: 'Original',
        brand: 'MRF Steel Muscle S3L',
        kmRun: 51800,
        fitted_date: '2026-05-03',
      },
      'rear-1_L': {
        tire_type: 'Retreaded',
        brand: 'MRF Cold Retread R1',
        kmRun: 37400,
        fitted_date: '2026-07-02',
      },
      'rear-1_R': {
        tire_type: 'Original',
        brand: 'Apollo EnduRace LD',
        kmRun: 39200,
        fitted_date: '2026-06-21',
      },
      'rear-2_L_outer': {
        tire_type: 'Retreaded',
        brand: 'JK Jetsteel Retread',
        kmRun: 31200,
        fitted_date: '2026-08-18',
      },
      'rear-2_L_inner': {
        tire_type: 'Retreaded',
        brand: 'JK Jetsteel Retread',
        kmRun: 22000,
        fitted_date: '2026-09-29',
      },
      'rear-2_R': {
        tire_type: 'Original',
        brand: 'Bridgestone M772',
        kmRun: 19400,
        fitted_date: '2026-10-08',
      },
    }),
    ...buildVehicleTires(vehicles[1], {
      'steer-1_L': {
        tire_type: 'Original',
        brand: 'Michelin X Multi Z',
        kmRun: 48200,
        fitted_date: '2026-06-14',
      },
      'steer-1_R': {
        tire_type: 'Original',
        brand: 'Michelin X Multi Z',
        kmRun: 48200,
        fitted_date: '2026-06-14',
      },
      'rear-1_R': {
        tire_type: 'Retreaded',
        brand: 'MRF Hot-Cure Lug',
        kmRun: 38200,
        fitted_date: '2026-06-25',
      },
      'rear-3_L': {
        tire_type: 'Original',
        brand: 'Apollo EnduRace LD',
        kmRun: 59800,
        fitted_date: '2026-03-19',
      },
    }),
    ...buildVehicleTires(vehicles[2], {
      'rear-2_R': {
        tire_type: 'Retreaded',
        brand: 'CEAT WinLoad Retread',
        kmRun: 33500,
        fitted_date: '2026-07-22',
      },
    }),
    ...buildVehicleTires(vehicles[3], {
      'steer-2_R': {
        tire_type: 'Original',
        brand: 'MRF Steel Muscle S3L',
        kmRun: 60400,
        fitted_date: '2026-03-04',
      },
      'rear-2_L': {
        tire_type: 'Retreaded',
        brand: 'Apollo RetreadPro',
        kmRun: 36900,
        fitted_date: '2026-06-30',
      },
    }),
  ];

  const tire_history: TireHistoryRecord[] = [
    {
      id: 'hist-1',
      vehicle_id: 'veh-tn28-4521',
      position_id: 'veh-tn28-4521__rear-1__L__outer',
      axle_id: 'rear-1',
      side: 'L',
      sub_position: 'outer',
      pair_id: 'veh-tn28-4521__rear-1__L',
      tire_type: 'Original',
      brand: 'Apollo EnduRace LD',
      fitted_odo: 144100,
      removed_odo: 211200,
      total_km_run: 67100,
      removed_date: '2026-07-02',
    },
    {
      id: 'hist-2',
      vehicle_id: 'veh-tn28-4521',
      position_id: 'veh-tn28-4521__rear-1__L__inner',
      axle_id: 'rear-1',
      side: 'L',
      sub_position: 'inner',
      pair_id: 'veh-tn28-4521__rear-1__L',
      tire_type: 'Original',
      brand: 'Apollo EnduRace LD',
      fitted_odo: 144100,
      removed_odo: 211200,
      total_km_run: 67100,
      removed_date: '2026-07-02',
    },
    {
      id: 'hist-3',
      vehicle_id: 'veh-tn28-4521',
      position_id: 'veh-tn28-4521__rear-1__L__outer',
      axle_id: 'rear-1',
      side: 'L',
      sub_position: 'outer',
      pair_id: 'veh-tn28-4521__rear-1__L',
      tire_type: 'Retreaded',
      brand: 'MRF Hot-Cure Lug',
      fitted_odo: 102900,
      removed_odo: 144100,
      total_km_run: 41200,
      removed_date: '2025-11-18',
    },
    {
      id: 'hist-4',
      vehicle_id: 'veh-tn28-4521',
      position_id: 'veh-tn28-4521__steer-1__L__single',
      axle_id: 'steer-1',
      side: 'L',
      sub_position: 'single',
      pair_id: 'veh-tn28-4521__steer-1__L',
      tire_type: 'Original',
      brand: 'Bridgestone R156 Steer',
      fitted_odo: 152400,
      removed_odo: 222200,
      total_km_run: 69800,
      removed_date: '2026-09-12',
    },
  ];

  const oil_services: OilService[] = [
    ...buildDefaultOilServices(vehicles[0], {
      engine_oil: {
        kmRun: 63400,
        date: '2026-05-19',
        note: 'Castrol Vecton 15W-40 + dual spin-on filters',
      },
      crown_oil: {
        kmRun: 92400,
        date: '2026-02-11',
        note: 'Gulf Gear MP 85W-140 tandem refill',
      },
      gearbox_oil: {
        kmRun: 44100,
        date: '2026-07-28',
        note: 'Shell Spirax S3 G 80W-90',
      },
      wheel_grease: {
        kmRun: 38200,
        date: '2026-08-14',
        note: 'SKF LGMT 3 hub bearing repack (all 6 hubs)',
      },
    }),
    ...buildDefaultOilServices(vehicles[1], {
      engine_oil: { kmRun: 31200, date: '2026-09-02' },
      crown_oil: { kmRun: 58400, date: '2026-06-11' },
      gearbox_oil: { kmRun: 76900, date: '2026-04-03' },
      wheel_grease: { kmRun: 47200, date: '2026-07-10' },
    }),
    ...buildDefaultOilServices(vehicles[2], {
      engine_oil: { kmRun: 74500, date: '2026-04-15' },
      crown_oil: { kmRun: 28900, date: '2026-09-18' },
      gearbox_oil: { kmRun: 41200, date: '2026-08-08' },
      wheel_grease: { kmRun: 18500, date: '2026-10-12' },
    }),
    ...buildDefaultOilServices(vehicles[3], {
      engine_oil: { kmRun: 49200, date: '2026-07-20' },
      crown_oil: { kmRun: 81400, date: '2026-03-27' },
      gearbox_oil: { kmRun: 63900, date: '2026-05-14' },
      wheel_grease: { kmRun: 29400, date: '2026-09-09' },
    }),
  ];

  const trips = [
    {
      id: 'trip-101',
      vehicle_id: 'veh-tn28-4521',
      driver_id: 'drv-senthil',
      route_id: 'rte-delhi',
      route: 'Namakkal → Delhi → Madurai → Namakkal',
      start_odo: 243420,
      end_odo: 248600,
      distance_km: 5180,
      diesel_liters: 1245,
      avg_mileage: 5180 / 1245,
      completed_at: '2026-12-05',
      notes: 'Full load poultry feed up, return textile load via Madurai.',
    },
    {
      id: 'trip-102',
      vehicle_id: 'veh-tn28-4521',
      driver_id: 'drv-murugan',
      route_id: 'rte-kolkata',
      route: 'Namakkal → Kolkata → Vijayawada → Namakkal',
      start_odo: 239480,
      end_odo: 243420,
      distance_km: 3940,
      diesel_liters: 1010,
      avg_mileage: 3940 / 1010,
      completed_at: '2026-11-21',
      notes: 'Clean handover at Namakkal yard; full tank topped at Sankari.',
    },
    {
      id: 'trip-103',
      vehicle_id: 'veh-tn28-4521',
      driver_id: 'drv-senthil',
      route_id: 'rte-mumbai',
      route: 'Namakkal → Mumbai → Coimbatore → Namakkal',
      start_odo: 236640,
      end_odo: 239480,
      distance_km: 2840,
      diesel_liters: 670,
      avg_mileage: 2840 / 670,
      completed_at: '2026-11-08',
      notes: 'Smooth highway run; above target mileage.',
    },
    {
      id: 'trip-104',
      vehicle_id: 'veh-tn88-9014',
      driver_id: 'drv-karthik',
      route_id: 'rte-kolkata',
      route: 'Namakkal → Kolkata → Vijayawada → Namakkal',
      start_odo: 307610,
      end_odo: 312450,
      distance_km: 4840,
      diesel_liters: 1270,
      avg_mileage: 4840 / 1270,
      completed_at: '2026-12-03',
      notes: 'Coastal highway diversion near Visakhapatnam.',
    },
    {
      id: 'trip-105',
      vehicle_id: 'veh-tn28-7742',
      driver_id: 'drv-velu',
      route_id: 'rte-mumbai',
      route: 'Namakkal → Mumbai → Coimbatore → Namakkal',
      start_odo: 181460,
      end_odo: 184200,
      distance_km: 2740,
      diesel_liters: 635,
      avg_mileage: 2740 / 635,
      completed_at: '2026-12-01',
      notes: 'Full tank top-up verified before yard parking.',
    },
    {
      id: 'trip-106',
      vehicle_id: 'veh-tn34-5508',
      driver_id: 'drv-karthik',
      route_id: 'rte-guwahati',
      route: 'Namakkal → Guwahati → Chennai → Namakkal',
      start_odo: 400500,
      end_odo: 406900,
      distance_km: 6400,
      diesel_liters: 1840,
      avg_mileage: 6400 / 1840,
      completed_at: '2026-11-29',
      notes: 'Heavy ghat stretch in Assam; 16-wheeler full load.',
    },
    {
      id: 'trip-107',
      vehicle_id: 'veh-tn28-7742',
      driver_id: 'drv-velu',
      route: 'Namakkal → Hyderabad → Salem → Namakkal',
      start_odo: 179660,
      end_odo: 181460,
      distance_km: 1800,
      diesel_liters: 408,
      avg_mileage: 1800 / 408,
      completed_at: '2026-11-16',
    },
    {
      id: 'trip-108',
      vehicle_id: 'veh-tn88-9014',
      driver_id: 'drv-murugan',
      route_id: 'rte-delhi',
      route: 'Namakkal → Delhi → Madurai → Namakkal',
      start_odo: 303690,
      end_odo: 307610,
      distance_km: 3920,
      diesel_liters: 985,
      avg_mileage: 3920 / 985,
      completed_at: '2026-11-14',
    },
  ];

  return {
    vehicles,
    routes,
    drivers,
    trips,
    tire_positions,
    tire_history,
    oil_services,
  };
}
