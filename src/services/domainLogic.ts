import type {
  Deal,
  Invoice,
  LineItem,
  NexoraDatabase,
  OrderStatus,
  Product,
  SalesOrder,
  WorkspaceSettings,
} from '../types';

/**
 * Pure, hardened domain logic for Nexora ERP.
 * Shared by the frontend StoreContext and executable directly in Node regression tests.
 *
 * NOTE: Client-side checks improve data integrity and UX, NOT security against
 * malicious actors. Real authentication, authorization, JWT handling, tenant isolation,
 * and ACID database transactions MUST be enforced server-side.
 */

export interface TotalsResult {
  subtotal: number;
  discountTotal: number;
  taxable: number;
  taxAmount: number;
  total: number;
}

export interface InventoryMutationResult {
  ok: boolean;
  products: Product[];
  error?: string;
}

/** Round a finite number strictly to 2 decimal places (currency cents), symmetrically for +/-. */
export function roundCents(value: number): number {
  if (!Number.isFinite(value) || value === 0) return 0;
  const sign = value < 0 ? -1 : 1;
  return (sign * Math.round((Math.abs(value) + Number.EPSILON) * 100)) / 100;
}

/** Sanitize line items so qty, price, and discount are finite and strictly bounded. */
export function sanitizeLineItems(items: unknown): LineItem[] {
  if (!Array.isArray(items)) return [];
  return items
    .filter((it): it is LineItem => Boolean(it) && typeof it === 'object' && !Array.isArray(it))
    .map((rec) => {
      const qty = Number(rec.quantity);
      const price = Number(rec.unitPrice);
      const disc = Number(rec.discountPercent);
      return {
        ...rec,
        description: typeof rec.description === 'string' ? rec.description : '',
        quantity: Number.isFinite(qty) && qty > 0 ? qty : 0,
        unitPrice: Number.isFinite(price) && price > 0 ? roundCents(price) : 0,
        discountPercent: Number.isFinite(disc) ? Math.min(100, Math.max(0, disc)) : 0,
      };
    });
}

/** Check whether a SKU is already assigned to another product (case-insensitive). */
export function hasDuplicateSku(
  products: Product[],
  sku: string,
  excludeId?: string
): boolean {
  const normalized = sku.trim().toLowerCase();
  if (!normalized) return false;
  return products.some(
    (p) => p.id !== excludeId && p.sku.trim().toLowerCase() === normalized
  );
}

/** True once an invoice has been marked paid (settled ledger entry). */
export function isInvoiceSettled(invoice: Pick<Invoice, 'status'>): boolean {
  return invoice.status === 'paid';
}

/** Convert to exact integer minor units (cents) for drift-free summation. */
function toCents(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100);
}

function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

/**
 * Exact, bounded line-item financial calculator using integer-cent arithmetic.
 * - Rejects/clamps NaN, Infinity, negative quantities, negative unit prices.
 * - Clamps discounts strictly to [0, 100] and taxRate strictly to [0, 100].
 */
export function computeSafeLineItemsTotals(items: LineItem[], taxRate: number): TotalsResult {
  let subtotalCents = 0;
  let discountCents = 0;

  for (const item of items) {
    const rawQty = Number(item.quantity);
    const rawPrice = Number(item.unitPrice);
    const rawDisc = Number(item.discountPercent);

    const qty = Number.isFinite(rawQty) && rawQty > 0 ? rawQty : 0;
    const price = Number.isFinite(rawPrice) && rawPrice > 0 ? rawPrice : 0;
    const discPct = Number.isFinite(rawDisc) ? Math.min(100, Math.max(0, rawDisc)) : 0;

    const grossCents = toCents(qty * price);
    const lineDiscountCents = Math.round((grossCents * discPct) / 100);

    subtotalCents += grossCents;
    discountCents += lineDiscountCents;
  }

  const taxableCents = Math.max(0, subtotalCents - discountCents);
  const safeTaxRate = Number.isFinite(Number(taxRate))
    ? Math.min(100, Math.max(0, Number(taxRate)))
    : 0;
  const taxCents = Math.round((taxableCents * safeTaxRate) / 100);
  const totalCents = taxableCents + taxCents;

  return {
    subtotal: fromCents(subtotalCents),
    discountTotal: fromCents(discountCents),
    taxable: fromCents(taxableCents),
    taxAmount: fromCents(taxCents),
    total: fromCents(totalCents),
  };
}

