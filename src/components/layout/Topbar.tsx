import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  CheckCheck,
  ChevronRight,
  Command,
  KanbanSquare,
  Menu,
  Moon,
  Package,
  Plus,
  ReceiptText,
  ShoppingCart,
  Sun,
  UserPlus,
} from 'lucide-react';
import type { NavSection } from '../../types';
import { useStore, type QuickCreateTarget } from '../../context/StoreContext';
import { cn, formatRelativeTime } from '../../lib/utils';

const SECTION_META: Record<NavSection, { group: string; label: string; code: string }> = {
  dashboard: { group: 'Command', label: 'Overview', code: '01' },
  analytics: { group: 'Command', label: 'Analytics', code: '02' },
  crm: { group: 'Operations', label: 'CRM & Pipeline', code: '03' },
  sales: { group: 'Operations', label: 'Sales Orders', code: '04' },
  inventory: { group: 'Operations', label: 'Inventory', code: '05' },
  invoices: { group: 'Finance', label: 'Invoices', code: '06' },
  team: { group: 'System', label: 'Team', code: '07' },
  settings: { group: 'System', label: 'Settings', code: '08' },
};

const QUICK_ACTIONS: {
  id: Exclude<QuickCreateTarget, null>;
  label: string;
  section: NavSection;
  icon: typeof KanbanSquare;
}[] = [
  { id: 'deal', label: 'New Deal', section: 'crm', icon: KanbanSquare },
  { id: 'order', label: 'New Sales Order', section: 'sales', icon: ShoppingCart },
  { id: 'product', label: 'New Product / SKU', section: 'inventory', icon: Package },
  { id: 'invoice', label: 'New Invoice', section: 'invoices', icon: ReceiptText },
  { id: 'member', label: 'Invite Team Member', section: 'team', icon: UserPlus },
];

