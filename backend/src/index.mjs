import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createBackendServer } from './server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4010);
const HOST = process.env.HOST || '127.0.0.1';
const DB_PATH =
  process.env.AXLEPULSE_DB_PATH || path.resolve(__dirname, '../data/axlepulse-db.json');

const { server } = createBackendServer({
  dbPath: DB_PATH,
  silentLogs: process.env.SILENT_LOGS === '1',
});

server.listen(PORT, HOST, () => {
  console.log(`AxlePulse Backend API listening on http://${HOST}:${PORT}`);
  console.log(`Persistence store: ${DB_PATH}`);
});