/**
 * Neutralize spreadsheet formula injection (CWE-1236) before CSV serialization.
 * Prefixes cells beginning with =, +, -, @, tab, or carriage return with a single quote.
 */
export function sanitizeCsvCell(val: unknown): string {
  const raw = String(val ?? '');
  const trimmedStart = raw.replace(/^\s+/, '');
  const needsPrefix =
    raw.length > 0 &&
    (/^[=+\-@\t\r]/.test(raw) || /^[=+\-@]/.test(trimmedStart));
  const safe = needsPrefix ? `'${raw}` : raw;
  if (safe.includes(',') || safe.includes('"') || safe.includes('\n') || safe.includes('\r')) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/** Generate collision-safe, monotonic document numbers (e.g. SO-2026-1047, INV-2026-0897). */
export function nextDocumentNumber(
  prefix: string,
  existingNumbers: string[],
  floorSequence: number,
  year = new Date().getFullYear(),
  padWidth = 4
): string {
  const pattern = new RegExp(`^${prefix}-${year}-(\\d+)$`);
  let maxSeq = floorSequence - 1;
  for (const num of existingNumbers) {
    const match = pattern.exec(num);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (Number.isFinite(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  }
  return `${prefix}-${year}-${String(maxSeq + 1).padStart(padWidth, '0')}`;
}

/** Cryptographically strong ID generator with safe fallback. */
export function createSecureId(prefix: string): string {
  const g = globalThis.crypto;
  if (g && typeof g.randomUUID === 'function') {
    return `${prefix}_${g.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }
  if (g && typeof g.getRandomValues === 'function') {
    const buf = new Uint8Array(8);
    g.getRandomValues(buf);
    const hex = Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${prefix}_${hex}`;
  }
  throw new Error('Secure cryptographic random generator unavailable.');
}

/**
 * Atomic, all-or-nothing inventory transition for Sales Order status changes.
 * - Aggregates quantities across duplicate SKU lines in the same order.
 * - Rejects fulfillment if ANY referenced SKU has insufficient stock (zero partial writes).
 * - Automatically restocks when transitioning out of `fulfilled` (e.g., cancelled/draft).
 */
export function applyOrderInventoryTransition(
  products: Product[],
  order: SalesOrder,
  prevStatus: OrderStatus,
  nextStatus: OrderStatus,
  nowIso = new Date().toISOString()
): InventoryMutationResult {
  if (prevStatus === nextStatus) {
    return { ok: true, products };
  }

  // Aggregate demand by productId across ALL line items (prevents duplicate-line under-deduction)
  const demandByProduct = new Map<string, number>();
  for (const item of order.items) {
    if (!item.productId) continue;
    const qty = Number(item.quantity);
    if (!Number.isFinite(qty) || qty <= 0 || !Number.isInteger(qty)) {
      return {
        ok: false,
        products,
        error: `Invalid stocked quantity for "${item.description || item.productId}" (must be a positive whole integer).`,
      };
    }
    demandByProduct.set(item.productId, (demandByProduct.get(item.productId) ?? 0) + qty);
  }

  if (demandByProduct.size === 0) {
    return { ok: true, products };
  }

  const productMap = new Map(products.map((p) => [p.id, p]));

  // Fulfilling: verify EVERY SKU exists and has enough stock BEFORE mutating anything
  if (nextStatus === 'fulfilled' && prevStatus !== 'fulfilled') {
    for (const [productId, requiredQty] of demandByProduct.entries()) {
      const prod = productMap.get(productId);
      if (!prod) {
        return {
          ok: false,
          products,
          error: `Referenced product "${productId}" no longer exists in inventory.`,
        };
      }
      if (prod.quantity < requiredQty) {
        return {
          ok: false,
          products,
          error: `Insufficient stock for ${prod.sku} (${prod.name}): need ${requiredQty}, have ${prod.quantity}.`,
        };
      }
    }
    const nextProducts = products.map((p) => {
      const requiredQty = demandByProduct.get(p.id);
      if (!requiredQty) return p;
      return {
        ...p,
        quantity: p.quantity - requiredQty,
        updatedAt: nowIso,
      };
    });
    return { ok: true, products: nextProducts };
  }

  // Reversing fulfillment: restock all deducted units atomically
  if (prevStatus === 'fulfilled' && nextStatus !== 'fulfilled') {
    const nextProducts = products.map((p) => {
      const restockQty = demandByProduct.get(p.id);
      if (!restockQty) return p;
      return {
        ...p,
        quantity: p.quantity + restockQty,
        updatedAt: nowIso,
      };
    });
    return { ok: true, products: nextProducts };
  }

  return { ok: true, products };
}

/**
 * Reconcile inventory atomically when editing line items on an already-fulfilled order.
 * Computes net demand delta per productId, rejects any increase that would oversell,
 * and returns restocked units for removed/reduced SKU lines.
 */
export function reconcileFulfilledOrderEdit(
  products: Product[],
  prevItems: LineItem[],
  nextItems: LineItem[],
  nowIso = new Date().toISOString()
): InventoryMutationResult {
  const aggregate = (items: LineItem[]): { ok: true; map: Map<string, number> } | { ok: false; error: string } => {
    const map = new Map<string, number>();
    for (const item of items) {
      if (!item.productId) continue;
      const qty = Number(item.quantity);
      if (!Number.isFinite(qty) || qty <= 0 || !Number.isInteger(qty)) {
        return {
          ok: false,
          error: `Invalid stocked quantity for "${item.description || item.productId}" (must be a positive whole integer).`,
        };
      }
      map.set(item.productId, (map.get(item.productId) ?? 0) + qty);
    }
    return { ok: true, map };
  };

  const prevAgg = aggregate(prevItems);
  if (!prevAgg.ok) return { ok: false, products, error: prevAgg.error };
  const nextAgg = aggregate(nextItems);
  if (!nextAgg.ok) return { ok: false, products, error: nextAgg.error };

  const allIds = new Set([...prevAgg.map.keys(), ...nextAgg.map.keys()]);
  const deltas = new Map<string, number>();
  const productMap = new Map(products.map((p) => [p.id, p]));

  for (const id of allIds) {
    const delta = (nextAgg.map.get(id) ?? 0) - (prevAgg.map.get(id) ?? 0);
    if (delta === 0) continue;
    const prod = productMap.get(id);
    if (!prod) {
      if (delta > 0) {
        return {
          ok: false,
          products,
          error: `Referenced product "${id}" no longer exists in inventory.`,
        };
      }
      continue;
    }
    if (prod.quantity - delta < 0) {
      return {
        ok: false,
        products,
        error: `Insufficient stock for ${prod.sku} (${prod.name}): need ${delta} more, have ${prod.quantity}.`,
      };
    }
    deltas.set(id, delta);
  }

  if (deltas.size === 0) {
    return { ok: true, products };
  }

  return {
    ok: true,
    products: products.map((p) => {
      const delta = deltas.get(p.id);
      if (!delta) return p;
      return {
        ...p,
        quantity: p.quantity - delta,
        updatedAt: nowIso,
      };
    }),
  };
}

/** Validate and apply an explicit integer stock adjustment, rejecting NaN or negative results. */
export function applyStockAdjustment(
  products: Product[],
  productId: string,
  delta: number,
  nowIso = new Date().toISOString()
): InventoryMutationResult {
  if (!Number.isFinite(delta) || !Number.isInteger(delta)) {
    return { ok: false, products, error: 'Stock adjustment must be a finite whole integer.' };
  }
  const target = products.find((p) => p.id === productId);
  if (!target) {
    return { ok: false, products, error: 'Product not found.' };
  }
  const nextQty = target.quantity + delta;
  if (nextQty < 0) {
    return {
      ok: false,
      products,
      error: `Cannot reduce ${target.sku} below 0 (current: ${target.quantity}, delta: ${delta}).`,
    };
  }
  return {
    ok: true,
    products: products.map((p) =>
      p.id === productId ? { ...p, quantity: nextQty, updatedAt: nowIso } : p
    ),
  };
}

/** Guard against double-converting a Deal into duplicate active Sales Orders. */
export function findExistingOrderForDeal(orders: SalesOrder[], deal: Deal): SalesOrder | undefined {
  return orders.find((o) => o.dealId === deal.id && o.status !== 'cancelled');
}

/** Guard against double-invoicing a Sales Order. */
export function findExistingInvoiceForOrder(
  invoices: Invoice[],
  order: SalesOrder
): Invoice | undefined {
  if (order.invoiceId) {
    const byId = invoices.find((i) => i.id === order.invoiceId);
    if (byId) return byId;
  }
  return invoices.find((i) => i.orderId === order.id);
}

/** Validate base API URL and disallow insecure/executable schemes or embedded credentials. */
export function validateApiBaseUrl(rawUrl: string | undefined | null): string | null {
  if (typeof rawUrl !== 'string' || rawUrl.trim().length === 0) return null;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }
  if (parsed.username || parsed.password) {
    return null;
  }
  const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocal)) {
    return null;
  }
  return parsed.toString().replace(/\/$/, '');
}

