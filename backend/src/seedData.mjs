import {
  DEFAULT_TIRE_TARGET_KM,
  getExpectedTireSlots,
  OIL_SERVICE_META,
} from './telemetryEngine.mjs';

export const DEFAULT_SEED_ROUTES = [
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

export function buildDefaultOilServices(vehicle) {
  return [
    {
      id: `${vehicle.id}__engine_oil`,
      vehicle_id: vehicle.id,
      service_type: 'engine_oil',
      interval_km: OIL_SERVICE_META.engine_oil.defaultIntervalKm,
      last_changed_odo: Math.max(0, vehicle.current_odometer - 18000),
      last_changed_date: '2026-11-10',
      history: [],
    },
    {
      id: `${vehicle.id}__crown_oil`,
      vehicle_id: vehicle.id,
      service_type: 'crown_oil',
      interval_km: OIL_SERVICE_META.crown_oil.defaultIntervalKm,
      last_changed_odo: Math.max(0, vehicle.current_odometer - 24000),
      last_changed_date: '2026-10-28',
      history: [],
    },
    {
      id: `${vehicle.id}__gearbox_oil`,
      vehicle_id: vehicle.id,
      service_type: 'gearbox_oil',
      interval_km: OIL_SERVICE_META.gearbox_oil.defaultIntervalKm,
      last_changed_odo: Math.max(0, vehicle.current_odometer - 22000),
      last_changed_date: '2026-10-30',
      history: [],
    },
    {
      id: `${vehicle.id}__wheel_grease`,
      vehicle_id: vehicle.id,
      service_type: 'wheel_grease',
      interval_km: OIL_SERVICE_META.wheel_grease.defaultIntervalKm,
      last_changed_odo: Math.max(0, vehicle.current_odometer - 11000),
      last_changed_date: '2026-11-22',
      history: [],
    },
  ];
}

function buildVehicleTires(vehicle, overrides = {}) {
  const slots = getExpectedTireSlots(vehicle.id, vehicle.wheel_config);
  return slots.map((slot, idx) => {
    const key = `${slot.axle_id}_${slot.side}_${slot.sub_position}`;
    const pairKey = `${slot.axle_id}_${slot.side}`;
    const ov = overrides[key] ?? overrides[pairKey] ?? {};

    const defaultType =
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

export function createSeedPreferences() {
  return {
    theme_mode: 'light',
    home_sections: {
      heroMileage: true,
      quickActions: true,
      fleetLorries: true,
      needsAction: true,
      lastHandover: true,
    },
  };
}

export function createSeedFleetState() {
  const routes = DEFAULT_SEED_ROUTES.map((r) => ({ ...r }));

  const vehicles = [
    {
      id: 'veh-tn28-4521',
      reg_number: 'TN 28 AB 4521',
      model_name: 'Ashok Leyland 3520 Twin-Steer',
      wheel_config: '12',
      current_odometer: 248600,
      active_route: 'Namakkal → Delhi → Madurai → Namakkal',
      status: 'On Trip',
    },
    {
      id: 'veh-tn88-9014',
      reg_number: 'TN 88 C 9014',
      model_name: 'BharatBenz 4228R',
      wheel_config: '14',
      current_odometer: 312450,
      active_route: 'Namakkal → Kolkata → Vijayawada → Namakkal',
      status: 'Service Bay',
    },
    {
      id: 'veh-tn28-7742',
      reg_number: 'TN 28 D 7742',
      model_name: 'Tata Signa 2823.K',
      wheel_config: '10',
      current_odometer: 184200,
      active_route: 'Namakkal → Mumbai → Coimbatore → Namakkal',
      status: 'At Yard',
    },
    {
      id: 'veh-tn34-5508',
      reg_number: 'TN 34 F 5508',
      model_name: 'Ashok Leyland 4825',
      wheel_config: '16',
      current_odometer: 406900,
      active_route: 'Namakkal → Guwahati → Chennai → Namakkal',
      status: 'On Trip',
    },
  ];

  const drivers = [
    { id: 'drv-senthil', name: 'M. Senthil Kumar', phone: '+91 98422 41890' },
    { id: 'drv-murugan', name: 'K. Muruganandam', phone: '+91 94430 77214' },
    { id: 'drv-velu', name: 'R. Velusamy', phone: '+91 97870 19283' },
    { id: 'drv-karthik', name: 'S. Karthikeyan', phone: '+91 99421 63540' },
  ];

  const tire_positions = [
    ...buildVehicleTires(vehicles[0], {
      'steer-1_L': { tire_type: 'Original', brand: 'MRF Steel Muscle S3C8', kmRun: 21400, fitted_date: '2026-09-02' },
      'steer-2_R': { tire_type: 'Original', brand: 'Apollo EnduRace LD', kmRun: 51200, fitted_date: '2026-05-18' },
      'rear-1_R': { tire_type: 'Retreaded', brand: 'MRF Hot-Cure Lug (Retread)', kmRun: 37800, fitted_date: '2026-06-11', target_km: 40000 },
      'rear-1_L_outer': { tire_type: 'Original', brand: 'JK Jetsteel JDH', kmRun: 47200, fitted_date: '2026-04-29' },
      'rear-1_L_inner': { tire_type: 'Original', brand: 'JK Jetsteel JDH', kmRun: 47200, fitted_date: '2026-04-29' },
      'rear-2_R': { tire_type: 'Retreaded', brand: 'Elgi Cold Retread 295', kmRun: 22900, fitted_date: '2026-08-21', target_km: 40000 },
    }),
    ...buildVehicleTires(vehicles[1], {
      'steer-1_R': { tire_type: 'Original', brand: 'Michelin X Multi Z', kmRun: 60400, fitted_date: '2026-03-14' },
      'rear-1_L': { tire_type: 'Retreaded', brand: 'MRF Vakrangee Retread', kmRun: 35600, fitted_date: '2026-06-22', target_km: 40000 },
      'rear-2_R': { tire_type: 'Original', brand: 'Apollo EnduRace MA', kmRun: 49200, fitted_date: '2026-04-19' },
    }),
    ...buildVehicleTires(vehicles[2], {
      'rear-1_R': { tire_type: 'Original', brand: 'CEAT Winmile D', kmRun: 31200, fitted_date: '2026-08-04' },
      'rear-2_L': { tire_type: 'Retreaded', brand: 'Vamshi Cold Retread', kmRun: 28900, fitted_date: '2026-08-19', target_km: 40000 },
    }),
    ...buildVehicleTires(vehicles[3], {
      'steer-1_L': { tire_type: 'Original', brand: 'Bridgestone R156', kmRun: 54100, fitted_date: '2026-04-11' },
      'rear-2_L': { tire_type: 'Retreaded', brand: 'MRF Hot-Cure Lug (Retread)', kmRun: 38200, fitted_date: '2026-06-04', target_km: 40000 },
      'rear-3_R': { tire_type: 'Original', brand: 'JK Tyre Jetway JUH', kmRun: 48600, fitted_date: '2026-05-02' },
    }),
  ];

  const tire_history = [
    {
      id: 'th-1',
      vehicle_id: 'veh-tn28-4521',
      position_id: 'veh-tn28-4521__rear-1__R__outer',
      axle_id: 'rear-1',
      side: 'R',
      sub_position: 'outer',
      pair_id: 'veh-tn28-4521__rear-1__R',
      tire_type: 'Original',
      brand: 'MRF Muscle Lug 295/90R20',
      fitted_odo: 146600,
      removed_odo: 210800,
      total_km_run: 64200,
      removed_date: '2026-06-11',
    },
    {
      id: 'th-2',
      vehicle_id: 'veh-tn28-4521',
      position_id: 'veh-tn28-4521__rear-1__R__inner',
      axle_id: 'rear-1',
      side: 'R',
      sub_position: 'inner',
      pair_id: 'veh-tn28-4521__rear-1__R',
      tire_type: 'Original',
      brand: 'MRF Muscle Lug 295/90R20',
      fitted_odo: 146600,
      removed_odo: 210800,
      total_km_run: 64200,
      removed_date: '2026-06-11',
    },
    {
      id: 'th-3',
      vehicle_id: 'veh-tn28-4521',
      position_id: 'veh-tn28-4521__steer-1__L__single',
      axle_id: 'steer-1',
      side: 'L',
      sub_position: 'single',
      pair_id: 'veh-tn28-4521__steer-1__L',
      tire_type: 'Original',
      brand: 'Apollo EnduRace Steer',
      fitted_odo: 162100,
      removed_odo: 227200,
      total_km_run: 65100,
      removed_date: '2026-09-02',
    },
    {
      id: 'th-4',
      vehicle_id: 'veh-tn28-4521',
      position_id: 'veh-tn28-4521__rear-2__R__outer',
      axle_id: 'rear-2',
      side: 'R',
      sub_position: 'outer',
      pair_id: 'veh-tn28-4521__rear-2__R',
      tire_type: 'Retreaded',
      brand: 'Vamshi Cold Retread',
      fitted_odo: 185900,
      removed_odo: 225700,
      total_km_run: 39800,
      removed_date: '2026-08-21',
    },
    {
      id: 'th-5',
      vehicle_id: 'veh-tn88-9014',
      position_id: 'veh-tn88-9014__rear-1__L__outer',
      axle_id: 'rear-1',
      side: 'L',
      sub_position: 'outer',
      pair_id: 'veh-tn88-9014__rear-1__L',
      tire_type: 'Original',
      brand: 'CEAT Mile XL',
      fitted_odo: 212450,
      removed_odo: 276850,
      total_km_run: 64400,
      removed_date: '2026-06-22',
    },
  ];

  const oil_services = [
    {
      id: 'veh-tn28-4521__engine_oil',
      vehicle_id: 'veh-tn28-4521',
      service_type: 'engine_oil',
      interval_km: 80000,
      last_changed_odo: 171200,
      last_changed_date: '2026-08-19',
      history: [
        { id: 'oh-1', changed_odo: 171200, changed_date: '2026-08-19', brand_note: 'Castrol Vecton 15W-40 CI-4+' },
        { id: 'oh-2', changed_odo: 92400, changed_date: '2026-01-12', brand_note: 'Gulf Superfleet Turbo' },
      ],
    },
    {
      id: 'veh-tn28-4521__crown_oil',
      vehicle_id: 'veh-tn28-4521',
      service_type: 'crown_oil',
      interval_km: 100000,
      last_changed_odo: 174000,
      last_changed_date: '2026-08-29',
      history: [{ id: 'oh-3', changed_odo: 174000, changed_date: '2026-08-29', brand_note: 'Servo Gear HP 85W-140' }],
    },
    {
      id: 'veh-tn28-4521__gearbox_oil',
      vehicle_id: 'veh-tn28-4521',
      service_type: 'gearbox_oil',
      interval_km: 100000,
      last_changed_odo: 198600,
      last_changed_date: '2026-09-25',
      history: [{ id: 'oh-4', changed_odo: 198600, changed_date: '2026-09-25', brand_note: 'MAK Spyrol 80W-90' }],
    },
    {
      id: 'veh-tn28-4521__wheel_grease',
      vehicle_id: 'veh-tn28-4521',
      service_type: 'wheel_grease',
      interval_km: 50000,
      last_changed_odo: 209800,
      last_changed_date: '2026-10-18',
      history: [{ id: 'oh-5', changed_odo: 209800, changed_date: '2026-10-18', brand_note: 'SKF LGMT 3 Hub Repack (All 6 Hubs)' }],
    },
    ...buildDefaultOilServices(vehicles[1]),
    ...buildDefaultOilServices(vehicles[2]),
    ...buildDefaultOilServices(vehicles[3]),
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
      diesel_liters: 1280,
      avg_mileage: 5180 / 1280,
      completed_at: '2026-12-06',
      notes: 'Returned via Nagpur; full tank refill at Namakkal IOCL bunk.',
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
