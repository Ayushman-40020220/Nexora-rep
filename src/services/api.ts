import type {
  ActivityEvent,
  Deal,
  Invoice,
  NexoraDatabase,
  Product,
  SalesOrder,
  TeamMember,
  WorkspaceSettings,
} from '../types';
import { createSeedData } from './seedData';
import { getApiBaseUrl } from './httpAdapter';
import { validateDatabaseSnapshot } from './domainLogic';

const STORAGE_KEY = 'nexora_erp_db_v1';

function readDb(): NexoraDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedData();
      writeDb(seed);
      return seed;
    }
    const parsed: unknown = JSON.parse(raw);
    const validated = validateDatabaseSnapshot(parsed);
    if (!validated.ok) {
      console.warn('Corrupted or invalid Nexora local state; resetting to seed:', validated.error);
      const seed = createSeedData();
      writeDb(seed);
      return seed;
    }
    return validated.data;
  } catch {
    return createSeedData();
  }
}

function writeDb(db: NexoraDatabase): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch (err) {
    console.warn('Unable to persist Nexora state to localStorage:', err);
  }
}

/**
 * Clean async repository / API service layer.
 * Uses localStorage persistence by default, while keeping every operation
 * async & REST-shaped so switching to `httpAdapter` is seamless.
 */
export const nexoraApi = {
  getMode(): 'remote' | 'local' {
    return getApiBaseUrl() ? 'remote' : 'local';
  },

  async loadAll(): Promise<NexoraDatabase> {
    return readDb();
  },

  async saveAll(db: NexoraDatabase): Promise<NexoraDatabase> {
    writeDb(db);
    return db;
  },

  async resetDemoData(): Promise<NexoraDatabase> {
    const seed = createSeedData();
    writeDb(seed);
    return seed;
  },

  async clearAllData(settings: WorkspaceSettings): Promise<NexoraDatabase> {
    const empty: NexoraDatabase = {
      deals: [],
      orders: [],
      products: [],
      invoices: [],
      team: [],
      activities: [],
      settings,
      version: 1,
    };
    writeDb(empty);
    return empty;
  },

  // REST-shaped collection helpers
  async upsertDeal(db: NexoraDatabase, deal: Deal): Promise<NexoraDatabase> {
    const exists = db.deals.some((d) => d.id === deal.id);
    const deals = exists ? db.deals.map((d) => (d.id === deal.id ? deal : d)) : [deal, ...db.deals];
    const next = { ...db, deals };
    writeDb(next);
    return next;
  },

  async deleteDeals(db: NexoraDatabase, ids: string[]): Promise<NexoraDatabase> {
    const set = new Set(ids);
    const next = { ...db, deals: db.deals.filter((d) => !set.has(d.id)) };
    writeDb(next);
    return next;
  },

  async upsertOrder(db: NexoraDatabase, order: SalesOrder): Promise<NexoraDatabase> {
    const exists = db.orders.some((o) => o.id === order.id);
    const orders = exists ? db.orders.map((o) => (o.id === order.id ? order : o)) : [order, ...db.orders];
    const next = { ...db, orders };
    writeDb(next);
    return next;
  },

  async upsertProduct(db: NexoraDatabase, product: Product): Promise<NexoraDatabase> {
    const exists = db.products.some((p) => p.id === product.id);
    const products = exists
      ? db.products.map((p) => (p.id === product.id ? product : p))
      : [product, ...db.products];
    const next = { ...db, products };
    writeDb(next);
    return next;
  },

  async upsertInvoice(db: NexoraDatabase, invoice: Invoice): Promise<NexoraDatabase> {
    const exists = db.invoices.some((i) => i.id === invoice.id);
    const invoices = exists
      ? db.invoices.map((i) => (i.id === invoice.id ? invoice : i))
      : [invoice, ...db.invoices];
    const next = { ...db, invoices };
    writeDb(next);
    return next;
  },

  async upsertMember(db: NexoraDatabase, member: TeamMember): Promise<NexoraDatabase> {
    const exists = db.team.some((m) => m.id === member.id);
    const team = exists ? db.team.map((m) => (m.id === member.id ? member : m)) : [member, ...db.team];
    const next = { ...db, team };
    writeDb(next);
    return next;
  },

  async pushActivity(db: NexoraDatabase, activity: ActivityEvent): Promise<NexoraDatabase> {
    const next = { ...db, activities: [activity, ...db.activities].slice(0, 60) };
    writeDb(next);
    return next;
  },
};
