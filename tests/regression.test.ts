import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  applyOrderInventoryTransition,
  applyStockAdjustment,
  computeSafeLineItemsTotals,
  createSecureId,
  findExistingInvoiceForOrder,
  findExistingOrderForDeal,
  hasDuplicateSku,
  isInvoiceSettled,
  nextDocumentNumber,
  reconcileFulfilledOrderEdit,
  roundCents,
  sanitizeCsvCell,
  sanitizeLineItems,
  stripDangerousKeys,
  validateApiBaseUrl,
  validateDatabaseSnapshot,
  validateRelativeApiPath,
} from '../src/services/domainLogic.ts';
import type { Deal, Invoice, LineItem, Product, SalesOrder } from '../src/types/index.ts';

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'prd_a',
    sku: 'NX-A',
    name: 'Widget A',
    description: '',
    category: 'Hardware',
    quantity: 10,
    reorderPoint: 2,
    unitCost: 10,
    unitPrice: 25,
    supplier: 'Test',
    warehouse: 'US',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeOrder(overrides: Partial<SalesOrder> = {}): SalesOrder {
  return {
    id: 'ord_1',
    orderNumber: 'SO-2026-1041',
    customerName: 'Acme',
    customerEmail: 'ap@acme.com',
    status: 'confirmed',
    items: [],
    taxRate: 8.5,
    orderDate: '2026-01-01',
    expectedDelivery: '2026-01-10',
    ownerId: 'tm_1',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('Financial Integrity', () => {
  it('computes exact cent-rounded totals without IEEE-754 float drift', () => {
    const items: LineItem[] = [
      { id: '1', description: 'A', quantity: 1, unitPrice: 0.1, discountPercent: 0 },
      { id: '2', description: 'B', quantity: 1, unitPrice: 0.2, discountPercent: 0 },
    ];
    const result = computeSafeLineItemsTotals(items, 0);
    assert.equal(result.subtotal, 0.3);
    assert.equal(result.total, 0.3);
    assert.equal(roundCents(1.005), 1.01);
    assert.equal(roundCents(-1.005), -1.01);
    assert.equal(roundCents(-0), 0);
  });

  it('sanitizes line items and detects settled invoices', () => {
    const cleaned = sanitizeLineItems([
      null,
      { id: '1', description: 'A', quantity: -3, unitPrice: -10, discountPercent: 180 },
      { id: '2', description: 'B', quantity: 2, unitPrice: 19.995, discountPercent: Number.NaN },
    ]);
    assert.equal(cleaned.length, 2);
    assert.equal(cleaned[0].quantity, 0);
    assert.equal(cleaned[0].unitPrice, 0);
    assert.equal(cleaned[0].discountPercent, 100);
    assert.equal(cleaned[1].unitPrice, 20);
    assert.equal(cleaned[1].discountPercent, 0);

    assert.equal(isInvoiceSettled({ status: 'paid' }), true);
    assert.equal(isInvoiceSettled({ status: 'draft' }), false);
  });

  it('rejects negative quantities, negative prices, NaN, Infinity, and out-of-range discounts/tax', () => {
    const items: LineItem[] = [
      { id: '1', description: 'NegQty', quantity: -5, unitPrice: 100, discountPercent: 0 },
      { id: '2', description: 'NegPrice', quantity: 2, unitPrice: -50, discountPercent: 0 },
      { id: '3', description: 'NaNItem', quantity: Number.NaN, unitPrice: Number.POSITIVE_INFINITY, discountPercent: 150 },
      { id: '4', description: 'Valid', quantity: 2, unitPrice: 100, discountPercent: -25 },
    ];
    const result = computeSafeLineItemsTotals(items, -10);
    assert.equal(result.subtotal, 200);
    assert.equal(result.discountTotal, 0);
    assert.equal(result.taxAmount, 0);
    assert.equal(result.total, 200);

    const capped = computeSafeLineItemsTotals(
      [{ id: '5', description: 'Cap', quantity: 1, unitPrice: 100, discountPercent: 150 }],
      250
    );
    assert.equal(capped.discountTotal, 100);
    assert.equal(capped.taxable, 0);
    assert.equal(capped.total, 0);
  });

  it('generates monotonic collision-safe document numbers even after deletions', () => {
    const nextSo = nextDocumentNumber('SO', ['SO-2026-1041', 'SO-2026-1049', 'SO-2025-9999'], 1041, 2026);
    assert.equal(nextSo, 'SO-2026-1050');

    const firstInv = nextDocumentNumber('INV', [], 891, 2026);
    assert.equal(firstInv, 'INV-2026-0891');
  });

  it('guards against duplicate deal conversion and double invoicing', () => {
    const deal: Deal = {
      id: 'dl_1',
      title: 'Expansion',
      company: 'Acme',
      contactName: 'Jo',
      contactEmail: 'jo@acme.com',
      value: 10000,
      stage: 'negotiation',
      probability: 80,
      priority: 'high',
      ownerId: 'tm_1',
      expectedCloseDate: '2026-02-01',
      source: 'Inbound',
      notes: [],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    const activeOrder = makeOrder({ dealId: 'dl_1', status: 'draft' });
    const cancelledOrder = makeOrder({ dealId: 'dl_1', status: 'cancelled' });
    assert.equal(findExistingOrderForDeal([cancelledOrder], deal), undefined);
    assert.equal(findExistingOrderForDeal([cancelledOrder, activeOrder], deal)?.id, 'ord_1');

    const inv: Invoice = {
      id: 'inv_1',
      invoiceNumber: 'INV-2026-0891',
      customerName: 'Acme',
      customerEmail: 'ap@acme.com',
      billingAddress: 'Addr',
      orderId: 'ord_1',
      status: 'draft',
      items: [],
      taxRate: 8.5,
      issueDate: '2026-01-01',
      dueDate: '2026-01-31',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    assert.equal(findExistingInvoiceForOrder([inv], activeOrder)?.id, 'inv_1');
  });
});

describe('Inventory Consistency', () => {
  it('aggregates duplicate SKU line items atomically on fulfillment', () => {
    const products = [makeProduct({ id: 'prd_a', sku: 'NX-A', quantity: 10 })];
    const order = makeOrder({
      items: [
        { id: 'l1', productId: 'prd_a', description: 'A', quantity: 4, unitPrice: 25, discountPercent: 0 },
        { id: 'l2', productId: 'prd_a', description: 'A extra', quantity: 3, unitPrice: 25, discountPercent: 0 },
      ],
    });
    const res = applyOrderInventoryTransition(products, order, 'confirmed', 'fulfilled');
    assert.equal(res.ok, true);
    assert.equal(res.products[0].quantity, 3);
  });

  it('rejects fulfillment atomically with zero partial mutation when ANY SKU is short', () => {
    const products = [
      makeProduct({ id: 'prd_a', sku: 'NX-A', quantity: 10 }),
      makeProduct({ id: 'prd_b', sku: 'NX-B', quantity: 2 }),
    ];
    const order = makeOrder({
      items: [
        { id: 'l1', productId: 'prd_a', description: 'A', quantity: 4, unitPrice: 25, discountPercent: 0 },
        { id: 'l2', productId: 'prd_b', description: 'B', quantity: 5, unitPrice: 25, discountPercent: 0 },
      ],
    });
    const res = applyOrderInventoryTransition(products, order, 'confirmed', 'fulfilled');
    assert.equal(res.ok, false);
    assert.match(res.error ?? '', /Insufficient stock for NX-B/);
    assert.equal(res.products[0].quantity, 10);
    assert.equal(res.products[1].quantity, 2);
  });

  it('restocks deducted inventory when a fulfilled order is cancelled', () => {
    const products = [makeProduct({ id: 'prd_a', quantity: 3 })];
    const order = makeOrder({
      status: 'fulfilled',
      items: [{ id: 'l1', productId: 'prd_a', description: 'A', quantity: 7, unitPrice: 25, discountPercent: 0 }],
    });
    const res = applyOrderInventoryTransition(products, order, 'fulfilled', 'cancelled');
    assert.equal(res.ok, true);
    assert.equal(res.products[0].quantity, 10);
  });

  it('rejects non-integer, NaN, and negative-result stock adjustments', () => {
    const products = [makeProduct({ id: 'prd_a', quantity: 5 })];
    assert.equal(applyStockAdjustment(products, 'prd_a', 1.5).ok, false);
    assert.equal(applyStockAdjustment(products, 'prd_a', Number.NaN).ok, false);
    assert.equal(applyStockAdjustment(products, 'prd_a', -6).ok, false);
    const ok = applyStockAdjustment(products, 'prd_a', -5);
    assert.equal(ok.ok, true);
    assert.equal(ok.products[0].quantity, 0);
  });

  it('rejects fractional quantities and missing SKUs on fulfillment', () => {
    const products = [makeProduct({ id: 'prd_a', quantity: 10 })];
    const fracOrder = makeOrder({
      items: [{ id: 'l1', productId: 'prd_a', description: 'A', quantity: 1.5, unitPrice: 25, discountPercent: 0 }],
    });
    assert.equal(applyOrderInventoryTransition(products, fracOrder, 'confirmed', 'fulfilled').ok, false);

    const missingOrder = makeOrder({
      items: [{ id: 'l1', productId: 'prd_deleted', description: 'Gone', quantity: 1, unitPrice: 25, discountPercent: 0 }],
    });
    assert.equal(applyOrderInventoryTransition(products, missingOrder, 'confirmed', 'fulfilled').ok, false);
  });

  it('reconciles inventory deltas atomically when editing a fulfilled order', () => {
    const products = [
      makeProduct({ id: 'prd_a', sku: 'NX-A', quantity: 6 }),
      makeProduct({ id: 'prd_b', sku: 'NX-B', quantity: 1 }),
    ];
    const prevItems: LineItem[] = [
      { id: 'l1', productId: 'prd_a', description: 'A', quantity: 4, unitPrice: 25, discountPercent: 0 },
    ];
    // Increase A from 4->6 (delta +2, ok) and reduce? Test decrease 4->1 (restocks +3 -> 9)
    const reduced = reconcileFulfilledOrderEdit(products, prevItems, [
      { id: 'l1', productId: 'prd_a', description: 'A', quantity: 1, unitPrice: 25, discountPercent: 0 },
    ]);
    assert.equal(reduced.ok, true);
    assert.equal(reduced.products[0].quantity, 9);

    // Increase A from 4->7 (+3, ok) while requesting B=5 (+5, short!) -> rejected atomically
    const oversell = reconcileFulfilledOrderEdit(products, prevItems, [
      { id: 'l1', productId: 'prd_a', description: 'A', quantity: 7, unitPrice: 25, discountPercent: 0 },
      { id: 'l2', productId: 'prd_b', description: 'B', quantity: 5, unitPrice: 25, discountPercent: 0 },
    ]);
    assert.equal(oversell.ok, false);
    assert.equal(oversell.products[0].quantity, 6);
    assert.equal(oversell.products[1].quantity, 1);
  });

  it('detects duplicate SKUs case-insensitively', () => {
    const products = [makeProduct({ id: 'prd_a', sku: 'NX-100' })];
    assert.equal(hasDuplicateSku(products, ' nx-100 '), true);
    assert.equal(hasDuplicateSku(products, 'nx-100', 'prd_a'), false);
    assert.equal(hasDuplicateSku(products, 'NX-200'), false);
  });
});

describe('Security & Input Validation', () => {
  it('neutralizes CSV formula injection payloads (CWE-1236)', () => {
    assert.equal(sanitizeCsvCell('=CMD|"/C calc"!A0'), `"'=CMD|""/C calc""!A0"`);
    assert.equal(sanitizeCsvCell('+1+1'), "'+1+1");
    assert.equal(sanitizeCsvCell('-2+3'), "'-2+3");
    assert.equal(sanitizeCsvCell('@SUM(A1:A2)'), "'@SUM(A1:A2)");
    assert.equal(sanitizeCsvCell('  =1+1'), "'  =1+1");
    assert.equal(sanitizeCsvCell('Normal Corp'), 'Normal Corp');
  });

  it('generates unique CSPRNG IDs', () => {
    const ids = new Set(Array.from({ length: 200 }, () => createSecureId('dl')));
    assert.equal(ids.size, 200);
    for (const id of ids) {
      assert.match(id, /^dl_[a-f0-9]{16}$/);
    }
  });

  it('validates API base URLs and blocks non-HTTPS remote origins and path traversal', () => {
    assert.equal(validateApiBaseUrl('https://api.nexora.io/v1/'), 'https://api.nexora.io/v1');
    assert.equal(validateApiBaseUrl('http://localhost:8000/api'), 'http://localhost:8000/api');
    assert.equal(validateApiBaseUrl('http://api.nexora.io/v1'), null);
    assert.equal(validateApiBaseUrl('https://user:pass@api.nexora.io/v1'), null);
    assert.equal(validateApiBaseUrl('javascript:alert(1)'), null);
    assert.equal(validateApiBaseUrl(''), null);

    assert.equal(validateRelativeApiPath('/deals'), '/deals');
    assert.throws(() => validateRelativeApiPath('//evil.com/steal'));
    assert.throws(() => validateRelativeApiPath('https://evil.com/steal'));
    assert.throws(() => validateRelativeApiPath('/deals/../../admin'));
    assert.throws(() => validateRelativeApiPath('/deals/%2e%2e/admin'));
    assert.throws(() => validateRelativeApiPath('/deals\\..\\admin'));
    assert.throws(() => validateRelativeApiPath('/deals\0admin'));
    assert.throws(() => validateRelativeApiPath('/deals\r\nX-Injected: true'));
    assert.throws(() => validateRelativeApiPath('/http:evil.com'));
  });

  it('strips prototype pollution keys and validates database snapshots', () => {
    const poisoned = JSON.parse(
      '{"__proto__":{"polluted":true},"deals":[{"value":-50,"probability":999}],"orders":[],"products":[{"quantity":-3,"unitPrice":-10,"unitCost":5,"reorderPoint":2}],"invoices":[],"team":[],"activities":[],"settings":{"workspaceName":"Test","currency":"BAD","defaultTaxRate":500,"paymentTermsDays":-5}}'
    );
    const stripped = stripDangerousKeys(poisoned) as Record<string, unknown>;
    assert.equal(Object.prototype.hasOwnProperty.call(stripped, '__proto__'), false);
    assert.equal(({} as Record<string, unknown>).polluted, undefined);

    const result = validateDatabaseSnapshot(poisoned);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.data.settings.currency, 'USD');
      assert.equal(result.data.settings.defaultTaxRate, 100);
      assert.equal(result.data.settings.paymentTermsDays, 0);
      assert.equal(result.data.products[0].quantity, 0);
      assert.equal(result.data.products[0].unitPrice, 0);
      assert.equal(result.data.deals[0].value, 0);
      assert.equal(result.data.deals[0].probability, 100);
    }

    assert.equal(validateDatabaseSnapshot(null).ok, false);
    assert.equal(validateDatabaseSnapshot({ deals: [] }).ok, false);

    // Non-object entries inside arrays rejected cleanly without throwing
    const badEntries = validateDatabaseSnapshot({
      deals: [],
      orders: [],
      products: [null],
      invoices: [],
      team: [],
      activities: [],
      settings: {},
    });
    assert.equal(badEntries.ok, false);

    // Duplicate SKUs inside imported snapshot rejected
    const dupSku = validateDatabaseSnapshot({
      deals: [],
      orders: [],
      products: [makeProduct({ id: '1', sku: 'NX-DUP' }), makeProduct({ id: '2', sku: 'nx-dup' })],
      invoices: [],
      team: [],
      activities: [],
      settings: {},
    });
    assert.equal(dupSku.ok, false);

    // Invalid enums and negative team quota normalized
    const badEnums = validateDatabaseSnapshot({
      deals: [{ id: 'd1', stage: 'hacked', priority: 'urgent', value: 100, probability: 50 }],
      orders: [{ id: 'o1', status: 'bogus', items: [], taxRate: 10 }],
      products: [],
      invoices: [{ id: 'i1', status: 'forged', items: [], taxRate: 10 }],
      team: [{ id: 't1', quota: -500 }],
      activities: [],
      settings: {},
    });
    assert.equal(badEnums.ok, true);
    if (badEnums.ok) {
      assert.equal(badEnums.data.deals[0].stage, 'lead');
      assert.equal(badEnums.data.deals[0].priority, 'medium');
      assert.equal(badEnums.data.orders[0].status, 'draft');
      assert.equal(badEnums.data.invoices[0].status, 'draft');
      assert.equal(badEnums.data.team[0].quota, 0);
    }
  });
});
