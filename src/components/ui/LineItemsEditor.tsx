import { Plus, Trash2 } from 'lucide-react';
import type { LineItem, Product, WorkspaceSettings } from '../../types';
import { computeLineItemsTotals, formatCurrency, generateId } from '../../lib/utils';
import { Button } from './Primitives';

export function LineItemsEditor({
  items,
  onChange,
  products,
  taxRate,
  onTaxRateChange,
  currency,
}: {
  items: LineItem[];
  onChange: (next: LineItem[]) => void;
  products: Product[];
  taxRate: number;
  onTaxRateChange: (rate: number) => void;
  currency: WorkspaceSettings['currency'];
}) {
  const totals = computeLineItemsTotals(items, taxRate);

  const addItem = () => {
    const first = products[0];
    onChange([
      ...items,
      {
        id: generateId('li'),
        productId: first?.id,
        sku: first?.sku,
        description: first?.name ?? '',
        quantity: 1,
        unitPrice: first?.unitPrice ?? 0,
        discountPercent: 0,
      },
    ]);
  };

  const updateItem = (id: string, patch: Partial<LineItem>) => {
    onChange(items.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const pickProduct = (id: string, productId: string) => {
    const prod = products.find((p) => p.id === productId);
    if (!prod) {
      updateItem(id, { productId: undefined, sku: undefined });
      return;
    }
    updateItem(id, {
      productId: prod.id,
      sku: prod.sku,
      description: prod.name,
      unitPrice: prod.unitPrice,
    });
  };

  const removeItem = (id: string) => {
    onChange(items.filter((it) => it.id !== id));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-semibold uppercase tracking-[0.04em] text-ink-muted">
          Line Items
        </span>
        <Button size="xs" variant="secondary" leftIcon={<Plus className="w-3.5 h-3.5" />} onClick={addItem}>
          Add item
        </Button>
      </div>

      <div className="border border-line rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-subtle/60 border-b border-line text-[11px] font-semibold uppercase tracking-[0.04em] text-ink-muted">
                <th className="px-2.5 py-2 min-w-[200px]">Product / Description</th>
                <th className="px-2 py-2 w-[72px]">Qty</th>
                <th className="px-2 py-2 w-[104px]">Unit Price</th>
                <th className="px-2 py-2 w-[72px]">Disc %</th>
                <th className="px-2.5 py-2 w-[104px] text-right">Amount</th>
                <th className="w-9 px-2 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-[12.5px] text-ink-muted">
                    No line items yet. Click “Add item” to populate pricing.
                  </td>
                </tr>
              ) : (
                items.map((item) => {
                  const gross = (item.quantity || 0) * (item.unitPrice || 0);
                  const lineTotal = gross * (1 - (item.discountPercent || 0) / 100);
                  return (
                    <tr key={item.id} className="align-top">
                      <td className="px-2.5 py-2 space-y-1.5">
                        {products.length > 0 && (
                          <select
                            className="w-full h-8 px-2 text-[12px] rounded-md bg-subtle/60 border border-line text-ink focus:outline-none focus:border-brand"
                            value={item.productId ?? ''}
                            onChange={(e) => pickProduct(item.id, e.target.value)}
                          >
                            <option value="">Custom line item…</option>
                            {products.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.sku} — {p.name} ({formatCurrency(p.unitPrice, currency)})
                              </option>
                            ))}
                          </select>
                        )}
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) => updateItem(item.id, { description: e.target.value })}
                          placeholder="Item description"
                          className="w-full h-8 px-2 text-[12.5px] rounded-md bg-surface border border-line text-ink focus:outline-none focus:border-brand"
                        />
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="number"
                          min={1}
                          value={item.quantity}
                          onChange={(e) => updateItem(item.id, { quantity: Math.max(1, Number(e.target.value)) })}
                          className="w-full h-8 px-2 text-[12.5px] rounded-md bg-surface border border-line text-ink tabular-nums focus:outline-none focus:border-brand"
                        />
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={item.unitPrice}
                          onChange={(e) => updateItem(item.id, { unitPrice: Math.max(0, Number(e.target.value)) })}
                          className="w-full h-8 px-2 text-[12.5px] rounded-md bg-surface border border-line text-ink tabular-nums focus:outline-none focus:border-brand"
                        />
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={item.discountPercent}
                          onChange={(e) =>
                            updateItem(item.id, {
                              discountPercent: Math.min(100, Math.max(0, Number(e.target.value))),
                            })
                          }
                          className="w-full h-8 px-2 text-[12.5px] rounded-md bg-surface border border-line text-ink tabular-nums focus:outline-none focus:border-brand"
                        />
                      </td>
                      <td className="px-2.5 py-2 pt-3.5 text-right text-[13px] font-medium text-ink tabular-nums">
                        {formatCurrency(lineTotal, currency)}
                      </td>
                      <td className="px-2 py-2 pt-2.5">
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          aria-label="Remove line item"
                          className="p-1.5 text-ink-muted hover:text-rose-500 rounded-md hover:bg-hover transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Totals Summary */}
      <div className="flex justify-end">
        <div className="w-full max-w-xs space-y-1.5 text-[13px] bg-subtle/45 border border-line rounded-lg p-3">
          <div className="flex justify-between text-ink-secondary">
            <span>Subtotal</span>
            <span className="tabular-nums">{formatCurrency(totals.subtotal, currency)}</span>
          </div>
          {totals.discountTotal > 0 && (
            <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
              <span>Discount</span>
              <span className="tabular-nums">−{formatCurrency(totals.discountTotal, currency)}</span>
            </div>
          )}
          <div className="flex items-center justify-between text-ink-secondary gap-2">
            <span className="inline-flex items-center gap-1.5">
              Tax (%)
              <input
                type="number"
                min={0}
                max={40}
                step="0.1"
                value={taxRate}
                onChange={(e) => onTaxRateChange(Math.max(0, Number(e.target.value)))}
                className="w-14 h-6 px-1.5 text-[12px] rounded bg-surface border border-line text-ink tabular-nums focus:outline-none focus:border-brand"
              />
            </span>
            <span className="tabular-nums">{formatCurrency(totals.taxAmount, currency)}</span>
          </div>
          <div className="flex justify-between pt-2 border-t border-line font-semibold text-ink text-[14px]">
            <span>Total</span>
            <span className="tabular-nums">{formatCurrency(totals.total, currency)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
