import fs from 'node:fs';
import path from 'node:path';
import { createSeedFleetState, createSeedPreferences } from './seedData.mjs';

export class FleetStorage {
  /**
   * @param {string | null} filePath Pass `null` or `':memory:'` for isolated in-memory storage.
   */
  constructor(filePath = null) {
    this.filePath = filePath && filePath !== ':memory:' ? path.resolve(filePath) : null;
    this.db = this.#loadOrInitialize();
  }

  #createInitialDb() {
    return {
      schema_version: 'axlepulse.v1',
      fleet: createSeedFleetState(),
      preferences: createSeedPreferences(),
      sync_mutations: {},
      request_logs: [],
    };
  }

  #loadOrInitialize() {
    if (!this.filePath) {
      return this.#createInitialDb();
    }
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && parsed.fleet && Array.isArray(parsed.fleet.vehicles)) {
          return {
            schema_version: parsed.schema_version ?? 'axlepulse.v1',
            fleet: parsed.fleet,
            preferences: parsed.preferences ?? createSeedPreferences(),
            sync_mutations: parsed.sync_mutations ?? {},
            request_logs: Array.isArray(parsed.request_logs) ? parsed.request_logs : [],
          };
        }
      }
    } catch {
      // Fallback to fresh seed if corrupted file
    }
    const fresh = this.#createInitialDb();
    this.#persist(fresh);
    return fresh;
  }

  #persist(dbSnapshot) {
    if (!this.filePath) return;
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${this.filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(dbSnapshot, null, 2), 'utf8');
    fs.renameSync(tmpPath, this.filePath);
  }

  getDb() {
    return this.db;
  }

  commit(nextDb) {
    this.db = nextDb;
    this.#persist(this.db);
    return this.db;
  }

  resetDemoData() {
    const fresh = {
      ...this.#createInitialDb(),
      request_logs: this.db.request_logs.slice(-100),
    };
    return this.commit(fresh);
  }

  appendRequestLog(entry) {
    const logs = [...this.db.request_logs, entry].slice(-250);
    this.db = { ...this.db, request_logs: logs };
    this.#persist(this.db);
  }
}
