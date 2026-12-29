import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  ActivityEvent,
  Deal,
  DealStage,
  Invoice,
  NavSection,
  NexoraDatabase,
  OrderStatus,
  Product,
  SalesOrder,
  TeamMember,
  WorkspaceSettings,
} from '../types';
import { nexoraApi } from '../services/api';
import { createSeedData } from '../services/seedData';
import { generateId, toInputDate } from '../lib/utils';
import {
  applyOrderInventoryTransition,
  applyStockAdjustment,
  findExistingInvoiceForOrder,
  findExistingOrderForDeal,
  hasDuplicateSku,
  isInvoiceSettled,
  nextDocumentNumber,
  reconcileFulfilledOrderEdit,
  roundCents,
  sanitizeLineItems,
  validateDatabaseSnapshot,
} from '../services/domainLogic';

export type ToastVariant = 'success' | 'info' | 'warning' | 'error';
export type AccentPalette = 'cobalt' | 'emerald' | 'violet' | 'copper';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
}

export type QuickCreateTarget = 'deal' | 'order' | 'product' | 'invoice' | 'member' | null;

interface StoreContextValue {
  db: NexoraDatabase;
  activeSection: NavSection;
  setActiveSection: (s: NavSection) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  setTheme: (t: 'light' | 'dark') => void;
  accent: AccentPalette;
  setAccent: (a: AccentPalette) => void;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  quickCreate: QuickCreateTarget;
  setQuickCreate: (target: QuickCreateTarget) => void;
  toasts: ToastItem[];
  notify: (title: string, description?: string, variant?: ToastVariant) => void;
  dismissToast: (id: string) => void;

  // Deals
  saveDeal: (deal: Omit<Deal, 'id' | 'createdAt' | 'updatedAt' | 'notes'> & { id?: string; notes?: Deal['notes'] }) => void;
  updateDealStage: (dealId: string, stage: DealStage) => void;
  addDealNote: (dealId: string, content: string) => void;
  deleteDeals: (ids: string[]) => void;
  convertDealToOrder: (dealId: string) => SalesOrder | null;

  // Sales Orders
  saveOrder: (order: Omit<SalesOrder, 'id' | 'createdAt' | 'updatedAt' | 'orderNumber'> & { id?: string; orderNumber?: string }) => SalesOrder;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  deleteOrders: (ids: string[]) => void;
  generateInvoiceFromOrder: (orderId: string) => Invoice | null;

  // Products / Inventory
  saveProduct: (product: Omit<Product, 'id' | 'updatedAt'> & { id?: string }) => void;
  adjustStock: (productId: string, delta: number, reason?: string) => void;
  deleteProducts: (ids: string[]) => void;

  // Invoices
  saveInvoice: (invoice: Omit<Invoice, 'id' | 'createdAt' | 'updatedAt' | 'invoiceNumber'> & { id?: string; invoiceNumber?: string }) => Invoice;
  markInvoicePaid: (invoiceIds: string[]) => void;
  sendInvoice: (invoiceId: string) => void;
  deleteInvoices: (ids: string[]) => void;

  // Team
  saveMember: (member: Omit<TeamMember, 'id' | 'joinedAt' | 'lastActive'> & { id?: string; joinedAt?: string; lastActive?: string }) => void;
  deleteMembers: (ids: string[]) => void;