/** Ensure request paths are strictly relative API paths (prevents SSRF / traversal / CRLF). */
export function validateRelativeApiPath(path: string): string {
  if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//')) {
    throw new Error(`Invalid API path "${path}": must be a single-slash relative path.`);
  }
  if (/[\r\n\0\\]/.test(path)) {
    throw new Error(`Invalid API path "${path}": forbidden control or backslash characters.`);
  }
  const pathOnly = path.split('?')[0];
  let decoded = pathOnly;
  try {
    decoded = decodeURIComponent(pathOnly);
  } catch {
    throw new Error(`Invalid API path "${path}": malformed URL encoding.`);
  }
  if (decoded.includes('..') || decoded.includes('\\') || /[\r\n\0]/.test(decoded) || decoded.startsWith('//')) {
    throw new Error(`Invalid API path "${path}": traversal or control characters forbidden.`);
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(decoded.slice(1))) {
    throw new Error(`Invalid API path "${path}": scheme-like prefix forbidden.`);
  }
  return path;
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/** Recursively strip prototype-pollution keys from untrusted JSON payloads. */
export function stripDangerousKeys<T>(input: T): T {
  if (input === null || typeof input !== 'object') return input;
  if (Array.isArray(input)) {
    return input.map((item) => stripDangerousKeys(item)) as unknown as T;
  }
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(k)) continue;
    clean[k] = stripDangerousKeys(v);
  }
  return clean as T;
}

