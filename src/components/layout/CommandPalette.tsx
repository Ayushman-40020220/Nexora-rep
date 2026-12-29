import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  KanbanSquare,
  LayoutDashboard,
  Moon,
  Package,
  Plus,
  ReceiptText,
  Search,
  Settings,
  ShoppingCart,
  Sun,
  Users,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { cn, formatCurrency } from '../../lib/utils';

interface CommandItem {
  id: string;
  group: string;
  label: string;
  subtitle?: string;
  icon: React.ReactNode;
  action: () => void;
}

export function CommandPalette() {
  const {
    db,
    commandOpen,
    setCommandOpen,
    setActiveSection,
    setQuickCreate,
    theme,
    toggleTheme,
  } = useStore();

  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (commandOpen) {
      setQuery('');
      setCursor(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [commandOpen]);

  const items = useMemo<CommandItem[]>(() => {
    const close = () => setCommandOpen(false);
    const list: CommandItem[] = [
      // Navigation
      { id: 'nav-dash', group: 'Navigate', label: 'Dashboard', subtitle: 'Overview & KPIs', icon: <LayoutDashboard className="w-4 h-4" />, action: () => { setActiveSection('dashboard'); close(); } },
      { id: 'nav-ana', group: 'Navigate', label: 'Analytics', subtitle: 'Revenue & performance charts', icon: <BarChart3 className="w-4 h-4" />, action: () => { setActiveSection('analytics'); close(); } },
      { id: 'nav-crm', group: 'Navigate', label: 'CRM & Pipeline', subtitle: `${db.deals.length} deals`, icon: <KanbanSquare className="w-4 h-4" />, action: () => { setActiveSection('crm'); close(); } },
      { id: 'nav-sales', group: 'Navigate', label: 'Sales Orders', subtitle: `${db.orders.length} orders`, icon: <ShoppingCart className="w-4 h-4" />, action: () => { setActiveSection('sales'); close(); } },
      { id: 'nav-inv', group: 'Navigate', label: 'Inventory', subtitle: `${db.products.length} SKUs`, icon: <Package className="w-4 h-4" />, action: () => { setActiveSection('inventory'); close(); } },
      { id: 'nav-bill', group: 'Navigate', label: 'Invoices', subtitle: `${db.invoices.length} invoices`, icon: <ReceiptText className="w-4 h-4" />, action: () => { setActiveSection('invoices'); close(); } },
      { id: 'nav-team', group: 'Navigate', label: 'Team Directory', subtitle: `${db.team.length} members`, icon: <Users className="w-4 h-4" />, action: () => { setActiveSection('team'); close(); } },
      { id: 'nav-set', group: 'Navigate', label: 'Settings', subtitle: 'Workspace, appearance & API', icon: <Settings className="w-4 h-4" />, action: () => { setActiveSection('settings'); close(); } },
      // Actions
      { id: 'act-deal', group: 'Quick Actions', label: 'Create new Deal', icon: <Plus className="w-4 h-4 text-brand" />, action: () => { setActiveSection('crm'); setQuickCreate('deal'); close(); } },
      { id: 'act-order', group: 'Quick Actions', label: 'Create new Sales Order', icon: <Plus className="w-4 h-4 text-brand" />, action: () => { setActiveSection('sales'); setQuickCreate('order'); close(); } },
      { id: 'act-prod', group: 'Quick Actions', label: 'Add Inventory Product / SKU', icon: <Plus className="w-4 h-4 text-brand" />, action: () => { setActiveSection('inventory'); setQuickCreate('product'); close(); } },
      { id: 'act-inv', group: 'Quick Actions', label: 'Create new Invoice', icon: <Plus className="w-4 h-4 text-brand" />, action: () => { setActiveSection('invoices'); setQuickCreate('invoice'); close(); } },
      { id: 'act-mem', group: 'Quick Actions', label: 'Invite Team Member', icon: <Plus className="w-4 h-4 text-brand" />, action: () => { setActiveSection('team'); setQuickCreate('member'); close(); } },
      {
        id: 'act-theme',
        group: 'Quick Actions',
        label: `Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`,
        icon: theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />,
        action: () => { toggleTheme(); close(); },
      },
    ];

    // Live Records
    const q = query.trim().toLowerCase();
    if (q.length > 0) {
      db.deals.forEach((d) => {
        list.push({
          id: `rec-${d.id}`,
          group: 'Deals',
          label: d.title,
          subtitle: `${d.company} · ${formatCurrency(d.value, db.settings.currency)}`,
          icon: <KanbanSquare className="w-4 h-4" />,
          action: () => { setActiveSection('crm'); close(); },
        });
      });
      db.orders.forEach((o) => {
        list.push({
          id: `rec-${o.id}`,
          group: 'Sales Orders',
          label: o.orderNumber,
          subtitle: `${o.customerName} · ${o.status}`,
          icon: <ShoppingCart className="w-4 h-4" />,
          action: () => { setActiveSection('sales'); close(); },
        });
      });
      db.products.forEach((p) => {
        list.push({
          id: `rec-${p.id}`,
          group: 'Inventory',
          label: `${p.sku} — ${p.name}`,
          subtitle: `${p.quantity} units in stock`,
          icon: <Package className="w-4 h-4" />,
          action: () => { setActiveSection('inventory'); close(); },
        });
      });
      db.invoices.forEach((i) => {
        list.push({
          id: `rec-${i.id}`,
          group: 'Invoices',
          label: i.invoiceNumber,
          subtitle: `${i.customerName} · ${i.status}`,
          icon: <ReceiptText className="w-4 h-4" />,
          action: () => { setActiveSection('invoices'); close(); },
        });
      });
      db.team.forEach((m) => {
        list.push({
          id: `rec-${m.id}`,
          group: 'Team',
          label: m.name,
          subtitle: `${m.title} · ${m.email}`,
          icon: <Users className="w-4 h-4" />,
          action: () => { setActiveSection('team'); close(); },
        });
      });
    }

    if (!q) return list;
    return list.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.subtitle?.toLowerCase().includes(q) ?? false) ||
        item.group.toLowerCase().includes(q)
    );
  }, [db, query, setActiveSection, setCommandOpen, setQuickCreate, theme, toggleTheme]);

  useEffect(() => {
    setCursor(0);
  }, [query]);

  useEffect(() => {
    if (!commandOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setCommandOpen(false);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setCursor((c) => (items.length ? (c + 1) % items.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setCursor((c) => (items.length ? (c - 1 + items.length) % items.length : 0));
      } else if (e.key === 'Enter' && items[cursor]) {
        e.preventDefault();
        items[cursor].action();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [commandOpen, cursor, items, setCommandOpen]);

  if (!commandOpen) return null;

  const grouped = items.reduce<Record<string, { item: CommandItem; index: number }[]>>((acc, item, index) => {
    (acc[item.group] ??= []).push({ item, index });
    return acc;
  }, {});

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center pt-[12vh] px-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px] animate-fade-in"
        onClick={() => setCommandOpen(false)}
      />
      <div className="relative w-full max-w-xl bg-surface/95 backdrop-blur-xl border border-line rounded-2xl shadow-modal overflow-hidden animate-slide-up">
        <div className="flex items-center gap-2.5 px-4 h-12 border-b border-line">
          <Search className="w-4 h-4 text-ink-muted shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages, deals, orders, SKUs, invoices, or commands…"
            className="flex-1 bg-transparent text-[13.5px] text-ink placeholder:text-ink-muted focus:outline-none"
          />
          <span className="kbd">ESC</span>
        </div>

        <div className="max-h-[360px] overflow-y-auto p-1.5">
          {items.length === 0 ? (
            <div className="py-10 text-center text-[13px] text-ink-muted">
              No matches found for “<span className="text-ink font-medium">{query}</span>”.
            </div>
          ) : (
            Object.entries(grouped).map(([group, entries]) => (
              <div key={group} className="mb-1.5 last:mb-0">
                <div className="px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
                  {group}
                </div>
                {entries.map(({ item, index }) => {
                  const active = index === cursor;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setCursor(index)}
                      onClick={item.action}
                      className={cn(
                        'w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg text-left transition-colors',
                        active ? 'bg-brand-soft text-brand-ink' : 'text-ink hover:bg-hover'
                      )}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className={cn('shrink-0', active ? 'text-brand' : 'text-ink-muted')}>
                          {item.icon}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[13px] font-medium truncate">{item.label}</span>
                          {item.subtitle && (
                            <span className="block text-[11.5px] text-ink-muted truncate">{item.subtitle}</span>
                          )}
                        </span>
                      </span>
                      {active && <ArrowRight className="w-3.5 h-3.5 shrink-0 text-brand" />}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between px-3.5 py-2 border-t border-line bg-subtle/40 text-[11px] text-ink-muted">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <span className="kbd">↑</span>
              <span className="kbd">↓</span> Navigate
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="kbd">↵</span> Select
            </span>
          </div>
          <span>Nexora Command</span>
        </div>
      </div>
    </div>
  );
}
