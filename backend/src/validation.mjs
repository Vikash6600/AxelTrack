import { TIRE_TYPES, VEHICLE_STATUSES, WHEEL_CONFIGS } from './telemetryEngine.mjs';

export class ApiError extends Error {
  constructor(status, code, message, details = undefined) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function assertIsoDate(value, fieldName) {
  const date = typeof value === 'string' ? value.trim() : '';
  const parsed = new Date(date + 'T00:00:00Z');
  if (!Number.isFinite(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== date || date.startsWith('0000') || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    throw new ApiError(400, 'INVALID_DATE', `${fieldName} must be an ISO date (YYYY-MM-DD).`);
  }
  return value.trim();
}

export function assertNonEmptyString(value, fieldName, maxLen = 180) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new ApiError(400, 'REQUIRED_FIELD', `${fieldName} is required.`);
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLen) {
    throw new ApiError(400, 'FIELD_TOO_LONG', `${fieldName} exceeds maximum length of ${maxLen}.`);
  }
  return trimmed;
}

export function assertFiniteNumber(value, fieldName, { min = -Infinity, allowZero = true } = {}) {
  const num = Number(value);
  if ((typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) || !Number.isFinite(num)) {
    throw new ApiError(400, 'INVALID_NUMBER', `${fieldName} must be a valid finite number.`);
  }
  if (!allowZero && num <= 0) {
    throw new ApiError(400, 'MUST_BE_POSITIVE', `${fieldName} must be greater than 0.`);
  }
  if (num < min) {
    throw new ApiError(400, 'OUT_OF_RANGE', `${fieldName} must be at least ${min}.`);
  }
  return num;
}

export function validateAddVehicleInput(body) {
  const reg_number = assertNonEmptyString(body?.reg_number, 'Registration number', 32).toUpperCase();
  const wheel_config = body?.wheel_config;
  if (!WHEEL_CONFIGS.has(wheel_config)) {
    throw new ApiError(400, 'INVALID_WHEEL_CONFIG', `Unsupported wheel_config: ${String(wheel_config)}.`);
  }
  const current_odometer = Math.round(
    assertFiniteNumber(body?.current_odometer, 'Current odometer', { min: 0 })
  );
  const status = body?.status ?? 'On Trip';
  if (!VEHICLE_STATUSES.has(status)) {
    throw new ApiError(400, 'INVALID_STATUS', `Unsupported lorry status: ${String(status)}.`);
  }
  const active_route =
    typeof body?.active_route === 'string' && body.active_route.trim().length > 0
      ? body.active_route.trim().slice(0, 180)
      : 'Namakkal Yard';
  const model_name =
    typeof body?.model_name === 'string' && body.model_name.trim().length > 0
      ? body.model_name.trim().slice(0, 80)
      : undefined;

  return { reg_number, wheel_config, current_odometer, active_route, status, model_name };
}

export function validateRouteInput(body) {
  const name = assertNonEmptyString(body?.name, 'Route name', 180);
  const approx_distance_km = Math.round(
    assertFiniteNumber(body?.approx_distance_km, 'Approx distance (km)', { min: 1, allowZero: false })
  );
  const target_mileage_kml =
    Math.round(
      assertFiniteNumber(body?.target_mileage_kml, 'Target mileage (km/L)', {
        min: 0.1,
        allowZero: false,
      }) * 100
    ) / 100;
  return { name, approx_distance_km, target_mileage_kml };
}

export function validateDriverInput(body) {
  const name = assertNonEmptyString(body?.name, 'Driver name', 120);
  const phone =
    typeof body?.phone === 'string' && body.phone.trim().length > 0
      ? body.phone.trim().slice(0, 32)
      : '+91 —';
  return { name, phone };
}

