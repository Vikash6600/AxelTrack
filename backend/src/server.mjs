import http from 'node:http';
import { URL } from 'node:url';
import { FleetService } from './fleetService.mjs';
import { FleetStorage } from './storage.mjs';
import { ApiError } from './validation.mjs';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Idempotency-Key, X-Client-Platform',
};

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    ...CORS_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

async function parseJsonBody(req) {
  const chunks = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > 1024 * 1024) {
      throw new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Request body exceeds 1 MB limit.');
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw new ApiError(400, 'INVALID_JSON', 'Request body contains malformed JSON.');
  }
}

export function createBackendServer({
  dbPath = null,
  silentLogs = false,
} = {}) {
  const storage = new FleetStorage(dbPath);
  const service = new FleetService(storage);
  const startedAt = Date.now();

  const server = http.createServer(async (req, res) => {
    const reqStart = performance.now();
    const method = (req.method ?? 'GET').toUpperCase();
    const urlObj = new URL(req.url ?? '/', 'http://127.0.0.1');
    const pathname = urlObj.pathname;

    if (method === 'OPTIONS') {
      res.writeHead(204, CORS_HEADERS);
      res.end();
      return;
    }

    let statusCode = 200;
    let actionLabel = `${method} ${pathname}`;

    try {
      const idempotencyHeader = req.headers['idempotency-key'];
      const clientMutationIdFromHeader =
        typeof idempotencyHeader === 'string' && idempotencyHeader.trim().length > 0
          ? idempotencyHeader.trim()
          : null;

      // 1. Health check
      if (method === 'GET' && pathname === '/health') {
        const snap = service.getSnapshot().data;
        sendJson(res, 200, {
          ok: true,
          service: 'axlepulse-fleet-api',
          version: '1.0.0',
          uptime_sec: Math.round((Date.now() - startedAt) / 1000),
          persistence: dbPath && dbPath !== ':memory:' ? 'file-json' : 'memory',
          counts: {
            vehicles: snap.vehicles.length,
            routes: snap.routes.length,
            drivers: snap.drivers.length,
            trips: snap.trips.length,
            tire_positions: snap.tire_positions.length,
            tire_history: snap.tire_history.length,
            oil_services: snap.oil_services.length,
          },
        });
      }
      // 2. Snapshot / Backup / Reset Demo
      else if (method === 'GET' && pathname === '/api/fleet/snapshot') {
        sendJson(res, 200, { ok: true, ...service.getSnapshot() });
      } else if (method === 'GET' && pathname === '/api/backup/export') {
        sendJson(res, 200, { ok: true, ...service.exportBackup() });
      } else if (method === 'POST' && pathname === '/api/reset-demo') {
        sendJson(res, 200, service.resetDemoData());
      }
      // 3. Preferences (Master Settings)
      else if (method === 'GET' && pathname === '/api/preferences') {
        sendJson(res, 200, { ok: true, preferences: service.getPreferences() });
      } else if (method === 'PATCH' && pathname === '/api/preferences') {
        const body = await parseJsonBody(req);
        sendJson(res, 200, { ok: true, preferences: service.updatePreferences(body) });
      }
      // 4. Vehicles
      else if (method === 'GET' && pathname === '/api/vehicles') {
        sendJson(res, 200, { ok: true, vehicles: service.listVehicles() });
      } else if (method === 'POST' && pathname === '/api/vehicles') {
        const body = await parseJsonBody(req);
        const mutationId = clientMutationIdFromHeader ?? body?.client_mutation_id ?? null;
        statusCode = 201;
        sendJson(res, 201, { ok: true, ...service.addVehicle(body, mutationId) });
      } else if (method === 'PATCH' && pathname.startsWith('/api/vehicles/')) {
        const id = decodeURIComponent(pathname.slice('/api/vehicles/'.length));
        const body = await parseJsonBody(req);
        sendJson(res, 200, { ok: true, ...service.updateVehicle(id, body) });
      }
      // 5. Routes Master
      else if (method === 'GET' && pathname === '/api/routes') {
        sendJson(res, 200, { ok: true, routes: service.listRoutes() });
      } else if (method === 'POST' && pathname === '/api/routes') {
        const body = await parseJsonBody(req);
        statusCode = 201;
        sendJson(res, 201, { ok: true, ...service.addRoute(body, clientMutationIdFromHeader ?? body?.client_mutation_id) });
      } else if (method === 'PATCH' && pathname.startsWith('/api/routes/')) {
        const id = decodeURIComponent(pathname.slice('/api/routes/'.length));
        const body = await parseJsonBody(req);
        sendJson(res, 200, { ok: true, ...service.updateRoute(id, body) });
      } else if (method === 'DELETE' && pathname.startsWith('/api/routes/')) {
        const id = decodeURIComponent(pathname.slice('/api/routes/'.length));
        sendJson(res, 200, { ok: true, ...service.deleteRoute(id) });
      }
      // 6. Drivers Master
      else if (method === 'GET' && pathname === '/api/drivers') {
        sendJson(res, 200, { ok: true, drivers: service.listDrivers() });
      } else if (method === 'POST' && pathname === '/api/drivers') {
        const body = await parseJsonBody(req);
        statusCode = 201;
        sendJson(res, 201, { ok: true, ...service.addDriver(body, clientMutationIdFromHeader ?? body?.client_mutation_id) });
      } else if (method === 'PATCH' && pathname.startsWith('/api/drivers/')) {
        const id = decodeURIComponent(pathname.slice('/api/drivers/'.length));
        const body = await parseJsonBody(req);
        sendJson(res, 200, { ok: true, ...service.updateDriver(id, body) });
      }
      // 7. Handover Trips
      else if (method === 'GET' && pathname === '/api/trips') {
        const vehicleId = urlObj.searchParams.get('vehicle_id');
        const driverId = urlObj.searchParams.get('driver_id');
        const routeId = urlObj.searchParams.get('route_id');
        sendJson(res, 200, { ok: true, trips: service.listTrips({ vehicleId, driverId, routeId }) });
      } else if (method === 'POST' && pathname === '/api/trips/handover') {
        const body = await parseJsonBody(req);
        const mutationId = clientMutationIdFromHeader ?? body?.client_mutation_id ?? null;
        const result = service.logHandoverTrip(body, mutationId);
        statusCode = result.idempotent_replay ? 200 : 201;
        sendJson(res, statusCode, { ok: true, ...result });
      } else if (method === 'PATCH' && pathname.startsWith('/api/trips/')) {
        const id = decodeURIComponent(pathname.slice('/api/trips/'.length));
        const body = await parseJsonBody(req);
        const mutationId = clientMutationIdFromHeader ?? body?.client_mutation_id ?? null;
        sendJson(res, 200, { ok: true, ...service.updateTrip(id, body, mutationId) });
      }
      // 8. Tyres & Tyre History
      else if (method === 'GET' && pathname === '/api/tires') {
        const vehicleId = urlObj.searchParams.get('vehicle_id');
        sendJson(res, 200, { ok: true, tires: service.listTires(vehicleId) });
      } else if (method === 'GET' && pathname === '/api/tires/history') {
        const vehicleId = urlObj.searchParams.get('vehicle_id');
        const positionId = urlObj.searchParams.get('position_id');
        sendJson(res, 200, {
          ok: true,
          history: service.listTireHistory({ vehicleId, positionId }),
        });
      } else if (method === 'POST' && pathname === '/api/tires/replace') {
        const body = await parseJsonBody(req);
        const mutationId = clientMutationIdFromHeader ?? body?.client_mutation_id ?? null;
        sendJson(res, 200, { ok: true, ...service.replaceTires(body, mutationId) });
      } else if (method === 'PATCH' && pathname === '/api/tires/target') {
        const body = await parseJsonBody(req);
        sendJson(res, 200, { ok: true, ...service.updateTireTarget(body) });
      }
      // 9. Oil & Grease Services
      else if (method === 'GET' && pathname === '/api/oils') {
        const vehicleId = urlObj.searchParams.get('vehicle_id');
        sendJson(res, 200, { ok: true, oil_services: service.listOils(vehicleId) });
      } else if (method === 'POST' && pathname === '/api/oils/service') {
        const body = await parseJsonBody(req);
        const mutationId = clientMutationIdFromHeader ?? body?.client_mutation_id ?? null;
        sendJson(res, 200, { ok: true, ...service.logOilService(body, mutationId) });
      } else if (method === 'PATCH' && pathname.startsWith('/api/oils/') && pathname.endsWith('/interval')) {
        const id = decodeURIComponent(
          pathname.slice('/api/oils/'.length, pathname.length - '/interval'.length)
        );
        const body = await parseJsonBody(req);
        sendJson(res, 200, { ok: true, ...service.updateOilInterval(id, body) });
      }
      // 10. Insights & Alerts
      else if (method === 'GET' && pathname === '/api/insights/summary') {
        const vehicleId = urlObj.searchParams.get('vehicle_id');
        sendJson(res, 200, { ok: true, summary: service.getInsightsSummary(vehicleId) });
      }
      // 11. Batch Offline Sync & Request Audit Logs
      else if (method === 'POST' && pathname === '/api/sync/batch') {
        const body = await parseJsonBody(req);
        sendJson(res, 200, { ok: true, ...service.applyBatchSync(body?.mutations) });
      } else if (method === 'GET' && pathname === '/api/logs/requests') {
        const limit = urlObj.searchParams.get('limit');
        sendJson(res, 200, { ok: true, logs: service.getRequestLogs(limit) });
      } else {
        statusCode = 404;
        sendJson(res, 404, {
          ok: false,
          error: { code: 'NOT_FOUND', message: `No endpoint matched ${method} ${pathname}` },
        });
      }
    } catch (err) {
      if (err instanceof ApiError) {
        statusCode = err.status;
        sendJson(res, err.status, {
          ok: false,
          error: { code: err.code, message: err.message, details: err.details },
        });
      } else {
        statusCode = 500;
        sendJson(res, 500, {
          ok: false,
          error: {
            code: 'INTERNAL_ERROR',
            message: err instanceof Error ? err.message : 'Unexpected server error',
          },
        });
      }
    } finally {
      if (method !== 'OPTIONS' && pathname !== '/api/logs/requests') {
        const durationMs = Math.round((performance.now() - reqStart) * 100) / 100;
        const entry = {
          timestamp: new Date().toISOString(),
          method,
          path: pathname + urlObj.search,
          status: statusCode,
          duration_ms: durationMs,
          action: actionLabel,
          platform: req.headers['x-client-platform'] ?? 'unknown',
        };
        try {
          storage.appendRequestLog(entry);
        } catch (error) {
          console.error('Could not persist request log', error);
        }
        if (!silentLogs) {
          console.log(
            `[API] ${entry.method} ${entry.path} -> ${entry.status} (${entry.duration_ms}ms)`
          );
        }
      }
    }
  });

  return { server, service, storage };
}
