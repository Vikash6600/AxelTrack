export type WheelConfig = '10' | '12' | '14' | '14_lift' | '16';

export type TireType = 'Original' | 'Retreaded';

export type TireSide = 'L' | 'R';

export type TireSubPosition = 'single' | 'outer' | 'inner';

export type HealthStatus = 'healthy' | 'warning' | 'critical';

export type OilServiceType =
  | 'engine_oil'
  | 'crown_oil'
  | 'gearbox_oil'
  | 'wheel_grease';

export interface Vehicle {
  id: string;
  reg_number: string;
  wheel_config: WheelConfig;
  current_odometer: number;
  active_route: string;
  status: 'On Trip' | 'Service Bay' | 'Idle / Handover';
  model_name?: string;
}

export interface RouteMaster {
  id: string;
  name: string;
  approx_distance_km: number;
  target_mileage_kml: number;
}

export interface Driver {
  id: string;
  name: string;
  phone: string;
}

export interface Trip {
  id: string;
  vehicle_id: string;
  driver_id: string;
  route_id?: string;
  route: string;
  start_odo: number;
  end_odo: number;
  distance_km: number;
  diesel_liters: number;
  avg_mileage: number;
  completed_at: string; // ISO date YYYY-MM-DD
  notes?: string;
}

export interface TirePosition {
  id: string;
  vehicle_id: string;
  axle_id: string;
  side: TireSide;
  sub_position: TireSubPosition;
  pair_id: string;
  tire_type: TireType;
  brand: string;
  fitted_odo: number;
  fitted_date: string;
  target_km: number;
}

export interface TireHistoryRecord {
  id: string;
  vehicle_id: string;
  position_id: string;
  axle_id: string;
  side: TireSide;
  sub_position: TireSubPosition;
  pair_id: string;
  tire_type: TireType;
  brand: string;
  fitted_odo: number;
  removed_odo: number;
  total_km_run: number;
  removed_date: string;
}

export interface OilServiceRecord {
  id: string;
  changed_odo: number;
  changed_date: string;
  brand_note?: string;
}

export interface OilService {
  id: string;
  vehicle_id: string;
  service_type: OilServiceType;
  interval_km: number;
  last_changed_odo: number;
  last_changed_date: string;
  history: OilServiceRecord[];
}

export interface FleetState {
  vehicles: Vehicle[];
  routes: RouteMaster[];
  drivers: Driver[];
  trips: Trip[];
  tire_positions: TirePosition[];
  tire_history: TireHistoryRecord[];
  oil_services: OilService[];
}
