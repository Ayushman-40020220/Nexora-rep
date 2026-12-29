import React, { useState } from 'react';
import {
  Command,
  KanbanSquare,
  LayoutDashboard,
  ReceiptText,
  ShoppingCart,
} from 'lucide-react';
import type { NavSection } from '../../types';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { CommandPalette } from './CommandPalette';
import { ToastContainer } from '../ui/Overlays';
import { useStore } from '../../context/StoreContext';
import { cn } from '../../lib/utils';

const MOBILE_DOCK_ITEMS: {
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { id: 'crm', label: 'CRM', icon: KanbanSquare },
  { id: 'sales', label: 'Sales', icon: ShoppingCart },
  { id: 'invoices', label: 'Billing', icon: ReceiptText },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { toasts, dismissToast, activeSection, setActiveSection, setCommandOpen } = useStore();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen nexora-canvas-bg text-ink">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((v) => !v)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div
        className={cn(
          'min-h-screen flex flex-col transition-[padding-left] duration-200 ease-out',
          collapsed ? 'lg:pl-[84px]' : 'lg:pl-[256px]'
        )}
      >
        <Topbar onOpenMobile={() => setMobileOpen(true)} />
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-3.5 sm:px-5 lg:px-6 pt-4 pb-24 lg:pb-8">
          {children}
        </main>
      </div>

      {/* Signature Mobile Floating Bottom Dock */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden fixed bottom-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 px-2 py-1.5 rounded-2xl rail-surface text-white no-print"
      >
        {MOBILE_DOCK_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSection(item.id)}
              className={cn(
                'flex flex-col items-center justify-center w-14 py-1.5 rounded-xl text-[10px] font-medium transition-all',
                active ? 'bg-white/15 text-white' : 'text-white/55 hover:text-white'
              )}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          aria-label="Open command palette"
          className="flex flex-col items-center justify-center w-12 py-1.5 rounded-xl text-[10px] font-medium bg-brand-grad text-white ml-0.5 shadow-glow"
        >
          <Command className="w-4 h-4 mb-0.5" />
          <span>Run</span>
        </button>
      </nav>

      <CommandPalette />
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
