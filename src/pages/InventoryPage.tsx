import React, { useEffect, useMemo, useState } from 'react';
import { Download, Edit3, Minus, Package, Plus, Trash2 } from 'lucide-react';
import type { Product, ProductCategory } from '../types';
import { useStore } from '../context/StoreContext';
import { cn, exportToCsv, formatCurrency, generateId } from '../lib/utils';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  SearchInput,
  StatusBadge,
} from '../components/ui/Primitives';
import { ConfirmDialog, Modal } from '../components/ui/Overlays';
import { DataTable, type Column } from '../components/ui/DataTable';

const CATEGORIES: ProductCategory[] = ['Hardware', 'Software', 'Accessories', 'Services', 'Networking'];

function getStockStatus(p: Product): 'In Stock' | 'Low Stock' | 'Out of Stock' {
  if (p.quantity <= 0) return 'Out of Stock';
  if (p.quantity <= p.reorderPoint) return 'Low Stock';
  return 'In Stock';
}

export function InventoryPage() {
  const { db, quickCreate, setQuickCreate, saveProduct, adjustStock, deleteProducts, notify } = useStore();
  const currency = db.settings.currency;

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ProductCategory>('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'in' | 'low' | 'out'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<string[] | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [adjustTarget, setAdjustTarget] = useState<Product | null>(null);
  const [adjustDelta, setAdjustDelta] = useState('10');
  const [adjustReason, setAdjustReason] = useState('Restock shipment');

  const [form, setForm] = useState({
    sku: '',
    name: '',
    description: '',
    category: 'Hardware' as ProductCategory,
    quantity: '0',
    reorderPoint: '10',
    unitCost: '0',
    unitPrice: '0',
    supplier: '',
    warehouse: 'US-West Hub',
  });
  const [formError, setFormError] = useState('');

  const openCreateModal = () => {
    setEditing(null);
    setForm({
      sku: generateId('NX').replace('_', '-').slice(0, 10).toUpperCase(),
      name: '',
      description: '',
      category: 'Hardware',
      quantity: '25',
      reorderPoint: '10',
      unitCost: '0',
      unitPrice: '0',
      supplier: '',
      warehouse: 'US-West Hub',
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (p: Product) => {
    setEditing(p);
    setForm({
      sku: p.sku,
      name: p.name,
      description: p.description,
      category: p.category,
      quantity: String(p.quantity),
      reorderPoint: String(p.reorderPoint),
      unitCost: String(p.unitCost),
      unitPrice: String(p.unitPrice),
      supplier: p.supplier,
      warehouse: p.warehouse,
    });
    setFormError('');
    setModalOpen(true);
  };

  useEffect(() => {
    if (quickCreate === 'product') {
      openCreateModal();
      setQuickCreate(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quickCreate]);

  const stats = useMemo(() => {
    const totalValue = db.products.reduce((s, p) => s + p.quantity * p.unitPrice, 0);
    const lowCount = db.products.filter((p) => p.quantity > 0 && p.quantity <= p.reorderPoint).length;
    const outCount = db.products.filter((p) => p.quantity <= 0).length;
    return { totalSkus: db.products.length, totalValue, lowCount, outCount };
  }, [db.products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.products.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (stockFilter === 'in' && p.quantity <= p.reorderPoint) return false;
      if (stockFilter === 'low' && (p.quantity <= 0 || p.quantity > p.reorderPoint)) return false;
      if (stockFilter === 'out' && p.quantity > 0) return false;
      if (q) {
        return (
          p.sku.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          p.warehouse.toLowerCase().includes(q) ||
          p.supplier.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [db.products, search, categoryFilter, stockFilter]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.sku.trim() || !form.name.trim()) {
      setFormError('SKU and product name are required.');
      return;
    }
    saveProduct({
      id: editing?.id,
      sku: form.sku.trim().toUpperCase(),
      name: form.name.trim(),
      description: form.description.trim(),
      category: form.category,
      quantity: Math.max(0, Number(form.quantity) || 0),
      reorderPoint: Math.max(0, Number(form.reorderPoint) || 0),
      unitCost: Math.max(0, Number(form.unitCost) || 0),
      unitPrice: Math.max(0, Number(form.unitPrice) || 0),
      supplier: form.supplier.trim() || 'Internal',
      warehouse: form.warehouse.trim() || 'US-West Hub',
    });
    setModalOpen(false);
  };

  const handleExport = () => {
    exportToCsv('nexora-inventory.csv', filtered as unknown as Record<string, unknown>[], [
      { key: 'sku', label: 'SKU' },
      { key: 'name', label: 'Name' },
      { key: 'category', label: 'Category' },
      { key: 'quantity', label: 'Quantity' },
      { key: 'reorderPoint', label: 'Reorder Point' },
      { key: 'unitCost', label: 'Unit Cost' },
      { key: 'unitPrice', label: 'Unit Price' },
      { key: 'warehouse', label: 'Warehouse' },
    ]);
    notify('Inventory exported', `${filtered.length} SKUs saved to CSV`, 'success');
  };

  const columns: Column<Product>[] = [
    {
      id: 'sku',
      header: 'SKU',
      sortable: true,
      accessor: (p) => p.sku,
      cell: (p) => <span className="font-mono text-[12px] font-medium text-ink-secondary">{p.sku}</span>,
    },
    {
      id: 'name',
      header: 'Product',
      sortable: true,
      accessor: (p) => p.name,
      cell: (p) => (
        <div className="min-w-0">
          <div className="font-medium text-ink truncate max-w-[190px]">{p.name}</div>
          <div className="text-[11px] text-ink-muted truncate max-w-[190px]">{p.warehouse} · {p.supplier}</div>
        </div>
      ),
    },
    {
      id: 'category',
      header: 'Category',
      sortable: true,
      accessor: (p) => p.category,
      cell: (p) => <Badge tone="slate">{p.category}</Badge>,
    },
    {
      id: 'stock',
      header: 'Stock Level',
      sortable: true,
      accessor: (p) => p.quantity,
      cell: (p) => {
        const ratio = Math.min(100, Math.round((p.quantity / Math.max(p.reorderPoint * 3, 1)) * 100));
        const status = getStockStatus(p);
        return (
          <div className="w-24 space-y-1">
            <div className="flex justify-between text-[12px] tabular-nums">
              <span className="font-semibold text-ink">{p.quantity}</span>
              <span className="text-ink-muted">min {p.reorderPoint}</span>
            </div>
            <div className="h-1.5 rounded-full bg-subtle overflow-hidden">
              <div
                className={cn(
                  'h-full rounded-full transition-all',
                  status === 'Out of Stock'
                    ? 'bg-rose-500'
                    : status === 'Low Stock'
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
                )}
                style={{ width: `${p.quantity === 0 ? 0 : Math.max(6, ratio)}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      id: 'status',
      header: 'Status',
      cell: (p) => <StatusBadge status={getStockStatus(p)} />,
    },
    {
      id: 'price',
      header: 'Unit Price',
      sortable: true,
      align: 'right',
      accessor: (p) => p.unitPrice,
      cell: (p) => <span className="tabular-nums font-medium text-ink">{formatCurrency(p.unitPrice, currency)}</span>,
    },
    {
      id: 'margin',
      header: 'Margin',
      sortable: true,
      align: 'right',
      accessor: (p) => (p.unitPrice > 0 ? ((p.unitPrice - p.unitCost) / p.unitPrice) * 100 : 0),
      cell: (p) => {
        const margin = p.unitPrice > 0 ? Math.round(((p.unitPrice - p.unitCost) / p.unitPrice) * 100) : 0;
        return <span className="tabular-nums text-emerald-600 dark:text-emerald-400 font-medium">{margin}%</span>;
      },
    },
    {
      id: 'actions',
      header: '',
      align: 'right',
      cell: (p) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button
            size="xs"
            variant="secondary"
            onClick={() => {
              setAdjustTarget(p);
              setAdjustDelta('10');
              setAdjustReason('Restock shipment');
            }}
          >
            Adjust
          </Button>
          <Button size="xs" variant="ghost" onClick={() => openEditModal(p)} aria-label="Edit product">
            <Edit3 className="w-3.5 h-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  const hasFilters = search || categoryFilter !== 'all' || stockFilter !== 'all';

  return (
    <div className="space-y-4 animate-fade-in">
      <PageHeader
        title="Inventory"
        description="Real-time SKU catalog, warehouse stock thresholds, unit margins, and restock adjustments."
        actions={
          <>
            <Button variant="secondary" leftIcon={<Download className="w-3.5 h-3.5" />} onClick={handleExport}>
              Export
            </Button>
            <Button variant="primary" leftIcon={<Plus className="w-3.5 h-3.5" />} onClick={openCreateModal}>
              Add SKU
            </Button>
          </>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Card padding="sm">
          <div className="text-[12px] text-ink-muted font-medium">Total SKUs</div>
          <div className="text-[22px] font-semibold text-ink tabular-nums mt-1">{stats.totalSkus}</div>
        </Card>
        <Card padding="sm">
          <div className="text-[12px] text-ink-muted font-medium">Inventory Value</div>
          <div className="text-[22px] font-semibold text-ink tabular-nums mt-1">
            {formatCurrency(stats.totalValue, currency, true)}
          </div>
        </Card>
        <Card padding="sm">
          <div className="text-[12px] text-ink-muted font-medium">Low Stock SKUs</div>
          <div className="text-[22px] font-semibold text-amber-600 dark:text-amber-400 tabular-nums mt-1">
            {stats.lowCount}
          </div>
        </Card>
        <Card padding="sm">
          <div className="text-[12px] text-ink-muted font-medium">Out of Stock</div>
          <div className="text-[22px] font-semibold text-rose-600 dark:text-rose-400 tabular-nums mt-1">
            {stats.outCount}
          </div>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2 flex-wrap">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search SKU, product, warehouse…"
          className="w-full sm:w-72"
        />
        <select
          className="select-base h-8 text-[12.5px]"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'all' | ProductCategory)}
        >
          <option value="all">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          className="select-base h-8 text-[12.5px]"
          value={stockFilter}
          onChange={(e) => setStockFilter(e.target.value as 'all' | 'in' | 'low' | 'out')}
        >
          <option value="all">All Stock Levels</option>
          <option value="in">In Stock</option>
          <option value="low">Low Stock</option>
          <option value="out">Out of Stock</option>
        </select>
        {hasFilters && (
          <Button
            size="xs"
            variant="ghost"
            onClick={() => {
              setSearch('');
              setCategoryFilter('all');
              setStockFilter('all');
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        selectable
        selectedIds={selectedIds}
        onSelectedChange={setSelectedIds}
        onRowClick={openEditModal}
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
            icon={<Package className="w-5 h-5" />}
            title={db.products.length === 0 ? 'Inventory catalog is empty' : 'No matching SKUs found'}
            description={
              db.products.length === 0
                ? 'Add your first hardware, software, or service SKU to track stock levels and pricing.'
                : 'Clear your category or stock filter to see all products.'
            }
            action={
              <Button variant="primary" leftIcon={<Plus className="w-3.5 h-3.5" />} onClick={openCreateModal}>
                Add SKU
              </Button>
            }
          />
        }
      />

      {/* Stock Adjustment Modal */}
      <Modal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title={`Adjust Stock — ${adjustTarget?.sku ?? ''}`}
        description={adjustTarget?.name}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdjustTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                if (!adjustTarget) return;
                const d = Number(adjustDelta) || 0;
                if (d !== 0) adjustStock(adjustTarget.id, d, adjustReason);
                setAdjustTarget(null);
              }}
            >
              Apply Adjustment
            </Button>
          </>
        }
      >
        {adjustTarget && (
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 rounded-lg bg-subtle/60 border border-line text-[13px]">
              <span className="text-ink-muted">Current on hand</span>
              <span className="font-semibold text-ink tabular-nums">{adjustTarget.quantity} units</span>
            </div>
            <div>
              <label className="label-base">Adjustment Delta (+ to add, − to remove)</label>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => setAdjustDelta(String((Number(adjustDelta) || 0) - 5))}
                >
                  <Minus className="w-3.5 h-3.5" /> 5
                </Button>
                <input
                  type="number"
                  className="input-base text-center tabular-nums font-medium"
                  value={adjustDelta}
                  onChange={(e) => setAdjustDelta(e.target.value)}
                />
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => setAdjustDelta(String((Number(adjustDelta) || 0) + 5))}
                >
                  <Plus className="w-3.5 h-3.5" /> 5
                </Button>
              </div>
              <p className="text-[12px] text-ink-muted mt-1.5 tabular-nums">
                New total:{' '}
                <span className="font-semibold text-ink">
                  {Math.max(0, adjustTarget.quantity + (Number(adjustDelta) || 0))} units
                </span>
              </p>
            </div>
            <div>
              <label className="label-base">Reason</label>
              <input
                className="input-base"
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
              />
            </div>
          </div>
        )}
      </Modal>

      {/* Product Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.sku}` : 'Add Product / SKU'}
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="product-form">
              {editing ? 'Save Product' : 'Create Product'}
            </Button>
          </>
        }
      >
        <form id="product-form" onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-[12.5px] text-rose-700 dark:text-rose-300">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="label-base">SKU *</label>
              <input
                className="input-base font-mono uppercase"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
              />
            </div>
            <div>
              <label className="label-base">Category</label>
              <select
                className="input-base"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as ProductCategory })}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="label-base">Product Name *</label>
              <input
                className="input-base"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Edge Gateway 500"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label-base">Description</label>
              <textarea
                rows={2}
                className="textarea-base"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div>
              <label className="label-base">Quantity On Hand</label>
              <input
                type="number"
                min={0}
                className="input-base tabular-nums"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
              />
            </div>
            <div>
              <label className="label-base">Reorder Point</label>
              <input
                type="number"
                min={0}
                className="input-base tabular-nums"
                value={form.reorderPoint}
                onChange={(e) => setForm({ ...form, reorderPoint: e.target.value })}
              />
            </div>
            <div>
              <label className="label-base">Unit Cost ({currency})</label>
              <input
                type="number"
                min={0}
                step="0.01"
                className="input-base tabular-nums"
                value={form.unitCost}
                onChange={(e) => setForm({ ...form, unitCost: e.target.value })}
              />
            </div>
            <div>
              <label className="label-base">Unit Price ({currency})</label>
              <input
                type="number"
                min={0}
                step="0.01"
                className="input-base tabular-nums"
                value={form.unitPrice}
                onChange={(e) => setForm({ ...form, unitPrice: e.target.value })}
              />
            </div>
            <div>
              <label className="label-base">Supplier</label>
              <input
                className="input-base"
                value={form.supplier}
                onChange={(e) => setForm({ ...form, supplier: e.target.value })}
              />
            </div>
            <div>
              <label className="label-base">Warehouse</label>
              <input
                className="input-base"
                value={form.warehouse}
                onChange={(e) => setForm({ ...form, warehouse: e.target.value })}
              />
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete selected SKU(s)?"
        description="This permanently removes the selected product record(s) from Inventory."
        onConfirm={() => {
          if (deleteTarget) {
            deleteProducts(deleteTarget);
            setSelectedIds([]);
          }
        }}
      />
    </div>
  );
}
