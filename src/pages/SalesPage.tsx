import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Edit3,
  FileText,
  PackageCheck,
  Plus,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import type { LineItem, OrderStatus, SalesOrder } from '../types';
import { useStore } from '../context/StoreContext';
import {
  computeLineItemsTotals,
  exportToCsv,
  formatCurrency,
  formatDate,
  generateId,
  toInputDate,
} from '../lib/utils';
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  PageHeader,
  SearchInput,
  StatusBadge,
  Tabs,
} from '../components/ui/Primitives';
import { ConfirmDialog, Drawer, Modal } from '../components/ui/Overlays';
import { DataTable, type Column } from '../components/ui/DataTable';
import { LineItemsEditor } from '../components/ui/LineItemsEditor';

export function SalesPage() {
  const {
    db,
    quickCreate,
    setQuickCreate,
    saveOrder,
    updateOrderStatus,
    deleteOrders,
    generateInvoiceFromOrder,
    setActiveSection,
    notify,
  } = useStore();

  const currency = db.settings.currency;
  const [statusTab, setStatusTab] = useState<'all' | OrderStatus>('all');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string[] | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<SalesOrder | null>(null);
  const [form, setForm] = useState({
    customerName: '',
    customerEmail: '',
    status: 'draft' as OrderStatus,
    orderDate: toInputDate(0),
    expectedDelivery: toInputDate(14),
    ownerId: db.team[0]?.id ?? '',
    taxRate: db.settings.defaultTaxRate,
    notes: '',
    items: [] as LineItem[],
  });
  const [formError, setFormError] = useState('');

  const activeOrder = useMemo(
    () => db.orders.find((o) => o.id === activeOrderId) ?? null,
    [db.orders, activeOrderId]
  );

  const openCreateModal = () => {
    const first = db.products[0];
    setEditingOrder(null);
    setForm({
      customerName: '',
      customerEmail: '',
      status: 'draft',
      orderDate: toInputDate(0),
      expectedDelivery: toInputDate(14),
      ownerId: db.team[0]?.id ?? '',
      taxRate: db.settings.defaultTaxRate,
      notes: '',
      items: first
        ? [
            {
              id: generateId('li'),
              productId: first.id,
              sku: first.sku,
              description: first.name,
              quantity: 1,
              unitPrice: first.unitPrice,
              discountPercent: 0,
            },
          ]
        : [],
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (order: SalesOrder) => {
    setEditingOrder(order);
    setForm({
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      status: order.status,
      orderDate: order.orderDate,
      expectedDelivery: order.expectedDelivery,
      ownerId: order.ownerId,
      taxRate: order.taxRate,
      notes: order.notes ?? '',
      items: order.items,
    });
    setFormError('');
    setModalOpen(true);
  };

  useEffect(() => {
    if (quickCreate === 'order') {
      openCreateModal();
      setQuickCreate(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quickCreate]);

  const counts = useMemo(
    () => ({
      all: db.orders.length,
      draft: db.orders.filter((o) => o.status === 'draft').length,
      confirmed: db.orders.filter((o) => o.status === 'confirmed').length,
      fulfilled: db.orders.filter((o) => o.status === 'fulfilled').length,
      cancelled: db.orders.filter((o) => o.status === 'cancelled').length,
    }),
    [db.orders]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.orders.filter((o) => {
      if (statusTab !== 'all' && o.status !== statusTab) return false;
      if (q) {
        return (
          o.orderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerEmail.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [db.orders, statusTab, search]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customerName.trim()) {
      setFormError('Customer name is required.');
      return;
    }
    if (form.items.length === 0) {
      setFormError('Add at least one line item to the order.');
      return;
    }
    saveOrder({
      id: editingOrder?.id,
      orderNumber: editingOrder?.orderNumber,
      customerName: form.customerName.trim(),
      customerEmail: form.customerEmail.trim() || 'ap@customer.com',
      status: form.status,
      orderDate: form.orderDate,
      expectedDelivery: form.expectedDelivery,
      ownerId: form.ownerId,
      taxRate: form.taxRate,
      notes: form.notes.trim() || undefined,
      items: form.items,
      dealId: editingOrder?.dealId,
      invoiceId: editingOrder?.invoiceId,
    });
    setModalOpen(false);
  };

  const handleExport = () => {
    exportToCsv('nexora-sales-orders.csv', filtered as unknown as Record<string, unknown>[], [
      { key: 'orderNumber', label: 'Order #' },
      { key: 'customerName', label: 'Customer' },
      { key: 'status', label: 'Status' },
      {
        key: 'total',
        label: 'Total',
        format: (r) =>
          computeLineItemsTotals((r as unknown as SalesOrder).items, (r as unknown as SalesOrder).taxRate).total.toFixed(2),
      },
      { key: 'orderDate', label: 'Order Date' },
      { key: 'expectedDelivery', label: 'Expected Delivery' },
    ]);
    notify('Orders exported', `${filtered.length} sales orders downloaded`, 'success');
  };

  const columns: Column<SalesOrder>[] = [
    {
      id: 'orderNumber',
      header: 'Order #',
      sortable: true,
      accessor: (o) => o.orderNumber,
      cell: (o) => <span className="font-mono font-medium text-ink">{o.orderNumber}</span>,
    },
    {
      id: 'customer',
      header: 'Customer',
      sortable: true,
      accessor: (o) => o.customerName,
      cell: (o) => (
        <div>
          <div className="font-medium text-ink">{o.customerName}</div>
          <div className="text-[11.5px] text-ink-muted">{o.customerEmail}</div>
        </div>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      sortable: true,
      accessor: (o) => o.status,
      cell: (o) => <StatusBadge status={o.status} />,
    },
    {
      id: 'items',
      header: 'Items',
      align: 'center',
      cell: (o) => {
        const count = o.items.reduce((s, i) => s + i.quantity, 0);
        return (
          <span className="tabular-nums text-ink-secondary">
            {count} {count === 1 ? 'unit' : 'units'}
          </span>
        );
      },
    },
    {
      id: 'total',
      header: 'Total',
      sortable: true,
      align: 'right',
      accessor: (o) => computeLineItemsTotals(o.items, o.taxRate).total,
      cell: (o) => (
        <span className="font-semibold text-ink tabular-nums">
          {formatCurrency(computeLineItemsTotals(o.items, o.taxRate).total, currency)}
        </span>
      ),
    },
    {
      id: 'owner',
      header: 'Owner',
      cell: (o) => {
        const owner = db.team.find((m) => m.id === o.ownerId);
        return owner ? (
          <div className="flex items-center gap-2">
            <Avatar name={owner.name} color={owner.avatarColor} size="sm" />
            <span className="text-ink-secondary">{owner.name.split(' ')[0]}</span>
          </div>
        ) : (
          <span className="text-ink-muted">—</span>
        );
      },
    },
    {
      id: 'expectedDelivery',
      header: 'Delivery',
      sortable: true,
      accessor: (o) => o.expectedDelivery,
      cell: (o) => <span className="text-ink-secondary tabular-nums">{formatDate(o.expectedDelivery)}</span>,
    },
    {
      id: 'invoice',
      header: 'Invoice',
      cell: (o) =>
        o.invoiceId ? (
          <Badge tone="emerald">Linked</Badge>
        ) : (
          <span className="text-[12px] text-ink-muted">—</span>
        ),
    },
  ];

  const activeTotals = activeOrder
    ? computeLineItemsTotals(activeOrder.items, activeOrder.taxRate)
    : null;

  return (
    <div className="space-y-4 animate-fade-in">
      <PageHeader
        title="Sales Orders"
        description="Manage customer purchase commitments, fulfill shipments, and generate invoices."
        actions={
          <>
            <Button variant="secondary" leftIcon={<Download className="w-3.5 h-3.5" />} onClick={handleExport}>
              Export
            </Button>
            <Button variant="primary" leftIcon={<Plus className="w-3.5 h-3.5" />} onClick={openCreateModal}>
              New Order
            </Button>
          </>
        }
      />

      <Tabs
        active={statusTab}
        onChange={(v) => {
          setStatusTab(v);
          setSelectedIds([]);
        }}
        tabs={[
          { value: 'all', label: 'All Orders', count: counts.all },
          { value: 'draft', label: 'Draft', count: counts.draft },
          { value: 'confirmed', label: 'Confirmed', count: counts.confirmed },
          { value: 'fulfilled', label: 'Fulfilled', count: counts.fulfilled },
          { value: 'cancelled', label: 'Cancelled', count: counts.cancelled },
        ]}
      />

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search order #, customer, or email…"
          className="w-full sm:w-72"
        />
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        selectable
        selectedIds={selectedIds}
        onSelectedChange={setSelectedIds}
        onRowClick={(o) => setActiveOrderId(o.id)}
        initialSort={{ id: 'orderNumber', dir: 'desc' }}
        bulkActions={(ids) => (
          <Button
            size="xs"
            variant="danger"
            leftIcon={<Trash2 className="w-3.5 h-3.5" />}
            onClick={() => setDeleteTarget(ids)}
          >
            Delete ({ids.length})
          </Button>
        )}
        emptyState={
          <EmptyState
            icon={<ShoppingCart className="w-5 h-5" />}
            title={db.orders.length === 0 ? 'No sales orders yet' : 'No orders match this filter'}
            description={
              db.orders.length === 0
                ? 'Create a sales order directly or convert a won deal from CRM.'
                : 'Switch status tabs or clear your search query to view all orders.'
            }
            action={
              <Button variant="primary" leftIcon={<Plus className="w-3.5 h-3.5" />} onClick={openCreateModal}>
                New Order
              </Button>
            }
            secondaryAction={
              search || statusTab !== 'all' ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearch('');
                    setStatusTab('all');
                  }}
                >
                  Reset Filters
                </Button>
              ) : undefined
            }
          />
        }
      />

      {/* Order Detail Drawer */}
      <Drawer
        open={Boolean(activeOrder)}
        onClose={() => setActiveOrderId(null)}
        title={activeOrder?.orderNumber ?? ''}
        subtitle={
          activeOrder && (
            <>
              <span>{activeOrder.customerName}</span>
              <StatusBadge status={activeOrder.status} />
            </>
          )
        }
        headerActions={
          activeOrder && (
            <>
              <Button
                size="xs"
                variant="ghost"
                aria-label="Edit order"
                onClick={() => openEditModal(activeOrder)}
              >
                <Edit3 className="w-3.5 h-3.5" />
              </Button>
              <Button
                size="xs"
                variant="ghost"
                aria-label="Delete order"
                onClick={() => setDeleteTarget([activeOrder.id])}
                className="text-rose-500"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </>
          )
        }
        footer={
          activeOrder && (
            <div className="flex items-center justify-between w-full gap-2 flex-wrap">
              <div className="flex items-center gap-1.5">
                {activeOrder.status === 'draft' && (
                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={<CheckCircle2 className="w-3.5 h-3.5 text-sky-500" />}
                    onClick={() => updateOrderStatus(activeOrder.id, 'confirmed')}
                  >
                    Confirm
                  </Button>
                )}
                {(activeOrder.status === 'draft' || activeOrder.status === 'confirmed') && (
                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={<PackageCheck className="w-3.5 h-3.5 text-emerald-500" />}
                    onClick={() => updateOrderStatus(activeOrder.id, 'fulfilled')}
                  >
                    Mark Fulfilled
                  </Button>
                )}
              </div>
              {!activeOrder.invoiceId ? (
                <Button
                  size="sm"
                  variant="primary"
                  leftIcon={<FileText className="w-3.5 h-3.5" />}
                  onClick={() => {
                    const inv = generateInvoiceFromOrder(activeOrder.id);
                    if (inv) {
                      setActiveOrderId(null);
                      setActiveSection('invoices');
                    }
                  }}
                >
                  Generate Invoice
                </Button>
              ) : (
                <Button size="sm" variant="secondary" onClick={() => setActiveSection('invoices')}>
                  View Invoice
                </Button>
              )}
            </div>
          )
        }
      >
        {activeOrder && activeTotals && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 text-[13px]">
              <div className="p-3 rounded-lg bg-subtle/50 border border-line">
                <div className="text-[11px] uppercase tracking-wide text-ink-muted">Order Date</div>
                <div className="font-medium text-ink mt-0.5 tabular-nums">{formatDate(activeOrder.orderDate)}</div>
              </div>
              <div className="p-3 rounded-lg bg-subtle/50 border border-line">
                <div className="text-[11px] uppercase tracking-wide text-ink-muted">Expected Delivery</div>
                <div className="font-medium text-ink mt-0.5 tabular-nums">
                  {formatDate(activeOrder.expectedDelivery)}
                </div>
              </div>
            </div>

            <div className="border border-line rounded-lg overflow-hidden">
              <table className="w-full text-[13px]">
                <thead className="bg-subtle/60 border-b border-line text-[11px] uppercase tracking-wide text-ink-muted">
                  <tr>
                    <th className="px-3 py-2 text-left">Item</th>
                    <th className="px-3 py-2 text-right">Qty</th>
                    <th className="px-3 py-2 text-right">Price</th>
                    <th className="px-3 py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {activeOrder.items.map((item) => {
                    const amt = item.quantity * item.unitPrice * (1 - item.discountPercent / 100);
                    return (
                      <tr key={item.id}>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-ink">{item.description}</div>
                          {item.sku && <div className="text-[11px] font-mono text-ink-muted">{item.sku}</div>}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-ink-secondary">{item.quantity}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-ink-secondary">
                          {formatCurrency(item.unitPrice, currency)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-medium tabular-nums text-ink">
                          {formatCurrency(amt, currency)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="p-3.5 rounded-lg bg-subtle/45 border border-line space-y-1.5 text-[13px]">
              <div className="flex justify-between text-ink-secondary">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatCurrency(activeTotals.subtotal, currency)}</span>
              </div>
              {activeTotals.discountTotal > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <span>Discount</span>
                  <span className="tabular-nums">−{formatCurrency(activeTotals.discountTotal, currency)}</span>
                </div>
              )}
              <div className="flex justify-between text-ink-secondary">
                <span>Tax ({activeOrder.taxRate}%)</span>
                <span className="tabular-nums">{formatCurrency(activeTotals.taxAmount, currency)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-line text-[14px] font-semibold text-ink">
                <span>Order Total</span>
                <span className="tabular-nums">{formatCurrency(activeTotals.total, currency)}</span>
              </div>
            </div>

            {activeOrder.notes && (
              <div className="p-3 rounded-lg bg-subtle/40 border border-line">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted mb-1">Notes</div>
                <p className="text-[12.5px] text-ink-secondary">{activeOrder.notes}</p>
              </div>
            )}
          </div>
        )}
      </Drawer>

      {/* Create / Edit Order Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingOrder ? `Edit ${editingOrder.orderNumber}` : 'Create Sales Order'}
        description="Build order lines directly from your live inventory catalog."
        size="xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="order-form">
              {editingOrder ? 'Save Changes' : 'Create Order'}
            </Button>
          </>
        }
      >
        <form id="order-form" onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-[12.5px] text-rose-700 dark:text-rose-300">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label className="label-base">Customer Name *</label>
              <input
                className="input-base"
                value={form.customerName}
                onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                placeholder="Northstar Logistics"
              />
            </div>
            <div>
              <label className="label-base">Customer Email</label>
              <input
                type="email"
                className="input-base"
                value={form.customerEmail}
                onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
                placeholder="ap@customer.com"
              />
            </div>
            <div>
              <label className="label-base">Status</label>
              <select
                className="input-base"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as OrderStatus })}
              >
                <option value="draft">Draft</option>
                <option value="confirmed">Confirmed</option>
                <option value="fulfilled">Fulfilled</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <div>
              <label className="label-base">Order Date</label>
              <input
                type="date"
                className="input-base tabular-nums"
                value={form.orderDate}
                onChange={(e) => setForm({ ...form, orderDate: e.target.value })}
              />
            </div>
            <div>
              <label className="label-base">Expected Delivery</label>
              <input
                type="date"
                className="input-base tabular-nums"
                value={form.expectedDelivery}
                onChange={(e) => setForm({ ...form, expectedDelivery: e.target.value })}
              />
            </div>
            <div>
              <label className="label-base">Owner</label>
              <select
                className="input-base"
                value={form.ownerId}
                onChange={(e) => setForm({ ...form, ownerId: e.target.value })}
              >
                {db.team.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <LineItemsEditor
            items={form.items}
            onChange={(items) => setForm({ ...form, items })}
            products={db.products}
            taxRate={form.taxRate}
            onTaxRateChange={(taxRate) => setForm({ ...form, taxRate })}
            currency={currency}
          />

          <div>
            <label className="label-base">Internal Notes</label>
            <textarea
              rows={2}
              className="textarea-base"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Shipping instructions, PO reference, or special terms…"
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete selected sales order(s)?"
        description="Removed orders cannot be recovered. Linked invoices will remain intact."
        onConfirm={() => {
          if (deleteTarget) {
            deleteOrders(deleteTarget);
            if (activeOrderId && deleteTarget.includes(activeOrderId)) setActiveOrderId(null);
            setSelectedIds([]);
          }
        }}
      />
    </div>
  );
}
