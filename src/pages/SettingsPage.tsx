import React, { useRef, useState } from 'react';
import {
  Database,
  Download,
  Moon,
  RotateCcw,
  Save,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import type { NexoraDatabase, WorkspaceSettings } from '../types';
import { useStore, type AccentPalette } from '../context/StoreContext';
import { nexoraApi } from '../services/api';
import { cn } from '../lib/utils';
import { Badge, Button, Card, PageHeader, Tabs } from '../components/ui/Primitives';
import { ConfirmDialog } from '../components/ui/Overlays';

export function SettingsPage() {
  const {
    db,
    theme,
    setTheme,
    accent,
    setAccent,
    updateSettings,
    resetDemoData,
    clearAllData,
    importDatabase,
    notify,
  } = useStore();

  const [tab, setTab] = useState<'workspace' | 'appearance' | 'data'>('workspace');
  const [form, setForm] = useState<WorkspaceSettings>(db.settings);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const apiMode = nexoraApi.getMode();

  const handleSaveWorkspace = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(form);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexora-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Backup exported', 'Saved full Nexora JSON snapshot.', 'success');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      notify('Import rejected', 'Backup file exceeds the 5 MB limit.', 'error');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as NexoraDatabase;
        importDatabase(parsed);
      } catch {
        notify('Import failed', 'Could not parse JSON file.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-5 animate-fade-in max-w-4xl">
      <PageHeader
        title="Settings"
        description="Configure your Nexora workspace, visual preferences, persistence mode, and JSON backups."
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { value: 'workspace', label: 'Workspace' },
          { value: 'appearance', label: 'Appearance' },
          { value: 'data', label: 'Data & API' },
        ]}
      />

      {tab === 'workspace' && (
        <Card padding="md">
          <form onSubmit={handleSaveWorkspace} className="space-y-5">
            <div>
              <h2 className="text-[14px] font-semibold text-ink">Organization Profile</h2>
              <p className="text-[12.5px] text-ink-muted mt-0.5">
                Used across navigation, printed invoices, and exported reports.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label-base">Workspace Name</label>
                <input
                  className="input-base"
                  value={form.workspaceName}
                  onChange={(e) => setForm({ ...form, workspaceName: e.target.value })}
                />
              </div>
              <div>
                <label className="label-base">Domain</label>
                <input
                  className="input-base"
                  value={form.workspaceDomain}
                  onChange={(e) => setForm({ ...form, workspaceDomain: e.target.value })}
                />
              </div>
              <div>
                <label className="label-base">Default Currency</label>
                <select
                  className="input-base"
                  value={form.currency}
                  onChange={(e) =>
                    setForm({ ...form, currency: e.target.value as WorkspaceSettings['currency'] })
                  }
                >
                  <option value="USD">USD ($) — US Dollar</option>
                  <option value="EUR">EUR (€) — Euro</option>
                  <option value="GBP">GBP (£) — British Pound</option>
                  <option value="INR">INR (₹) — Indian Rupee</option>
                </select>
              </div>
              <div>
                <label className="label-base">Default Tax Rate (%)</label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={40}
                  className="input-base tabular-nums"
                  value={form.defaultTaxRate}
                  onChange={(e) => setForm({ ...form, defaultTaxRate: Number(e.target.value) || 0 })}
                />
              </div>
              <div>
                <label className="label-base">Payment Terms (Days)</label>
                <input
                  type="number"
                  min={0}
                  className="input-base tabular-nums"
                  value={form.paymentTermsDays}
                  onChange={(e) => setForm({ ...form, paymentTermsDays: Number(e.target.value) || 30 })}
                />
              </div>
              <div>
                <label className="label-base">Billing Email</label>
                <input
                  type="email"
                  className="input-base"
                  value={form.companyEmail}
                  onChange={(e) => setForm({ ...form, companyEmail: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="label-base">Company Address</label>
                <input
                  className="input-base"
                  value={form.companyAddress}
                  onChange={(e) => setForm({ ...form, companyAddress: e.target.value })}
                />
              </div>
            </div>
            <div className="flex justify-end pt-3 border-t border-line">
              <Button variant="primary" type="submit" leftIcon={<Save className="w-3.5 h-3.5" />}>
                Save Preferences
              </Button>
            </div>
          </form>
        </Card>
      )}

      {tab === 'appearance' && (
        <Card padding="md" className="space-y-6">
          <div>
            <h2 className="text-[14px] font-semibold text-ink">Color Theme</h2>
            <p className="text-[12.5px] text-ink-muted mt-0.5">
              Switch between crisp light enterprise surfaces and high-contrast dark mode.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
              {[
                {
                  id: 'light' as const,
                  title: 'Light',
                  desc: 'Stripe-inspired neutral slate canvas',
                  icon: Sun,
                  preview: 'bg-[#f6f7f9] border-slate-200',
                },
                {
                  id: 'dark' as const,
                  title: 'Dark',
                  desc: 'Linear-inspired low-glare dark precision',
                  icon: Moon,
                  preview: 'bg-[#0b0e14] border-slate-700',
                },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTheme(opt.id)}
                    className={cn(
                      'p-4 rounded-xl border text-left transition-all',
                      active
                        ? 'border-brand ring-2 ring-indigo-500/20 bg-brand-soft/30'
                        : 'border-line hover:border-line-strong bg-surface'
                    )}
                  >
                    <div className={cn('h-14 rounded-lg border mb-3 flex items-center gap-2 px-3', opt.preview)}>
                      <div className={cn('w-6 h-8 rounded border', opt.id === 'dark' ? 'bg-[#121620] border-slate-700' : 'bg-white border-slate-200')} />
                      <div className="flex-1 space-y-1.5">
                        <div className="h-2 w-2/3 rounded bg-indigo-500/70" />
                        <div className={cn('h-2 w-1/2 rounded', opt.id === 'dark' ? 'bg-slate-700' : 'bg-slate-200')} />
                      </div>
                    </div>
                    <div className="flex items-center gap-2 font-medium text-[13px] text-ink">
                      <Icon className="w-4 h-4 text-brand" /> {opt.title}
                    </div>
                    <p className="text-[12px] text-ink-muted mt-0.5">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-5 border-t border-line">
            <h2 className="text-[14px] font-semibold text-ink">Signal Accent Palette</h2>
            <p className="text-[12.5px] text-ink-muted mt-0.5">
              Customize Nexora’s signature accent gradient across buttons, charts, and active indicators.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-3">
              {(
                [
                  { id: 'cobalt' as AccentPalette, label: 'Cobalt Teal', grad: 'from-blue-600 to-teal-500' },
                  { id: 'emerald' as AccentPalette, label: 'Emerald Cyan', grad: 'from-emerald-600 to-sky-500' },
                  { id: 'violet' as AccentPalette, label: 'Violet Rose', grad: 'from-violet-600 to-pink-500' },
                  { id: 'copper' as AccentPalette, label: 'Copper Gold', grad: 'from-orange-600 to-amber-500' },
                ]
              ).map((sw) => {
                const active = accent === sw.id;
                return (
                  <button
                    key={sw.id}
                    type="button"
                    onClick={() => setAccent(sw.id)}
                    className={cn(
                      'p-3 rounded-xl border text-left transition-all',
                      active
                        ? 'border-brand ring-2 ring-[var(--ring-color)] bg-brand-soft/40'
                        : 'border-line hover:border-line-strong bg-surface'
                    )}
                  >
                    <div className={cn('h-7 rounded-lg bg-gradient-to-r mb-2 shadow-sm', sw.grad)} />
                    <div className="text-[12.5px] font-semibold text-ink">{sw.label}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-5 border-t border-line">
            <h2 className="text-[14px] font-semibold text-ink">Table Density</h2>
            <p className="text-[12.5px] text-ink-muted mt-0.5">
              Choose row padding across Sales Orders, Inventory, Invoices, CRM, and Team tables.
            </p>
            <div className="flex items-center gap-2.5 mt-3">
              {(['comfortable', 'compact'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setForm((prev) => ({ ...prev, tableDensity: d }));
                    updateSettings({ tableDensity: d });
                  }}
                  className={cn(
                    'px-4 py-2 rounded-control border text-[13px] font-medium capitalize transition-all',
                    db.settings.tableDensity === d
                      ? 'border-brand bg-brand-soft text-brand-ink'
                      : 'border-line bg-surface text-ink-secondary hover:border-line-strong'
                  )}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        </Card>
      )}

      {tab === 'data' && (
        <div className="space-y-4">
          <Card padding="md" className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Database className="w-4 h-4 text-brand" />
                  <h2 className="text-[14px] font-semibold text-ink">Backend Adapter Status</h2>
                </div>
                <p className="text-[12.5px] text-ink-muted mt-1 leading-relaxed">
                  All modules interact through the typed async repository layer in{' '}
                  <code className="font-mono text-[11.5px] bg-subtle px-1.5 py-0.5 rounded">
                    src/services/api.ts
                  </code>
                  . Set{' '}
                  <code className="font-mono text-[11.5px] bg-subtle px-1.5 py-0.5 rounded">
                    VITE_API_BASE_URL
                  </code>{' '}
                  in <code className="font-mono text-[11.5px] bg-subtle px-1.5 py-0.5 rounded">.env</code> to connect to a live REST server.
                </p>
              </div>
              <Badge tone={apiMode === 'remote' ? 'emerald' : 'indigo'} dot>
                {apiMode === 'remote' ? 'REST Connected' : 'Local Persistence'}
              </Badge>
            </div>
          </Card>

          <Card padding="md" className="space-y-4">
            <div>
              <h2 className="text-[14px] font-semibold text-ink">Backup & Portability</h2>
              <p className="text-[12.5px] text-ink-muted mt-0.5">
                Export or restore the entire workspace (deals, orders, products, invoices, team, settings).
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Button variant="secondary" leftIcon={<Download className="w-3.5 h-3.5" />} onClick={handleExportJson}>
                Export JSON Backup
              </Button>
              <Button variant="secondary" leftIcon={<Upload className="w-3.5 h-3.5" />} onClick={() => fileRef.current?.click()}>
                Import JSON Backup
              </Button>
              <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={handleImportFile} />
            </div>
          </Card>

          <Card padding="md" className="space-y-4 border-rose-200/70 dark:border-rose-500/25">
            <div>
              <h2 className="text-[14px] font-semibold text-ink">Workspace Lifecycle</h2>
              <p className="text-[12.5px] text-ink-muted mt-0.5">
                Restore realistic sample data or wipe all records to test Nexora’s empty states.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Button variant="secondary" leftIcon={<RotateCcw className="w-3.5 h-3.5" />} onClick={() => setConfirmReset(true)}>
                Reset Demo Data
              </Button>
              <Button variant="danger" leftIcon={<Trash2 className="w-3.5 h-3.5" />} onClick={() => setConfirmClear(true)}>
                Clear All Records
              </Button>
            </div>
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Restore demo data?"
        description="This replaces current workspace records with fresh Nexora ERP sample data."
        confirmLabel="Restore Data"
        danger={false}
        onConfirm={resetDemoData}
      />

      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Clear all workspace records?"
        description="All deals, sales orders, products, invoices, and team members will be cleared so you can start fresh."
        confirmLabel="Clear Workspace"
        onConfirm={clearAllData}
      />
    </div>
  );
}