export function Topbar({ onOpenMobile }: { onOpenMobile: () => void }) {
  const {
    db,
    activeSection,
    setActiveSection,
    theme,
    toggleTheme,
    setCommandOpen,
    setQuickCreate,
    markAllActivitiesRead,
  } = useStore();

  const [notifOpen, setNotifOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const createRef = useRef<HTMLDivElement>(null);

  const unreadCount = db.activities.filter((a) => !a.read).length;
  const meta = SECTION_META[activeSection];

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (createRef.current && !createRef.current.contains(e.target as Node)) setCreateOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const handleQuickCreate = (action: (typeof QUICK_ACTIONS)[number]) => {
    setCreateOpen(false);
    setActiveSection(action.section);
    setQuickCreate(action.id);
  };

  return (
    <div className="sticky top-0 z-20 px-3 sm:px-4 lg:px-6 pt-3 pb-1 no-print pointer-events-none">
      <header className="pointer-events-auto h-[52px] rounded-2xl bg-surface/80 backdrop-blur-xl border border-line shadow-card px-3.5 sm:px-4 flex items-center justify-between gap-3">
        {/* Left: Mobile Menu + Indexed Breadcrumb */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenMobile}
            aria-label="Open navigation menu"
            className="lg:hidden w-8 h-8 rounded-[9px] flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-hover border border-line"
          >
            <Menu className="w-4 h-4" />
          </button>

          <nav className="flex items-center gap-1.5 text-[13px] min-w-0" aria-label="Breadcrumb">
            <span className="hidden sm:inline font-mono text-[10.5px] font-semibold px-1.5 py-0.5 rounded-md bg-brand-soft text-brand-ink">
              {meta.code}
            </span>
            <span className="hidden sm:inline text-ink-muted truncate">{meta.group}</span>
            <ChevronRight className="hidden sm:inline w-3.5 h-3.5 text-ink-muted/55 shrink-0" />
            <span className="font-display font-semibold text-ink truncate tracking-[-0.015em]">
              {meta.label}
            </span>
          </nav>
        </div>

        {/* Center/Right: Spotlight Command Bar + Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="hidden md:flex items-center justify-between gap-3 h-8 w-56 lg:w-72 px-2.5 rounded-[10px] bg-subtle/75 hover:bg-subtle border border-line hover:border-line-strong text-[12.5px] text-ink-muted transition-all"
          >
            <span className="flex items-center gap-2 truncate">
              <Command className="w-3.5 h-3.5 shrink-0 text-brand" />
              <span>Ask, search or jump…</span>
            </span>
            <span className="kbd shrink-0">⌘K</span>
          </button>

          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            aria-label="Open command palette"
            className="md:hidden w-8 h-8 rounded-[9px] flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-hover border border-line"
          >
            <Command className="w-4 h-4" />
          </button>

          {/* Quick Create Gradient Pill */}
          <div className="relative" ref={createRef}>
            <button
              type="button"
              aria-label="Create new record"
              onClick={() => setCreateOpen((v) => !v)}
              className="h-8 px-3 rounded-[10px] bg-brand-grad text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 shadow-glow hover:opacity-95 active:scale-[0.98] transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Create</span>
            </button>

            {createOpen && (
              <div className="absolute right-0 mt-2 w-56 bg-surface/95 backdrop-blur-xl border border-line rounded-2xl shadow-popover p-1.5 animate-slide-up z-40">
                <div className="px-2.5 py-1.5 text-[10px] font-mono font-semibold uppercase tracking-[0.08em] text-ink-muted">
                  Quick Actions
                </div>
                {QUICK_ACTIONS.map((action) => {
                  const Icon = action.icon;
                  return (
                    <button
                      key={action.id}
                      type="button"
                      onClick={() => handleQuickCreate(action)}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13px] text-ink hover:bg-hover transition-colors text-left"
                    >
                      <span className="w-7 h-7 rounded-lg bg-subtle flex items-center justify-center text-ink-secondary">
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                      <span className="font-medium">{action.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Notifications Popover */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              aria-label="Notifications"
              className="relative w-8 h-8 rounded-[9px] flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-hover border border-line transition-colors"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9.5px] font-mono font-semibold flex items-center justify-center tabular-nums ring-2 ring-surface">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-[340px] max-w-[calc(100vw-2rem)] bg-surface/95 backdrop-blur-xl border border-line rounded-2xl shadow-popover overflow-hidden animate-slide-up z-40">
                <div className="flex items-center justify-between px-4 py-3 border-b border-line">
                  <span className="text-[13px] font-display font-semibold text-ink">Signal Feed</span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllActivitiesRead}
                      className="inline-flex items-center gap-1 text-[11.5px] font-medium text-brand hover:underline"
                    >
                      <CheckCheck className="w-3.5 h-3.5" /> Clear unread
                    </button>
                  )}
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-line">
                  {db.activities.length === 0 ? (
                    <div className="px-4 py-8 text-center text-[12.5px] text-ink-muted">
                      Zero pending signals.
                    </div>
                  ) : (
                    db.activities.slice(0, 8).map((act) => (
                      <button
                        key={act.id}
                        type="button"
                        onClick={() => {
                          if (act.targetSection) setActiveSection(act.targetSection);
                          setNotifOpen(false);
                        }}
                        className={cn(
                          'w-full px-4 py-2.5 text-left hover:bg-hover transition-colors flex items-start gap-2.5',
                          !act.read && 'bg-brand-soft/45'
                        )}
                      >
                        <span
                          className={cn(
                            'w-1.5 h-1.5 rounded-full mt-1.5 shrink-0',
                            act.read ? 'bg-transparent' : 'bg-brand'
                          )}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[12.5px] font-medium text-ink truncate">{act.title}</span>
                            <span className="text-[10.5px] font-mono text-ink-muted shrink-0 tabular-nums">
                              {formatRelativeTime(act.timestamp)}
                            </span>
                          </div>
                          <p className="text-[12px] text-ink-muted mt-0.5 line-clamp-2">{act.description}</p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            className="w-8 h-8 rounded-[9px] flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-hover border border-line transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>
    </div>
  );
}