const VALID_CURRENCIES = new Set<WorkspaceSettings['currency']>(['USD', 'EUR', 'GBP', 'INR']);
const VALID_DEAL_STAGES = new Set<Deal['stage']>(['lead', 'qualified', 'proposal', 'negotiation', 'won', 'lost']);
const VALID_PRIORITIES = new Set<Deal['priority']>(['low', 'medium', 'high']);
const VALID_ORDER_STATUSES = new Set<OrderStatus>(['draft', 'confirmed', 'fulfilled', 'cancelled']);
const VALID_INVOICE_STATUSES = new Set<Invoice['status']>(['draft', 'sent', 'paid', 'overdue']);
const MAX_SNAPSHOT_RECORDS = 50_000;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/** Strict runtime validation for JSON backups and localStorage hydration. */
export function validateDatabaseSnapshot(
  raw: unknown
): { ok: true; data: NexoraDatabase } | { ok: false; error: string } {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Snapshot must be a JSON object.' };
  }
  const clean = stripDangerousKeys(raw) as Record<string, unknown>;

  const requiredArrays = ['deals', 'orders', 'products', 'invoices', 'team', 'activities'] as const;
  let totalRecords = 0;
  for (const key of requiredArrays) {
    const arr = clean[key];
    if (!Array.isArray(arr)) {
      return { ok: false, error: `Invalid snapshot: "${key}" must be an array.` };
    }
    if (!arr.every(isPlainObject)) {
      return { ok: false, error: `Invalid snapshot: "${key}" contains non-object entries.` };
    }
    totalRecords += arr.length;
  }
  if (totalRecords > MAX_SNAPSHOT_RECORDS) {
    return { ok: false, error: `Snapshot exceeds maximum record limit (${MAX_SNAPSHOT_RECORDS}).` };
  }

  if (!isPlainObject(clean.settings)) {
    return { ok: false, error: 'Invalid snapshot: "settings" object is required.' };
  }

  const s = clean.settings;
  const currency = VALID_CURRENCIES.has(s.currency as WorkspaceSettings['currency'])
    ? (s.currency as WorkspaceSettings['currency'])
    : 'USD';

  const taxRate = Number(s.defaultTaxRate);
  const paymentTerms = Number(s.paymentTermsDays);

  const normalizedSettings: WorkspaceSettings = {
    workspaceName: typeof s.workspaceName === 'string' && s.workspaceName.trim() ? s.workspaceName.trim().slice(0, 80) : 'Nexora Corp',
    workspaceDomain: typeof s.workspaceDomain === 'string' && s.workspaceDomain.trim() ? s.workspaceDomain.trim().slice(0, 100) : 'nexora.io',
    currency,
    defaultTaxRate: Number.isFinite(taxRate) ? Math.min(100, Math.max(0, taxRate)) : 8.5,
    fiscalYearStart: typeof s.fiscalYearStart === 'string' ? s.fiscalYearStart : 'January',
    tableDensity: s.tableDensity === 'compact' ? 'compact' : 'comfortable',
    paymentTermsDays: Number.isFinite(paymentTerms) ? Math.min(365, Math.max(0, Math.round(paymentTerms))) : 30,
    companyAddress: typeof s.companyAddress === 'string' ? s.companyAddress.slice(0, 240) : '',
    companyEmail: typeof s.companyEmail === 'string' ? s.companyEmail.slice(0, 120) : '',
  };

  // Validate product quantities, prices, and SKU uniqueness
  const seenSkus = new Set<string>();
  const products = (clean.products as Product[]).map((p) => ({
    ...p,
    sku: typeof p.sku === 'string' ? p.sku.trim() : '',
    quantity: Number.isFinite(Number(p.quantity)) ? Math.max(0, Math.round(Number(p.quantity))) : 0,
    reorderPoint: Number.isFinite(Number(p.reorderPoint)) ? Math.max(0, Math.round(Number(p.reorderPoint))) : 0,
    unitCost: Number.isFinite(Number(p.unitCost)) ? Math.max(0, roundCents(Number(p.unitCost))) : 0,
    unitPrice: Number.isFinite(Number(p.unitPrice)) ? Math.max(0, roundCents(Number(p.unitPrice))) : 0,
  }));
  for (const p of products) {
    if (!p.sku) continue;
    const key = p.sku.toLowerCase();
    if (seenSkus.has(key)) {
      return { ok: false, error: `Invalid snapshot: duplicate SKU "${p.sku}".` };
    }
    seenSkus.add(key);
  }

  const deals = (clean.deals as Deal[]).map((d) => ({
    ...d,
    stage: VALID_DEAL_STAGES.has(d.stage) ? d.stage : 'lead',
    priority: VALID_PRIORITIES.has(d.priority) ? d.priority : 'medium',
    value: Number.isFinite(Number(d.value)) ? Math.max(0, roundCents(Number(d.value))) : 0,
    probability: Number.isFinite(Number(d.probability)) ? Math.min(100, Math.max(0, Math.round(Number(d.probability)))) : 0,
    notes: Array.isArray(d.notes) ? d.notes.filter(isPlainObject) : [],
  }));

  const orders = (clean.orders as SalesOrder[]).map((o) => ({
    ...o,
    status: VALID_ORDER_STATUSES.has(o.status) ? o.status : 'draft',
    items: sanitizeLineItems(o.items),
    taxRate: Number.isFinite(Number(o.taxRate)) ? Math.min(100, Math.max(0, Number(o.taxRate))) : 0,
  }));

  const invoices = (clean.invoices as Invoice[]).map((i) => ({
    ...i,
    status: VALID_INVOICE_STATUSES.has(i.status) ? i.status : 'draft',
    items: sanitizeLineItems(i.items),
    taxRate: Number.isFinite(Number(i.taxRate)) ? Math.min(100, Math.max(0, Number(i.taxRate))) : 0,
  }));

  const team = (clean.team as NexoraDatabase['team']).map((m) => ({
    ...m,
    quota:
      m.quota === undefined
        ? undefined
        : Number.isFinite(Number(m.quota))
        ? Math.max(0, roundCents(Number(m.quota)))
        : 0,
  }));

  return {
    ok: true,
    data: {
      deals,
      orders,
      products,
      invoices,
      team,
      activities: clean.activities as NexoraDatabase['activities'],
      settings: normalizedSettings,
      version: typeof clean.version === 'number' && Number.isFinite(clean.version) && clean.version > 0 ? clean.version : 1,
    },
  };
}
