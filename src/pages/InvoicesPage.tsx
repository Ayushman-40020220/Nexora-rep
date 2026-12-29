import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Edit3,
  Plus,
  Printer,
  ReceiptText,
  Send,
  Trash2,
} from 'lucide-react';
import type { Invoice, InvoiceStatus, LineItem } from '../types';
import { useStore } from '../context/StoreContext';
import {
  computeLineItemsTotals,
  daysUntil,
  exportToCsv,
  formatCurrency,
  formatDate,
  generateId,
  toInputDate,
} from '../lib/utils';
import {
  Button,
  Card,
  EmptyState,
  PageHeader,
  SearchInput,
  StatusBadge,
  Tabs,
} from '../components/ui/Primitives';
import { ConfirmDialog, Drawer, Modal } from '../components/ui/Overlays';
import { DataTable, type Column } from '../components/ui/DataTable';
import { LineItemsEditor } from '../components/ui/LineItemsEditor';

export function InvoicesPage() {
  const {
    db,
    quickCreate,
    setQuickCreate,
    saveInvoice,
    markInvoicePaid,
    sendInvoice,
    deleteInvoices,
    notify,
  } = useStore();

  const currency = db.settings.currency;
  const [statusTab, setStatusTab] = useState<'all' | InvoiceStatus>('all');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeInvoiceId, setActiveInvoiceId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string[] | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Invoice | null>(null);
  const [form, setForm] = useState({
    customerName: '',
    customerEmail: '',
    billingAddress: '',
    status: 'draft' as InvoiceStatus,
    issueDate: toInputDate(0),
    dueDate: toInputDate(db.settings.paymentTermsDays || 30),
    taxRate: db.settings.defaultTaxRate,
    notes: '',
    items: [] as LineItem[],
  });
  const [formError, setFormError] = useState('');

  const activeInvoice = useMemo(
    () => db.invoices.find((i) => i.id === activeInvoiceId) ?? null,
    [db.invoices, activeInvoiceId]
  );

  const openCreateModal = () => {
    setEditing(null);
    setForm({
      customerName: '',
      customerEmail: '',
      billingAddress: '',
      status: 'draft',
      issueDate: toInputDate(0),
      dueDate: toInputDate(db.settings.paymentTermsDays || 30),
      taxRate: db.settings.defaultTaxRate,
      notes: 'Net 30 terms. Wire and ACH instructions available upon request.',
      items: [
        {
          id: generateId('ili'),
          description: '',
          quantity: 1,
          unitPrice: 0,
          discountPercent: 0,
        },
      ],
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (inv: Invoice) => {
    setEditing(inv);
    setForm({
      customerName: inv.customerName,
      customerEmail: inv.customerEmail,
      billingAddress: inv.billingAddress,
      status: inv.status,
      issueDate: inv.issueDate,
      dueDate: inv.dueDate,
      taxRate: inv.taxRate,
      notes: inv.notes ?? '',
      items: inv.items,
    });
    setFormError('');
    setModalOpen(true);
  };

  useEffect(() => {
    if (quickCreate === 'invoice') {
      openCreateModal();
      setQuickCreate(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quickCreate]);

  const stats = useMemo(() => {
    let billed = 0;
    let collected = 0;
    let outstanding = 0;
    let overdue = 0;
    db.invoices.forEach((inv) => {
      const tot = computeLineItemsTotals(inv.items, inv.taxRate).total;
      billed += tot;
      if (inv.status === 'paid') collected += tot;
      if (inv.status === 'sent' || inv.status === 'overdue') outstanding += tot;
      if (inv.status === 'overdue') overdue += tot;
    });
    return { billed, collected, outstanding, overdue };
  }, [db.invoices]);

  const counts = useMemo(
    () => ({
      all: db.invoices.length,
      draft: db.invoices.filter((i) => i.status === 'draft').length,
      sent: db.invoices.filter((i) => i.status === 'sent').length,
      paid: db.invoices.filter((i) => i.status === 'paid').length,
      overdue: db.invoices.filter((i) => i.status === 'overdue').length,
    }),
    [db.invoices]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.invoices.filter((inv) => {
      if (statusTab !== 'all' && inv.status !== statusTab) return false;
      if (q) {
        return (
          inv.invoiceNumber.toLowerCase().includes(q) ||
          inv.customerName.toLowerCase().includes(q) ||
          inv.customerEmail.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [db.invoices, statusTab, search]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customerName.trim()) {
      setFormError('Customer name is required.');
      return;
    }
    if (form.items.length === 0) {
      setFormError('Add at least one line item.');
      return;
    }
    saveInvoice({
      id: editing?.id,
      invoiceNumber: editing?.invoiceNumber,
      customerName: form.customerName.trim(),
      customerEmail: form.customerEmail.trim() || 'billing@customer.com',
      billingAddress: form.billingAddress.trim() || 'Address on file',
      orderId: editing?.orderId,
      status: form.status,
      issueDate: form.issueDate,
      dueDate: form.dueDate,
      paidAt: form.status === 'paid' ? editing?.paidAt ?? toInputDate(0) : editing?.paidAt,
      taxRate: form.taxRate,
      notes: form.notes.trim() || undefined,
      items: form.items,
    });
    setModalOpen(false);
  };

  const handleExport = () => {
    exportToCsv('nexora-invoices.csv', filtered as unknown as Record<string, unknown>[], [
      { key: 'invoiceNumber', label: 'Invoice #' },
      { key: 'customerName', label: 'Customer' },
      { key: 'status', label: 'Status' },
      {
        key: 'total',
        label: 'Amount',
        format: (r) =>
          computeLineItemsTotals((r as unknown as Invoice).items, (r as unknown as Invoice).taxRate).total.toFixed(2),
      },
      { key: 'issueDate', label: 'Issued' },
      { key: 'dueDate', label: 'Due' },
    ]);
    notify('Invoices exported', `${filtered.length} invoices saved to CSV`, 'success');
  };

  const columns: Column<Invoice>[] = [
    {
      id: 'invoiceNumber',
      header: 'Invoice #',
      sortable: true,
      accessor: (i) => i.invoiceNumber,
      cell: (i) => <span className="font-mono font-medium text-ink">{i.invoiceNumber}</span>,
    },
    {
      id: 'customer',
      header: 'Customer',
      sortable: true,
      accessor: (i) => i.customerName,
      cell: (i) => (
        <div>
          <div className="font-medium text-ink">{i.customerName}</div>
          <div className="text-[11.5px] text-ink-muted">{i.customerEmail}</div>
        </div>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      sortable: true,
      accessor: (i) => i.status,
      cell: (i) => <StatusBadge status={i.status} />,
    },
    {
      id: 'amount',
      header: 'Amount',
      sortable: true,
      align: 'right',
      accessor: (i) => computeLineItemsTotals(i.items, i.taxRate).total,
      cell: (i) => (
        <span className="font-semibold text-ink tabular-nums">
          {formatCurrency(computeLineItemsTotals(i.items, i.taxRate).total, currency)}
        </span>
      ),
    },
    {
      id: 'issueDate',
      header: 'Issued',
      sortable: true,
      accessor: (i) => i.issueDate,
      cell: (i) => <span className="text-ink-secondary tabular-nums">{formatDate(i.issueDate)}</span>,
    },
    {
      id: 'dueDate',
      header: 'Due Date',
      sortable: true,
      accessor: (i) => i.dueDate,
      cell: (i) => {
        const diff = daysUntil(i.dueDate);
        return (
          <div className="tabular-nums">
            <div className="text-ink-secondary">{formatDate(i.dueDate)}</div>
            {i.status === 'overdue' && (
              <div className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                {Math.abs(diff)}d past due
              </div>
            )}
          </div>
        );
      },
    },
  ];

  const activeTotals = activeInvoice
    ? computeLineItemsTotals(activeInvoice.items, activeInvoice.taxRate)
    : null;

  return (
    <div className="space-y-4 animate-fade-in">
      <PageHeader
        title="Invoices & Billing"
        description="Track receivables, send payment reminders, mark settlements, and print client-ready PDF invoices."
        actions={
          <>
            <Button variant="secondary" leftIcon={<Download className="w-3.5 h-3.5" />} onClick={handleExport}>
              Export
            </Button>
            <Button variant="primary" leftIcon={<Plus className="w-3.5 h-3.5" />} onClick={openCreateModal}>
              New Invoice
            </Button>
          </>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Card padding="sm">
          <div className="text-[12px] text-ink-muted font-medium">Total Billed</div>
          <div className="text-[22px] font-semibold text-ink tabular-nums mt-1">
            {formatCurrency(stats.billed, currency, true)}
          </div>
        </Card>
        <Card padding="sm">
          <div className="text-[12px] text-ink-muted font-medium">Collected</div>
          <div className="text-[22px] font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">
            {formatCurrency(stats.collected, currency, true)}
          </div>
        </Card>
        <Card padding="sm">
          <div className="text-[12px] text-ink-muted font-medium">Outstanding</div>
          <div className="text-[22px] font-semibold text-sky-600 dark:text-sky-400 tabular-nums mt-1">
            {formatCurrency(stats.outstanding, currency, true)}
          </div>
        </Card>
        <Card padding="sm">
          <div className="text-[12px] text-ink-muted font-medium">Overdue</div>
          <div className="text-[22px] font-semibold text-rose-600 dark:text-rose-400 tabular-nums mt-1">
            {formatCurrency(stats.overdue, currency, true)}
          </div>
        </Card>
      </div>

      <Tabs
        active={statusTab}
        onChange={(v) => {
          setStatusTab(v);
          setSelectedIds([]);
        }}
        tabs={[
          { value: 'all', label: 'All Invoices', count: counts.all },
          { value: 'draft', label: 'Draft', count: counts.draft },
          { value: 'sent', label: 'Sent', count: counts.sent },
          { value: 'paid', label: 'Paid', count: counts.paid },
          { value: 'overdue', label: 'Overdue', count: counts.overdue },
        ]}
      />

      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder="Search invoice #, customer, or email…"
        className="w-full sm:w-72"
      />

      <DataTable
        data={filtered}
        columns={columns}
        selectable
        selectedIds={selectedIds}
        onSelectedChange={setSelectedIds}
        onRowClick={(inv) => setActiveInvoiceId(inv.id)}
        initialSort={{ id: 'invoiceNumber', dir: 'desc' }}
        bulkActions={(ids, clear) => (
          <>
            <Button
              size="xs"
              variant="secondary"
              leftIcon={<CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />}
              onClick={() => {
                markInvoicePaid(ids);
                clear();
              }}
            >
              Mark Paid
            </Button>
            <Button
              size="xs"
              variant="danger"
              leftIcon={<Trash2 className="w-3.5 h-3.5" />}
              onClick={() => setDeleteTarget(ids)}
            >
              Delete ({ids.length})
            </Button>
          </>
        )}
        emptyState={
          <EmptyState
            icon={<ReceiptText className="w-5 h-5" />}
            title={db.invoices.length === 0 ? 'No invoices created yet' : 'No invoices match this filter'}
            description={
              db.invoices.length === 0
                ? 'Issue your first customer invoice or generate one directly from a sales order.'
                : 'Change status tabs or clear your search query to see other invoices.'
            }
            action={
              <Button variant="primary" leftIcon={<Plus className="w-3.5 h-3.5" />} onClick={openCreateModal}>
                New Invoice
              </Button>
            }
          />
        }
      />

      {/* Print-Ready Stripe-Style Invoice Drawer */}
      <Drawer
        open={Boolean(activeInvoice)}
        onClose={() => setActiveInvoiceId(null)}
        title={activeInvoice?.invoiceNumber ?? ''}
        subtitle={activeInvoice && <StatusBadge status={activeInvoice.status} />}
        width="lg"
        headerActions={
          activeInvoice && (
            <>
              <Button
                size="xs"
                variant="ghost"
                onClick={() => window.print()}
                title="Print / Save PDF"
                aria-label="Print or save invoice as PDF"
              >
                <Printer className="w-3.5 h-3.5" />
              </Button>
              <Button
                size="xs"
                variant="ghost"
                aria-label="Edit invoice"
                onClick={() => openEditModal(activeInvoice)}
              >
                <Edit3 className="w-3.5 h-3.5" />
              </Button>
              <Button
                size="xs"
                variant="ghost"
                aria-label="Delete invoice"
                onClick={() => setDeleteTarget([activeInvoice.id])}
                className="text-rose-500"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </>
          )
        }
        footer={
          activeInvoice && (
            <div className="flex items-center justify-between w-full gap-2 flex-wrap">
              {activeInvoice.status === 'paid' ? (
                <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  Paid{activeInvoice.paidAt ? ` on ${formatDate(activeInvoice.paidAt)}` : ''}
                </span>
              ) : (
                <Button
                  variant="secondary"
                  leftIcon={<Send className="w-3.5 h-3.5" />}
                  onClick={() => sendInvoice(activeInvoice.id)}
                >
                  {activeInvoice.status === 'draft' ? 'Send Invoice' : 'Send Reminder'}
                </Button>
              )}
              <div className="flex items-center gap-2">
                <Button variant="secondary" leftIcon={<Printer className="w-3.5 h-3.5" />} onClick={() => window.print()}>
                  Print / PDF
                </Button>
                {activeInvoice.status !== 'paid' && (
                  <Button
                    variant="primary"
                    leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                    onClick={() => markInvoicePaid([activeInvoice.id])}
                  >
                    Mark as Paid
                  </Button>
                )}
              </div>
            </div>
          )
        }
      >
        {activeInvoice && activeTotals && (
          <div
            id="printable-invoice"
            className="bg-surface border border-line rounded-xl p-6 space-y-6"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-line pb-5">
              <div>
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center">
                    <span className="text-white font-bold text-[13px]">N</span>
                  </div>
                  <span className="text-[16px] font-semibold text-ink tracking-[-0.02em]">
                    {db.settings.workspaceName}
                  </span>
                </div>
                <p className="text-[12px] text-ink-muted mt-2 max-w-[240px] leading-relaxed">
                  {db.settings.companyAddress}
                </p>
                <p className="text-[12px] text-ink-muted">{db.settings.companyEmail}</p>
              </div>

              <div className="text-right">
                <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
                  Invoice
                </div>
                <div className="text-[18px] font-semibold font-mono text-ink mt-0.5">
                  {activeInvoice.invoiceNumber}
                </div>
                <div className="mt-2">
                  <StatusBadge status={activeInvoice.status} />
                </div>
              </div>
            </div>

            {/* Bill To + Dates */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.05em] text-ink-muted mb-1">
                  Bill To
                </div>
                <div className="font-semibold text-ink">{activeInvoice.customerName}</div>
                <div className="text-ink-secondary text-[12.5px]">{activeInvoice.customerEmail}</div>
                <div className="text-ink-muted text-[12px] mt-1">{activeInvoice.billingAddress}</div>
              </div>
              <div className="sm:text-right space-y-1">
                <div>
                  <span className="text-ink-muted text-[12px]">Issue Date: </span>
                  <span className="font-medium text-ink tabular-nums">{formatDate(activeInvoice.issueDate)}</span>
                </div>
                <div>
                  <span className="text-ink-muted text-[12px]">Due Date: </span>
                  <span className="font-medium text-ink tabular-nums">{formatDate(activeInvoice.dueDate)}</span>
                </div>
                {activeInvoice.paidAt && (
                  <div>
                    <span className="text-ink-muted text-[12px]">Paid On: </span>
                    <span className="font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {formatDate(activeInvoice.paidAt)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Line Items */}
            <div className="border border-line rounded-lg overflow-hidden">
              <table className="w-full text-[13px]">
                <thead className="bg-subtle/60 border-b border-line text-[11px] uppercase tracking-wide text-ink-muted">
                  <tr>
                    <th className="px-3.5 py-2.5 text-left">Description</th>
                    <th className="px-3 py-2.5 text-right">Qty</th>
                    <th className="px-3 py-2.5 text-right">Rate</th>
                    <th className="px-3.5 py-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {activeInvoice.items.map((it) => {
                    const amt = it.quantity * it.unitPrice * (1 - it.discountPercent / 100);
                    return (
                      <tr key={it.id}>
                        <td className="px-3.5 py-2.5">
                          <div className="font-medium text-ink">{it.description}</div>
                          {it.discountPercent > 0 && (
                            <div className="text-[11px] text-emerald-600 dark:text-emerald-400">
                              {it.discountPercent}% discount applied
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-ink-secondary">{it.quantity}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-ink-secondary">
                          {formatCurrency(it.unitPrice, currency)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right tabular-nums font-medium text-ink">
                          {formatCurrency(amt, currency)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Totals */}
            <div className="flex justify-end">
              <div className="w-full max-w-[260px] space-y-1.5 text-[13px]">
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
                  <span>Tax ({activeInvoice.taxRate}%)</span>
                  <span className="tabular-nums">{formatCurrency(activeTotals.taxAmount, currency)}</span>
                </div>
                <div className="flex justify-between pt-2.5 border-t border-line text-[16px] font-semibold text-ink">
                  <span>Amount Due</span>
                  <span className="tabular-nums">
                    {formatCurrency(activeInvoice.status === 'paid' ? 0 : activeTotals.total, currency)}
                  </span>
                </div>
              </div>
            </div>

            {activeInvoice.notes && (
              <div className="pt-4 border-t border-line text-[12px] text-ink-muted leading-relaxed">
                <span className="font-semibold text-ink-secondary">Notes: </span>
                {activeInvoice.notes}
              </div>
            )}
          </div>
        )}
      </Drawer>

      {/* Create / Edit Invoice Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.invoiceNumber}` : 'Create Invoice'}
        size="xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="invoice-form">
              {editing ? 'Save Invoice' : 'Create Invoice'}
            </Button>
          </>
        }
      >
        <form id="invoice-form" onSubmit={handleSubmit} className="space-y-4">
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
              />
            </div>
            <div>
              <label className="label-base">Customer Email</label>
              <input
                type="email"
                className="input-base"
                value={form.customerEmail}
                onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
              />
            </div>
            <div>
              <label className="label-base">Status</label>
              <select
                className="input-base"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as InvoiceStatus })}
              >
                <option value="draft">Draft</option>
                <option value="sent">Sent</option>
                <option value="paid">Paid</option>
                <option value="overdue">Overdue</option>
              </select>
            </div>
            <div>
              <label className="label-base">Issue Date</label>
              <input
                type="date"
                className="input-base tabular-nums"
                value={form.issueDate}
                onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
              />
            </div>
            <div>
              <label className="label-base">Due Date</label>
              <input
                type="date"
                className="input-base tabular-nums"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              />
            </div>
            <div>
              <label className="label-base">Billing Address</label>
              <input
                className="input-base"
                value={form.billingAddress}
                onChange={(e) => setForm({ ...form, billingAddress: e.target.value })}
                placeholder="Street, City, Postal Code"
              />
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
            <label className="label-base">Payment Notes & Terms</label>
            <textarea
              rows={2}
              className="textarea-base"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete selected invoice(s)?"
        description="Deleted invoices are removed from billing reports and aging buckets permanently."
        onConfirm={() => {
          if (deleteTarget) {
            deleteInvoices(deleteTarget);
            if (activeInvoiceId && deleteTarget.includes(activeInvoiceId)) setActiveInvoiceId(null);
            setSelectedIds([]);
          }
        }}
      />
    </div>
  );
}
