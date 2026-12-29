import React from 'react';
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  KanbanSquare,
  LayoutDashboard,
  Package,
  ReceiptText,
  Settings,
  ShoppingCart,
  Users,
  X,
} from 'lucide-react';
import type { NavSection } from '../../types';
import { useStore, type AccentPalette } from '../../context/StoreContext';
import { nexoraApi } from '../../services/api';
import { cn } from '../../lib/utils';
import { Avatar } from '../ui/Primitives';

interface NavGroup {
  label: string;
  items: {
    id: NavSection;
    label: string;
    icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
    badge?: number;
    badgeTone?: 'default' | 'amber' | 'rose';
  }[];
}

const ACCENT_SWATCHES: { id: AccentPalette; color: string; label: string }[] = [
  { id: 'cobalt', color: '#3b82f6', label: 'Cobalt' },
  { id: 'emerald', color: '#10b981', label: 'Emerald' },
  { id: 'violet', color: '#8b5cf6', label: 'Violet' },
  { id: 'copper', color: '#f97316', label: 'Copper' },
];

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const { db, activeSection, setActiveSection, accent, setAccent } = useStore();
  const apiMode = nexoraApi.getMode();

  const openDealsCount = db.deals.filter((d) => d.stage !== 'won' && d.stage !== 'lost').length;
  const pendingOrdersCount = db.orders.filter((o) => o.status === 'draft' || o.status === 'confirmed').length;
  const lowStockCount = db.products.filter((p) => p.quantity <= p.reorderPoint).length;
  const overdueInvoicesCount = db.invoices.filter((i) => i.status === 'overdue').length;

  const groups: NavGroup[] = [
    {
      label: 'Command',
      items: [
        { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
        { id: 'analytics', label: 'Analytics', icon: BarChart3 },
      ],
    },
    {
      label: 'Operations',
      items: [
        { id: 'crm', label: 'CRM & Pipeline', icon: KanbanSquare, badge: openDealsCount || undefined },
        { id: 'sales', label: 'Sales Orders', icon: ShoppingCart, badge: pendingOrdersCount || undefined },
        {
          id: 'inventory',
          label: 'Inventory',
          icon: Package,
          badge: lowStockCount || undefined,
          badgeTone: lowStockCount > 0 ? 'amber' : 'default',
        },
      ],
    },
    {
      label: 'Finance',
      items: [
        {
          id: 'invoices',
          label: 'Invoices',
          icon: ReceiptText,
          badge: overdueInvoicesCount || undefined,
          badgeTone: overdueInvoicesCount > 0 ? 'rose' : 'default',
        },
      ],
    },
    {
      label: 'System',
      items: [
        { id: 'team', label: 'Team', icon: Users },
        { id: 'settings', label: 'Settings', icon: Settings },
      ],
    },
  ];

  const handleSelect = (id: NavSection) => {
    setActiveSection(id);
    onCloseMobile();
  };

  const renderContent = (isMobileDrawer = false) => {
    const mini = collapsed && !isMobileDrawer;
    const owner = db.team[0];

    return (
      <div className="flex flex-col h-full rail-surface text-rail-ink rounded-2xl overflow-hidden select-none">
        {/* Brand Header */}
        <div
          className={cn(
            'h-[60px] flex items-center border-b border-white/[0.07] shrink-0',
            mini ? 'justify-center px-2' : 'justify-between px-4'
          )}
        >
          <button
            type="button"
            onClick={() => handleSelect('dashboard')}
            className={cn('flex items-center gap-2.5 min-w-0 group', mini && 'justify-center')}
          >
            <div className="relative w-8 h-8 rounded-[10px] bg-brand-grad flex items-center justify-center shadow-glow shrink-0">
              <svg
                viewBox="0 0 24 24"
                className="w-[17px] h-[17px] text-white"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 19V5l14 14V5" />
              </svg>
              <span className="absolute -inset-px rounded-[10px] ring-1 ring-white/25 pointer-events-none" />
            </div>
            {!mini && (
              <div className="min-w-0 text-left">
                <div className="font-display text-[14.5px] font-bold tracking-[-0.03em] text-white truncate leading-tight">
                  {db.settings.workspaceName}
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="beacon-dot" />
                  <span className="text-[10.5px] font-mono text-white/55 tracking-wide uppercase">
                    {apiMode === 'remote' ? 'REST LIVE' : 'SYNC LIVE'}
                  </span>
                </div>
              </div>
            )}
          </button>

          {isMobileDrawer && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation"
              className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 overflow-y-auto no-scrollbar px-2.5 py-4 space-y-5">
          {groups.map((group) => (
            <div key={group.label}>
              {!mini && (
                <div className="px-2.5 mb-1.5 text-[10px] font-mono font-semibold uppercase tracking-[0.1em] text-white/40">
                  {group.label}
                </div>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  const badgeStyles =
                    item.badgeTone === 'rose'
                      ? 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/30'
                      : item.badgeTone === 'amber'
                      ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/30'
                      : 'bg-white/[0.08] text-white/65';

                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={mini ? item.label : undefined}
                      onClick={() => handleSelect(item.id)}
                      className={cn(
                        'relative w-full flex items-center rounded-[10px] text-[13px] font-medium transition-all duration-150',
                        mini ? 'justify-center h-9 px-0' : 'justify-between h-[34px] px-2.5',
                        active
                          ? 'bg-white/[0.11] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                          : 'text-white/65 hover:text-white hover:bg-white/[0.06]'
                      )}
                    >
                      {active && !mini && (
                        <span
                          className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-brand"
                          style={{ boxShadow: '0 0 12px var(--brand-glow)' }}
                        />
                      )}
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={cn(
                            'w-[15px] h-[15px] shrink-0 transition-colors',
                            active ? 'text-[var(--brand)]' : 'text-white/45'
                          )}
                          style={active ? { color: '#ffffff', filter: 'drop-shadow(0 0 6px var(--brand-glow))' } : undefined}
                        />
                        {!mini && <span className="truncate">{item.label}</span>}
                      </span>
                      {!mini && item.badge !== undefined && (
                        <span
                          className={cn(
                            'font-mono tabular-nums text-[10px] font-semibold px-1.5 py-0.5 rounded-md leading-none',
                            active ? 'bg-brand text-white' : badgeStyles
                          )}
                        >
                          {item.badge}
                        </span>
                      )}
                      {mini && item.badge !== undefined && item.badgeTone !== 'default' && (
                        <span
                          className={cn(
                            'absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full',
                            item.badgeTone === 'rose' ? 'bg-rose-400' : 'bg-amber-400'
                          )}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom Live Accent Switcher + Collapse + User Profile */}
        <div className="border-t border-white/[0.07] p-2.5 space-y-2 shrink-0 bg-black/20">
          {!mini && (
            <div className="flex items-center justify-between px-2 py-1">
              <span className="text-[10px] font-mono uppercase tracking-[0.08em] text-white/40">
                Signal
              </span>
              <div className="flex items-center gap-1.5">
                {ACCENT_SWATCHES.map((sw) => {
                  const active = accent === sw.id;
                  return (
                    <button
                      key={sw.id}
                      type="button"
                      title={`Accent: ${sw.label}`}
                      aria-label={`Set ${sw.label} accent color`}
                      onClick={() => setAccent(sw.id)}
                      className={cn(
                        'w-3.5 h-3.5 rounded-full transition-all',
                        active ? 'ring-2 ring-white/90 ring-offset-1 ring-offset-[#0c1017] scale-110' : 'opacity-55 hover:opacity-100'
                      )}
                      style={{ backgroundColor: sw.color }}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {!isMobileDrawer && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className={cn(
                'w-full flex items-center gap-2 h-8 rounded-[9px] text-[12px] font-medium text-white/50 hover:text-white hover:bg-white/[0.06] transition-colors',
                mini ? 'justify-center px-0' : 'px-2.5'
              )}
              title={mini ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {mini ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <>
                  <ChevronLeft className="w-4 h-4" />
                  <span>Collapse rail</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => handleSelect('settings')}
            className={cn(
              'w-full flex items-center gap-2.5 p-1.5 rounded-[10px] hover:bg-white/[0.07] transition-colors text-left',
              mini && 'justify-center'
            )}
          >
            <Avatar name={owner?.name ?? 'Admin User'} color={owner?.avatarColor ?? '#2563eb'} size="md" />
            {!mini && (
              <div className="min-w-0 flex-1">
                <div className="text-[12.5px] font-semibold text-white truncate leading-tight">
                  {owner?.name ?? 'Workspace Admin'}
                </div>
                <div className="text-[10.5px] font-mono text-white/45 truncate leading-tight mt-0.5">
                  {owner?.role ?? 'Admin'} · {db.settings.workspaceDomain}
                </div>
              </div>
            )}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Detached Floating Desktop Obsidian Rail */}
      <aside
        className={cn(
          'hidden lg:block fixed top-3 bottom-3 left-3 z-30 transition-[width] duration-200 ease-out no-print',
          collapsed ? 'w-[68px]' : 'w-[240px]'
        )}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex p-2.5 no-print">
          <div
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-[3px] animate-fade-in"
            onClick={onCloseMobile}
          />
          <aside className="relative w-[268px] max-w-[85vw] h-full animate-slide-left z-10">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
