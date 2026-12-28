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
    if (fs.existsSync(this.filePath)) {
      // Only a missing database is a first run. Never replace unreadable data.
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      const keys = Object.keys(createSeedFleetState());
      if (!keys.every(key => Array.isArray(parsed?.fleet?.[key]))) {
        throw new Error('Invalid fleet database. Restore a valid backup before restarting.');
      }
      return { ...this.#createInitialDb(), ...parsed };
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

  #staging = false;

  transaction(fn) {
    const previous = this.db;
    this.#staging = true;
    try {
      const result = fn();
      this.#persist(this.db);
      return result;
    } catch (error) {
      this.db = previous;
      throw error;
    } finally {
      this.#staging = false;
    }
  }

  commit(nextDb) {
    if (!this.#staging) this.#persist(nextDb);
    this.db = nextDb;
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
    this.commit({ ...this.db, request_logs: logs });
  }
}
