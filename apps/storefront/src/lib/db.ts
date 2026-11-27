import Dexie, { type Table } from 'dexie';

/**
 * Structured local persistence for PUBLIC data only.
 * - meta: last seen content version (stale-content detection)
 * - draft: unsent enquiry message text (never name/phone, never "submitted" enquiries)
 */
interface Meta { key: string; value: string }
interface Draft { key: string; topic: string; message: string; savedAt: number }
class LocalDb extends Dexie {
  meta!: Table<Meta, string>; draft!: Table<Draft, string>;
  constructor() { super('hifive-public'); this.version(1).stores({ meta: 'key', draft: 'key' }); }
}
export const db = new LocalDb();