  // Settings & System
  updateSettings: (patch: Partial<WorkspaceSettings>) => void;
  markAllActivitiesRead: () => void;
  resetDemoData: () => void;
  clearAllData: () => void;
  importDatabase: (data: NexoraDatabase) => boolean;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const STAGE_PROBABILITY: Record<DealStage, number> = {
  lead: 20,
  qualified: 40,
  proposal: 60,
  negotiation: 80,
  won: 100,
  lost: 0,
};

function makeActivity(
  type: ActivityEvent['type'],
  title: string,
  description: string,
  targetSection?: NavSection,
  actor = 'Elena Vance'
): ActivityEvent {
  return {
    id: generateId('act'),
    type,
    title,
    description,
    timestamp: new Date().toISOString(),
    actor,
    read: false,
    targetSection,
  };
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<NexoraDatabase>(() => createSeedData());
  const [hydrated, setHydrated] = useState(false);
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [commandOpen, setCommandOpen] = useState(false);
  const [quickCreate, setQuickCreate] = useState<QuickCreateTarget>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [theme, setThemeState] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('nexora_theme');
      if (saved === 'dark' || saved === 'light') return saved;
      return 'light';
    } catch {
      return 'light';
    }
  });

  const [accent, setAccentState] = useState<AccentPalette>(() => {
    try {
      const saved = localStorage.getItem('nexora_accent') as AccentPalette | null;
      if (saved === 'cobalt' || saved === 'emerald' || saved === 'violet' || saved === 'copper') {
        return saved;
      }
      return 'cobalt';
    } catch {
      return 'cobalt';
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-accent', accent);
    try {
      localStorage.setItem('nexora_accent', accent);
    } catch {
      // ignore storage errors
    }
  }, [accent]);

  const setAccent = useCallback((a: AccentPalette) => {
    setAccentState(a);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [activeSection]);

  useEffect(() => {
    let active = true;
    nexoraApi.loadAll().then((loaded) => {
      if (active) {
        setDb(loaded);
        setHydrated(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    void nexoraApi.saveAll(db);
  }, [db, hydrated]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('nexora_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (title: string, description?: string, variant: ToastVariant = 'success') => {
      const id = generateId('tst');
      setToasts((prev) => [...prev.slice(-3), { id, title, description, variant }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const setTheme = useCallback((t: 'light' | 'dark') => {
    setThemeState(t);
  }, []);

  // Global keyboard shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Deals
  const saveDeal = useCallback(
    (input: Omit<Deal, 'id' | 'createdAt' | 'updatedAt' | 'notes'> & { id?: string; notes?: Deal['notes'] }) => {
      const now = new Date().toISOString();
      setDb((prev) => {
        if (input.id) {
          const deals = prev.deals.map((d) =>
            d.id === input.id ? { ...d, ...input, updatedAt: now, notes: input.notes ?? d.notes } : d
          );
          return {
            ...prev,
            deals,
            activities: [makeActivity('deal', 'Deal updated', `${input.title} (${input.company})`, 'crm'), ...prev.activities].slice(0, 60),
          };
        }
        const newDeal: Deal = {
          ...input,
          id: generateId('dl'),
          notes: input.notes ?? [],
          createdAt: now,
          updatedAt: now,
        };
        return {
          ...prev,
          deals: [newDeal, ...prev.deals],
          activities: [makeActivity('deal', 'New deal created', `${newDeal.title} for ${newDeal.company}`, 'crm'), ...prev.activities].slice(0, 60),
        };
      });
      notify(input.id ? 'Deal updated' : 'Deal created', `${input.title} · ${input.company}`, 'success');
    },
    [notify]
  );

  const updateDealStage = useCallback(
    (dealId: string, stage: DealStage) => {
      const now = new Date().toISOString();
      setDb((prev) => {
        const target = prev.deals.find((d) => d.id === dealId);
        if (!target || target.stage === stage) return prev;
        const deals = prev.deals.map((d) =>
          d.id === dealId ? { ...d, stage, probability: STAGE_PROBABILITY[stage], updatedAt: now } : d
        );
        return {
          ...prev,
          deals,
          activities: [
            makeActivity('deal', `Deal moved to ${stage}`, `${target.title} (${target.company})`, 'crm'),
            ...prev.activities,
          ].slice(0, 60),
        };
      });
      notify('Pipeline updated', `Moved deal to ${stage.charAt(0).toUpperCase() + stage.slice(1)}`, 'info');
    },
    [notify]
  );

  const addDealNote = useCallback(
    (dealId: string, content: string) => {
      const trimmed = content.trim();
      if (!trimmed) return;
      const now = new Date().toISOString();
      setDb((prev) => {
        const actor = prev.team[0]?.name ?? 'Elena Vance';
        const actorId = prev.team[0]?.id ?? 'tm_1';
        const deals = prev.deals.map((d) =>
          d.id === dealId
            ? {
                ...d,
                updatedAt: now,
                notes: [
                  { id: generateId('nt'), authorId: actorId, authorName: actor, content: trimmed, createdAt: now },
                  ...d.notes,
                ],
              }
            : d
        );
        return { ...prev, deals };
      });
      notify('Note added', undefined, 'success');
    },
    [notify]
  );

  const deleteDeals = useCallback(
    (ids: string[]) => {
      const set = new Set(ids);
      setDb((prev) => ({
        ...prev,
        deals: prev.deals.filter((d) => !set.has(d.id)),
        activities: [
          makeActivity('deal', `Removed ${ids.length} deal${ids.length === 1 ? '' : 's'}`, 'Deleted from CRM pipeline', 'crm'),
          ...prev.activities,
        ].slice(0, 60),
      }));
      notify('Deals removed', `${ids.length} record${ids.length === 1 ? '' : 's'} deleted`, 'info');
    },
    [notify]
  );

  const convertDealToOrder = useCallback(
    (dealId: string): SalesOrder | null => {
      const deal = db.deals.find((d) => d.id === dealId);
      if (!deal) return null;
      const existing = findExistingOrderForDeal(db.orders, deal);
      if (existing) {
        notify(
          'Order already exists',
          `${existing.orderNumber} is already linked to this deal.`,
          'warning'
        );
        return existing;
      }
      const now = new Date().toISOString();
      const orderNumber = nextDocumentNumber(
        'SO',
        db.orders.map((o) => o.orderNumber),
        1041
      );
      const newOrder: SalesOrder = {
        id: generateId('ord'),
        orderNumber,
        customerName: deal.company,
        customerEmail: deal.contactEmail,
        dealId: deal.id,
        status: 'draft',
        items: [
          {
            id: generateId('li'),
            description: deal.title,
            quantity: 1,
            unitPrice: Math.max(0, roundCents(deal.value)),
            discountPercent: 0,
          },
        ],
        taxRate: Math.min(100, Math.max(0, db.settings.defaultTaxRate)),
        orderDate: toInputDate(0),
        expectedDelivery: toInputDate(14),
        ownerId: deal.ownerId,
        notes: `Converted from CRM deal ${deal.title}.`,
        createdAt: now,
        updatedAt: now,
      };
      setDb((prev) => ({
        ...prev,
        deals: prev.deals.map((d) => (d.id === dealId ? { ...d, stage: 'won', probability: 100, updatedAt: now } : d)),
        orders: [newOrder, ...prev.orders],
        activities: [
          makeActivity('order', 'Deal converted to Sales Order', `${newOrder.orderNumber} created for ${deal.company}`, 'sales'),
          ...prev.activities,
        ].slice(0, 60),
      }));
      notify('Sales Order created', `${newOrder.orderNumber} ready in Sales`, 'success');
      return newOrder;
    },
    [db.deals, db.orders, db.settings.defaultTaxRate, notify]
  );

  // Sales Orders
  const saveOrder = useCallback(
    (
      input: Omit<SalesOrder, 'id' | 'createdAt' | 'updatedAt' | 'orderNumber'> & {
        id?: string;
        orderNumber?: string;
      }
    ): SalesOrder => {
      const now = new Date().toISOString();
      const isEdit = Boolean(input.id);
      const safeItems = sanitizeLineItems(input.items);
      const existingOrder = isEdit ? db.orders.find((o) => o.id === input.id) : undefined;

      // Reconcile inventory atomically when editing line items on an already-fulfilled order.
      if (existingOrder && existingOrder.status === 'fulfilled') {
        const reconciled = reconcileFulfilledOrderEdit(
          db.products,
          existingOrder.items,
          safeItems,
          now
        );
        if (!reconciled.ok) {
          notify('Cannot update fulfilled order', reconciled.error ?? 'Insufficient inventory.', 'error');
          return existingOrder;
        }
      }

      const saved: SalesOrder = {
        ...input,
        items: safeItems,
        id: input.id ?? generateId('ord'),
        orderNumber:
          input.orderNumber ??
          nextDocumentNumber(
            'SO',
            db.orders.map((o) => o.orderNumber),
            1041
          ),
        taxRate: Math.min(100, Math.max(0, Number(input.taxRate) || 0)),
        createdAt: now,
        updatedAt: now,
      };
      setDb((prev) => {
        if (isEdit) {
          const prevOrder = prev.orders.find((o) => o.id === saved.id);
          let nextProducts = prev.products;
          if (prevOrder && prevOrder.status === 'fulfilled') {
            const inner = reconcileFulfilledOrderEdit(prev.products, prevOrder.items, safeItems, now);
            if (!inner.ok) return prev;
            nextProducts = inner.products;
          }
          return {
            ...prev,
            products: nextProducts,
            orders: prev.orders.map((o) =>
              o.id === saved.id ? { ...o, ...saved, createdAt: o.createdAt, updatedAt: now } : o
            ),
            activities: [
              makeActivity('order', 'Sales order updated', `${saved.orderNumber} (${saved.customerName})`, 'sales'),
              ...prev.activities,
            ].slice(0, 60),
          };
        }
        return {
          ...prev,
          orders: [saved, ...prev.orders],
          activities: [
            makeActivity('order', 'Sales order created', `${saved.orderNumber} for ${saved.customerName}`, 'sales'),
            ...prev.activities,
          ].slice(0, 60),
        };
      });
      notify(isEdit ? 'Order updated' : 'Order created', saved.orderNumber, 'success');
      return saved;
    },
    [db.orders, db.products, notify]
  );

  const updateOrderStatus = useCallback(
    (orderId: string, status: OrderStatus) => {
      const now = new Date().toISOString();
      const currentOrder = db.orders.find((o) => o.id === orderId);
      if (!currentOrder || currentOrder.status === status) return;

      const invResult = applyOrderInventoryTransition(
        db.products,
        currentOrder,
        currentOrder.status,
        status,
        now
      );
      if (!invResult.ok) {
        notify('Cannot update order status', invResult.error ?? 'Insufficient inventory.', 'error');
        return;
      }

      const wasFulfilled = currentOrder.status === 'fulfilled' && status !== 'fulfilled';
      setDb((prev) => {
        const order = prev.orders.find((o) => o.id === orderId);
        if (!order) return prev;
        const innerCheck = applyOrderInventoryTransition(
          prev.products,
          order,
          order.status,
          status,
          now
        );
        if (!innerCheck.ok) return prev;
        return {
          ...prev,
          products: innerCheck.products,
          orders: prev.orders.map((o) => (o.id === orderId ? { ...o, status, updatedAt: now } : o)),
          activities: [
            makeActivity(
              'order',
              `Order marked ${status}`,
              `${order.orderNumber} for ${order.customerName}${
                status === 'fulfilled'
                  ? ' (inventory deducted atomically)'
                  : wasFulfilled
                  ? ' (inventory restocked)'
                  : ''
              }`,
              'sales'
            ),
            ...prev.activities,
          ].slice(0, 60),
        };
      });
      notify(
        `Order ${status}`,
        status === 'fulfilled'
          ? 'Stock quantities deducted atomically.'
          : wasFulfilled
          ? 'Previously deducted stock restored.'
          : undefined,
        status === 'cancelled' ? 'warning' : 'success'
      );
    },
    [db.orders, db.products, notify]
  );

  const deleteOrders = useCallback(
    (ids: string[]) => {
      const set = new Set(ids);
      const blocked = db.orders.filter((o) => set.has(o.id) && o.status === 'fulfilled');
      if (blocked.length > 0) {
        notify(
          'Cannot delete fulfilled order(s)',
          `Cancel ${blocked.map((o) => o.orderNumber).join(', ')} first so inventory restocks atomically.`,
          'error'
        );
        return;
      }
      setDb((prev) => ({
        ...prev,
        orders: prev.orders.filter((o) => !set.has(o.id)),
        invoices: prev.invoices.map((inv) =>
          inv.orderId && set.has(inv.orderId) ? { ...inv, orderId: undefined } : inv
        ),
      }));
      notify('Orders deleted', `${ids.length} order${ids.length === 1 ? '' : 's'} removed`, 'info');
    },
    [db.orders, notify]
  );

  const generateInvoiceFromOrder = useCallback(
    (orderId: string): Invoice | null => {
      const order = db.orders.find((o) => o.id === orderId);
      if (!order) return null;
      const existing = findExistingInvoiceForOrder(db.invoices, order);
      if (existing) {
        notify(
          'Invoice already exists',
          `${existing.invoiceNumber} is already linked to ${order.orderNumber}.`,
          'warning'
        );
        return existing;
      }
      const now = new Date().toISOString();
      const invoiceNumber = nextDocumentNumber(
        'INV',
        db.invoices.map((i) => i.invoiceNumber),
        891
      );
      const inv: Invoice = {
        id: generateId('inv'),
        invoiceNumber,
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        billingAddress: 'Customer billing address on file',
        orderId: order.id,
        status: 'draft',
        items: order.items.map((it) => ({ ...it, id: generateId('ili') })),
        taxRate: Math.min(100, Math.max(0, order.taxRate)),
        issueDate: toInputDate(0),
        dueDate: toInputDate(db.settings.paymentTermsDays || 30),
        notes: `Generated from sales order ${order.orderNumber}.`,
        createdAt: now,
        updatedAt: now,
      };
      setDb((prev) => ({
        ...prev,
        invoices: [inv, ...prev.invoices],
        orders: prev.orders.map((o) => (o.id === order.id ? { ...o, invoiceId: inv.id, updatedAt: now } : o)),
        activities: [
          makeActivity('invoice', 'Invoice generated', `${inv.invoiceNumber} linked to ${order.orderNumber}`, 'invoices'),
          ...prev.activities,
        ].slice(0, 60),
      }));
      notify('Invoice generated', `${inv.invoiceNumber} created in Invoices`, 'success');
      return inv;
    },
    [db.invoices, db.orders, db.settings.paymentTermsDays, notify]
  );

  // Inventory
  const saveProduct = useCallback(
    (input: Omit<Product, 'id' | 'updatedAt'> & { id?: string }) => {
      const now = new Date().toISOString();
      const trimmedSku = input.sku.trim();
      if (!trimmedSku) {
        notify('Invalid SKU', 'Product SKU cannot be blank.', 'error');
        return;
      }
      if (hasDuplicateSku(db.products, trimmedSku, input.id)) {
        notify('Duplicate SKU', `SKU "${trimmedSku}" is already assigned to another product.`, 'error');
        return;
      }
      const sanitized = {
        ...input,
        sku: trimmedSku,
        quantity: Math.max(0, Math.round(Number(input.quantity) || 0)),
        reorderPoint: Math.max(0, Math.round(Number(input.reorderPoint) || 0)),
        unitCost: Math.max(0, roundCents(Number(input.unitCost) || 0)),
        unitPrice: Math.max(0, roundCents(Number(input.unitPrice) || 0)),
      };
      setDb((prev) => {
        if (hasDuplicateSku(prev.products, trimmedSku, input.id)) return prev;
        if (input.id) {
          return {
            ...prev,
            products: prev.products.map((p) => (p.id === input.id ? { ...p, ...sanitized, updatedAt: now } : p)),
            activities: [
              makeActivity('inventory', 'Product updated', `${sanitized.sku} · ${sanitized.name}`, 'inventory'),
              ...prev.activities,
            ].slice(0, 60),
          };
        }
        const product: Product = { ...sanitized, id: generateId('prd'), updatedAt: now };
        return {
          ...prev,
          products: [product, ...prev.products],
          activities: [
            makeActivity('inventory', 'New SKU added', `${product.sku} · ${product.name}`, 'inventory'),
            ...prev.activities,
          ].slice(0, 60),
        };
      });
      notify(input.id ? 'Product updated' : 'Product added', `${sanitized.sku} · ${sanitized.name}`, 'success');
    },
    [db.products, notify]
  );

  const adjustStock = useCallback(
    (productId: string, delta: number, reason = 'Manual adjustment') => {
      const now = new Date().toISOString();
      const check = applyStockAdjustment(db.products, productId, delta, now);
      if (!check.ok) {
        notify('Invalid stock adjustment', check.error, 'error');
        return;
      }
      setDb((prev) => {
        const prod = prev.products.find((p) => p.id === productId);
        if (!prod) return prev;
        const inner = applyStockAdjustment(prev.products, productId, delta, now);
        if (!inner.ok) return prev;
        const nextQty = prod.quantity + delta;
        return {
          ...prev,
          products: inner.products,
          activities: [
            makeActivity(
              'inventory',
              `Stock adjusted (${delta >= 0 ? '+' : ''}${delta})`,
              `${prod.sku}: ${prod.quantity} → ${nextQty} units (${reason})`,
              'inventory'
            ),
            ...prev.activities,
          ].slice(0, 60),
        };
      });
      notify('Stock updated', reason, 'info');
    },
    [db.products, notify]
  );

  const deleteProducts = useCallback(
    (ids: string[]) => {
      const set = new Set(ids);
      setDb((prev) => ({
        ...prev,
        products: prev.products.filter((p) => !set.has(p.id)),
      }));
      notify('Products deleted', `${ids.length} SKU${ids.length === 1 ? '' : 's'} removed`, 'info');
    },
    [notify]
  );

  // Invoices
  const saveInvoice = useCallback(
    (
      input: Omit<Invoice, 'id' | 'createdAt' | 'updatedAt' | 'invoiceNumber'> & {
        id?: string;
        invoiceNumber?: string;
      }
    ): Invoice => {
      const now = new Date().toISOString();
      const isEdit = Boolean(input.id);
      const existingInv = isEdit ? db.invoices.find((i) => i.id === input.id) : undefined;
      const safeItems = sanitizeLineItems(input.items);

      // Settled invoices are immutable for financial fields (amounts, tax, status, paidAt).
      if (existingInv && isInvoiceSettled(existingInv)) {
        const immutableInv: Invoice = {
          ...existingInv,
          notes: input.notes ?? existingInv.notes,
          billingAddress: input.billingAddress ?? existingInv.billingAddress,
          updatedAt: now,
        };
        setDb((prev) => ({
          ...prev,
          invoices: prev.invoices.map((i) => (i.id === existingInv.id ? immutableInv : i)),
        }));
        notify(
          'Invoice is settled',
          `${existingInv.invoiceNumber} is paid; amounts and status remain locked.`,
          'info'
        );
        return immutableInv;
      }

      const inv: Invoice = {
        ...input,
        items: safeItems,
        id: input.id ?? generateId('inv'),
        invoiceNumber:
          input.invoiceNumber ??
          nextDocumentNumber(
            'INV',
            db.invoices.map((i) => i.invoiceNumber),
            891
          ),
        taxRate: Math.min(100, Math.max(0, Number(input.taxRate) || 0)),
        createdAt: now,
        updatedAt: now,
      };
      setDb((prev) => {
        if (isEdit) {
          return {
            ...prev,
            invoices: prev.invoices.map((i) =>
              i.id === inv.id
                ? isInvoiceSettled(i)
                  ? i
                  : {
                      ...i,
                      ...inv,
                      createdAt: i.createdAt,
                      updatedAt: now,
                    }
                : i
            ),
          };
        }
        return {
          ...prev,
          invoices: [inv, ...prev.invoices],
          activities: [
            makeActivity('invoice', 'Invoice created', `${inv.invoiceNumber} for ${inv.customerName}`, 'invoices'),
            ...prev.activities,
          ].slice(0, 60),
        };
      });
      notify(isEdit ? 'Invoice updated' : 'Invoice created', inv.invoiceNumber, 'success');
      return inv;
    },
    [db.invoices, notify]
  );

  const markInvoicePaid = useCallback(
    (invoiceIds: string[]) => {
      const set = new Set(invoiceIds);
      const eligible = db.invoices.filter((i) => set.has(i.id) && !isInvoiceSettled(i));
      if (eligible.length === 0) {
        notify('Already paid', 'Selected invoice(s) are already settled.', 'info');
        return;
      }
      const paidDate = toInputDate(0);
      const now = new Date().toISOString();
      setDb((prev) => {
        let count = 0;
        const invoices = prev.invoices.map((i) => {
          if (!set.has(i.id) || isInvoiceSettled(i)) return i;
          count += 1;
          return { ...i, status: 'paid' as const, paidAt: i.paidAt ?? paidDate, updatedAt: now };
        });
        if (count === 0) return prev;
        return {
          ...prev,
          invoices,
          activities: [
            makeActivity(
              'invoice',
              `Marked ${count} invoice${count === 1 ? '' : 's'} paid`,
              'Payment recorded in ledger',
              'invoices'
            ),
            ...prev.activities,
          ].slice(0, 60),
        };
      });
      notify('Payment recorded', `Settlement timestamp locked on ${eligible.length} invoice(s).`, 'success');
    },
    [db.invoices, notify]
  );

  const sendInvoice = useCallback(
    (invoiceId: string) => {
      const now = new Date().toISOString();
      setDb((prev) => {
        const target = prev.invoices.find((i) => i.id === invoiceId);
        if (!target) return prev;
        return {
          ...prev,
          invoices: prev.invoices.map((i) =>
            i.id === invoiceId ? { ...i, status: i.status === 'draft' ? 'sent' : i.status, updatedAt: now } : i
          ),
          activities: [
            makeActivity('invoice', 'Invoice reminder sent', `Emailed ${target.invoiceNumber} to ${target.customerEmail}`, 'invoices'),
            ...prev.activities,
          ].slice(0, 60),
        };
      });
      notify('Invoice dispatched', 'Delivery confirmation logged', 'success');
    },
    [notify]
  );

  const deleteInvoices = useCallback(
    (ids: string[]) => {
      const set = new Set(ids);
      setDb((prev) => ({
        ...prev,
        invoices: prev.invoices.filter((i) => !set.has(i.id)),
        orders: prev.orders.map((o) =>
          o.invoiceId && set.has(o.invoiceId) ? { ...o, invoiceId: undefined } : o
        ),
      }));
      notify('Invoices deleted', `${ids.length} record${ids.length === 1 ? '' : 's'} removed`, 'info');
    },
    [notify]
  );

  // Team
  const saveMember = useCallback(
    (
      input: Omit<TeamMember, 'id' | 'joinedAt' | 'lastActive'> & {
        id?: string;
        joinedAt?: string;
        lastActive?: string;
      }
    ) => {
      const now = new Date().toISOString();
      setDb((prev) => {
        if (input.id) {
          return {
            ...prev,
            team: prev.team.map((m) => (m.id === input.id ? { ...m, ...input } : m)),
            activities: [
              makeActivity('team', 'Member updated', `${input.name} · ${input.role}`, 'team'),
              ...prev.activities,
            ].slice(0, 60),
          };
        }
        const member: TeamMember = {
          ...input,
          id: generateId('tm'),
          joinedAt: input.joinedAt ?? toInputDate(0),
          lastActive: input.lastActive ?? now,
        };
        return {
          ...prev,
          team: [member, ...prev.team],
          activities: [
            makeActivity('team', 'Team member invited', `${member.name} (${member.department})`, 'team'),
            ...prev.activities,
          ].slice(0, 60),
        };
      });
      notify(input.id ? 'Member updated' : 'Invitation sent', `${input.name} · ${input.email}`, 'success');
    },
    [notify]
  );

  const deleteMembers = useCallback(
    (ids: string[]) => {
      const set = new Set(ids);
      setDb((prev) => ({
        ...prev,
        team: prev.team.filter((m) => !set.has(m.id)),
      }));
      notify('Member removed', `${ids.length} user${ids.length === 1 ? '' : 's'} deleted`, 'info');
    },
    [notify]
  );

  // Settings & System
  const updateSettings = useCallback(
    (patch: Partial<WorkspaceSettings>) => {
      setDb((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
        activities: [
          makeActivity('system', 'Workspace settings saved', 'Configuration updated', 'settings'),
          ...prev.activities,
        ].slice(0, 60),
      }));
      notify('Settings saved', 'Changes applied across workspace', 'success');
    },
    [notify]
  );

  const markAllActivitiesRead = useCallback(() => {
    setDb((prev) => ({
      ...prev,
      activities: prev.activities.map((a) => ({ ...a, read: true })),
    }));
  }, []);

  const resetDemoData = useCallback(() => {
    void nexoraApi.resetDemoData().then((seed) => {
      setDb(seed);
      notify('Demo data restored', 'All modules repopulated with fresh sample records.', 'success');
    });
  }, [notify]);

  const clearAllData = useCallback(() => {
    void nexoraApi.clearAllData(db.settings).then((empty) => {
      setDb(empty);
      notify('Workspace cleared', 'All records removed so you can start fresh or preview empty states.', 'warning');
    });
  }, [db.settings, notify]);

  const importDatabase = useCallback(
    (data: NexoraDatabase): boolean => {
      const result = validateDatabaseSnapshot(data);
      if (!result.ok) {
        notify('Invalid backup file', result.error, 'error');
        return false;
      }
      setDb(result.data);
      notify('Data imported', 'Workspace safely validated and restored from JSON backup.', 'success');
      return true;
    },
    [notify]
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      db,
      activeSection,
      setActiveSection,
      theme,
      toggleTheme,
      setTheme,
      accent,
      setAccent,
      commandOpen,
      setCommandOpen,
      quickCreate,
      setQuickCreate,
      toasts,
      notify,
      dismissToast,
      saveDeal,
      updateDealStage,
      addDealNote,
      deleteDeals,
      convertDealToOrder,
      saveOrder,
      updateOrderStatus,
      deleteOrders,
      generateInvoiceFromOrder,
      saveProduct,
      adjustStock,
      deleteProducts,
      saveInvoice,
      markInvoicePaid,
      sendInvoice,
      deleteInvoices,
      saveMember,
      deleteMembers,
      updateSettings,
      markAllActivitiesRead,
      resetDemoData,
      clearAllData,
      importDatabase,
    }),
    [
      db,
      activeSection,
      theme,
      toggleTheme,
      setTheme,
      accent,
      setAccent,
      commandOpen,
      quickCreate,
      toasts,
      notify,
      dismissToast,
      saveDeal,
      updateDealStage,
      addDealNote,
      deleteDeals,
      convertDealToOrder,
      saveOrder,
      updateOrderStatus,
      deleteOrders,
      generateInvoiceFromOrder,
      saveProduct,
      adjustStock,
      deleteProducts,
      saveInvoice,
      markInvoicePaid,
      sendInvoice,
      deleteInvoices,
      saveMember,
      deleteMembers,
      updateSettings,
      markAllActivitiesRead,
      resetDemoData,
      clearAllData,
      importDatabase,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
