import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useStore } from '../../context/StoreContext';
import { Button } from './Primitives';

export interface Column<T> {
  id: string;
  header: string;
  accessor?: (row: T) => string | number;
  cell: (row: T) => React.ReactNode;
  sortable?: boolean;
  align?: 'left' | 'right' | 'center';
  className?: string;
  headerClassName?: string;
}

export function DataTable<T extends { id: string }>({
  data,
  columns,
  pageSize = 8,
  selectable = false,
  selectedIds,
  onSelectedChange,
  bulkActions,
  onRowClick,
  emptyState,
  initialSort,
}: {
  data: T[];
  columns: Column<T>[];
  pageSize?: number;
  selectable?: boolean;
  selectedIds?: string[];
  onSelectedChange?: (ids: string[]) => void;
  bulkActions?: (selectedIds: string[], clearSelection: () => void) => React.ReactNode;
  onRowClick?: (row: T) => void;
  emptyState: React.ReactNode;
  initialSort?: { id: string; dir: 'asc' | 'desc' };
}) {
  const { db } = useStore();
  const compact = db.settings.tableDensity === 'compact';

  const [sort, setSort] = useState<{ id: string; dir: 'asc' | 'desc' } | null>(initialSort ?? null);
  const [page, setPage] = useState(1);

  const sortedData = useMemo(() => {
    if (!sort) return data;
    const col = columns.find((c) => c.id === sort.id);
    if (!col || !col.accessor) return data;
    const copy = [...data];
    copy.sort((a, b) => {
      const av = col.accessor!(a);
      const bv = col.accessor!(b);
      if (typeof av === 'number' && typeof bv === 'number') {
        return sort.dir === 'asc' ? av - bv : bv - av;
      }
      return sort.dir === 'asc'
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });
    return copy;
  }, [data, columns, sort]);

  const totalPages = Math.max(1, Math.ceil(sortedData.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedData = sortedData.slice((safePage - 1) * pageSize, safePage * pageSize);

  const selectedSet = useMemo(() => new Set(selectedIds ?? []), [selectedIds]);
  const allPageSelected =
    pagedData.length > 0 && pagedData.every((row) => selectedSet.has(row.id));

  const toggleSort = (colId: string) => {
    setSort((prev) => {
      if (!prev || prev.id !== colId) return { id: colId, dir: 'asc' };
      if (prev.dir === 'asc') return { id: colId, dir: 'desc' };
      return null;
    });
  };

  const toggleAll = () => {
    if (!onSelectedChange) return;
    if (allPageSelected) {
      const pageIds = new Set(pagedData.map((r) => r.id));
      onSelectedChange((selectedIds ?? []).filter((id) => !pageIds.has(id)));
    } else {
      const merged = new Set([...(selectedIds ?? []), ...pagedData.map((r) => r.id)]);
      onSelectedChange(Array.from(merged));
    }
  };

  const toggleOne = (id: string) => {
    if (!onSelectedChange) return;
    const next = new Set(selectedIds ?? []);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelectedChange(Array.from(next));
  };

  if (data.length === 0) {
    return <>{emptyState}</>;
  }

  return (
    <div className="card overflow-hidden">
      {/* Bulk Selection Bar */}
      {selectable && selectedSet.size > 0 && (
        <div className="flex items-center justify-between gap-3 px-4 py-2 bg-brand-soft border-b border-indigo-200/70 dark:border-indigo-500/30 animate-fade-in">
          <div className="flex items-center gap-2 text-[12.5px] font-medium text-brand-ink">
            <span className="tabular-nums">{selectedSet.size}</span>
            <span>selected</span>
            <button
              type="button"
              onClick={() => onSelectedChange?.([])}
              className="ml-1 inline-flex items-center gap-1 text-[12px] text-ink-secondary hover:text-ink"
            >
              <X className="w-3 h-3" /> Clear
            </button>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {bulkActions?.(selectedIds ?? [], () => onSelectedChange?.([]))}
          </div>
        </div>
      )}

      {/* Horizontal scroll wrapper for mobile */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-line bg-subtle/55">
              {selectable && (
                <th className="w-9 px-3 py-2.5">
                  <input
                    type="checkbox"
                    aria-label="Select all rows"
                    checked={allPageSelected}
                    onChange={toggleAll}
                    className="w-3.5 h-3.5 rounded border-line-strong text-brand focus:ring-brand/30 cursor-pointer accent-indigo-600"
                  />
                </th>
              )}
              {columns.map((col) => {
                const isSorted = sort?.id === col.id;
                return (
                  <th
                    key={col.id}
                    className={cn(
                      'px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-ink-muted whitespace-nowrap select-none',
                      col.align === 'right' && 'text-right',
                      col.align === 'center' && 'text-center',
                      col.sortable && 'cursor-pointer hover:text-ink transition-colors',
                      col.headerClassName
                    )}
                    onClick={col.sortable ? () => toggleSort(col.id) : undefined}
                  >
                    <span
                      className={cn(
                        'inline-flex items-center gap-1',
                        col.align === 'right' && 'flex-row-reverse'
                      )}
                    >
                      {col.header}
                      {col.sortable && (
                        <span className="text-ink-muted/70">
                          {isSorted ? (
                            sort.dir === 'asc' ? (
                              <ArrowUp className="w-3 h-3 text-brand" />
                            ) : (
                              <ArrowDown className="w-3 h-3 text-brand" />
                            )
                          ) : (
                            <ArrowUpDown className="w-3 h-3 opacity-50" />
                          )}
                        </span>
                      )}
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {pagedData.map((row) => {
              const isSelected = selectedSet.has(row.id);
              return (
                <tr
                  key={row.id}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn(
                    'transition-colors group',
                    onRowClick && 'cursor-pointer',
                    isSelected ? 'bg-brand-soft/60' : 'hover:bg-hover/70'
                  )}
                >
                  {selectable && (
                    <td
                      className={cn('px-3', compact ? 'py-2' : 'py-3')}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        aria-label="Select row"
                        checked={isSelected}
                        onChange={() => toggleOne(row.id)}
                        className="w-3.5 h-3.5 rounded border-line-strong text-brand focus:ring-brand/30 cursor-pointer accent-indigo-600"
                      />
                    </td>
                  )}
                  {columns.map((col) => (
                    <td
                      key={col.id}
                      className={cn(
                        'px-3 text-[13px] text-ink whitespace-nowrap',
                        compact ? 'py-2' : 'py-3',
                        col.align === 'right' && 'text-right',
                        col.align === 'center' && 'text-center',
                        col.className
                      )}
                    >
                      {col.cell(row)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-2.5 border-t border-line bg-subtle/30">
        <p className="text-[12px] text-ink-muted tabular-nums">
          Showing{' '}
          <span className="font-medium text-ink-secondary">
            {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, sortedData.length)}
          </span>{' '}
          of <span className="font-medium text-ink-secondary">{sortedData.length}</span> records
        </p>
        {totalPages > 1 && (
          <div className="flex items-center gap-1.5">
            <Button
              size="xs"
              variant="secondary"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
            >
              Prev
            </Button>
            <span className="text-[12px] text-ink-secondary px-2 tabular-nums">
              Page {safePage} / {totalPages}
            </span>
            <Button
              size="xs"
              variant="secondary"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              rightIcon={<ChevronRight className="w-3.5 h-3.5" />}
            >
              Next
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
