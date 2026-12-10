import type http from 'node:http';

export function createBackendServer(options?: {
  dbPath?: string | null;
  silentLogs?: boolean;
}): {
  server: http.Server;
  service: unknown;
  storage: unknown;
};