export function validateHandoverTripInput(body) {
  const trip_id = body?.trip_id == null ? undefined : assertNonEmptyString(body.trip_id, 'trip_id', 80);
  if (trip_id && trip_id.length < 2) throw new ApiError(400, 'INVALID_TRIP_ID', 'Trip ID must be at least two characters.');
  const vehicle_id = assertNonEmptyString(body?.vehicle_id, 'vehicle_id', 80);
  const route = assertNonEmptyString(body?.route, 'Route', 200);
  const start_odo = Math.round(assertFiniteNumber(body?.start_odo, 'Starting odometer', { min: 0 }));
  const end_odo = Math.round(assertFiniteNumber(body?.end_odo, 'Closing odometer', { min: 1, allowZero: false }));
  if (end_odo <= start_odo) {
    throw new ApiError(
      400,
      'INVALID_ODOMETER_RANGE',
      'Closing odometer must be greater than starting odometer.'
    );
  }
  const diesel_liters =
    Math.round(
      assertFiniteNumber(body?.diesel_liters, 'Total diesel filled (liters)', {
        min: 0.1,
        allowZero: false,
      }) * 100
    ) / 100;
  const completed_at = assertIsoDate(body?.completed_at ?? new Date().toISOString().slice(0, 10), 'completed_at');

  const driver_id =
    typeof body?.driver_id === 'string' && body.driver_id.trim().length > 0
      ? body.driver_id.trim()
      : undefined;
  const new_driver_name =
    typeof body?.new_driver_name === 'string' && body.new_driver_name.trim().length > 0
      ? body.new_driver_name.trim().slice(0, 120)
      : undefined;
  if (!driver_id && !new_driver_name) {
    throw new ApiError(400, 'DRIVER_REQUIRED', 'Please select a driver or enter a new driver name.');
  }

  return {
    trip_id,
    vehicle_id,
    driver_id,
    new_driver_name,
    new_driver_phone:
      typeof body?.new_driver_phone === 'string' && body.new_driver_phone.trim().length > 0
        ? body.new_driver_phone.trim().slice(0, 32)
        : undefined,
    route_id:
      typeof body?.route_id === 'string' && body.route_id.trim().length > 0
        ? body.route_id.trim()
        : undefined,
    route,
    start_odo,
    end_odo,
    diesel_liters,
    completed_at,
    notes:
      typeof body?.notes === 'string' && body.notes.trim().length > 0
        ? body.notes.trim().slice(0, 500)
        : undefined,
  };
}

export function validateTripCorrection(body) {
  const end_odo = assertFiniteNumber(body?.end_odo, 'Closing odometer', { min: 1 });
  if (!Number.isInteger(end_odo) || end_odo > 2147483647) {
    throw new ApiError(400, 'INVALID_ODOMETER_RANGE', 'Enter a whole closing odometer reading within range.');
  }
  const diesel_liters = Math.round(assertFiniteNumber(body?.diesel_liters, 'Diesel filled (liters)', { min: 0.1 }) * 100) / 100;
  if (diesel_liters >= 1e8) throw new ApiError(400, 'OUT_OF_RANGE', 'Diesel amount exceeds the supported range.');
  return { end_odo, diesel_liters };
}

export function validateReplaceTiresInput(body) {
  const vehicleId = assertNonEmptyString(body?.vehicleId ?? body?.vehicle_id, 'vehicleId', 80);
  const rawIds = body?.positionIds ?? body?.position_ids;
  if (!Array.isArray(rawIds) || rawIds.length === 0) {
    throw new ApiError(400, 'POSITIONS_REQUIRED', 'At least one positionId is required.');
  }
  const positionIds = rawIds.map((id) => assertNonEmptyString(id, 'positionId', 120));
  const tire_type = body?.tire_type;
  if (!TIRE_TYPES.has(tire_type)) {
    throw new ApiError(400, 'INVALID_TIRE_TYPE', 'tire_type must be Original or Retreaded.');
  }
  const brand = assertNonEmptyString(body?.brand, 'Tyre brand', 120);
  const fitted_odo = Math.round(assertFiniteNumber(body?.fitted_odo, 'Fitted odometer', { min: 0 }));
  const fitted_date = assertIsoDate(body?.fitted_date ?? new Date().toISOString().slice(0, 10), 'fitted_date');
  const target_km = Math.round(
    assertFiniteNumber(body?.target_km, 'Target lifespan (km)', { min: 1, allowZero: false })
  );

  return { vehicleId, positionIds, tire_type, brand, fitted_odo, fitted_date, target_km };
}

export function validateLogOilServiceInput(body) {
  const serviceId = assertNonEmptyString(body?.serviceId ?? body?.service_id, 'serviceId', 120);
  const changed_odo = Math.round(assertFiniteNumber(body?.changed_odo, 'Changed odometer', { min: 0 }));
  const changed_date = assertIsoDate(body?.changed_date ?? new Date().toISOString().slice(0, 10), 'changed_date');
  const brand_note =
    typeof body?.brand_note === 'string' && body.brand_note.trim().length > 0
      ? body.brand_note.trim().slice(0, 200)
      : undefined;

  return { serviceId, changed_odo, changed_date, brand_note };
}
