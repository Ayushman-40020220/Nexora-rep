import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  KanbanSquare,
  Package,
  Plus,
  ReceiptText,
  ShoppingCart,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  cn,
  computeLineItemsTotals,
  formatCurrency,
  formatRelativeTime,
} from '../lib/utils';
import {
  Button,
  Card,
  EmptyState,
  SegmentedControl,
  StatusBadge,
} from '../components/ui/Primitives';
import type { DealStage } from '../types';

type TimeRange = '7D' | '30D' | '90D' | '12M';

const ACCENT_HEX: Record<string, { primary: string; secondary: string }> = {
  cobalt: { primary: '#2563eb', secondary: '#0d9488' },
  emerald: { primary: '#059669', secondary: '#0284c7' },
  violet: { primary: '#7c3aed', secondary: '#ec4899' },
  copper: { primary: '#ea580c', secondary: '#d97706' },
};

const STAGE_ORDER: { id: DealStage; label: string; color: string }[] = [
  { id: 'lead', label: 'Lead', color: '#94a3b8' },
  { id: 'qualified', label: 'Qualified', color: '#0ea5e9' },
  { id: 'proposal', label: 'Proposal', color: '#6366f1' },
  { id: 'negotiation', label: 'Negotiation', color: '#f59e0b' },
  { id: 'won', label: 'Won', color: '#10b981' },
];

function PulseGauge({ score, color }: { score: number; color: string }) {
  const radius = 58;
  const stroke = 10;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative w-[148px] h-[148px] mx-auto flex items-center justify-center">
      <svg viewBox="0 0 148 148" className="w-full h-full -rotate-90">
        <defs>
          <linearGradient id="nexora-pulse-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={color} />
            <stop offset="100%" stopColor="#10b981" />
          </linearGradient>
        </defs>
        <circle
          cx="74"
          cy="74"
          r={radius}
          fill="none"
          stroke="currentColor"
          className="text-subtle"
          strokeWidth={stroke}
        />
        <circle
          cx="74"
          cy="74"
          r={radius}
          fill="none"
          stroke="url(#nexora-pulse-grad)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{
            transition: 'stroke-dashoffset 650ms cubic-bezier(0.16, 1, 0.3, 1)',
            filter: `drop-shadow(0 0 8px ${color}40)`,
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-[32px] font-bold tracking-[-0.04em] text-ink tabular-nums leading-none">
          {clamped}
        </span>
        <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-muted mt-1">
          / 100 index
        </span>
      </div>
    </div>
  );
}

function BentoMetric({
  code,
  label,
  value,
  delta,
  deltaLabel,
  positive = true,
  sparkData,
  sparkColor,
  onClick,
}: {
  code: string;
  label: string;
  value: string;
  delta: string;
  deltaLabel: string;
  positive?: boolean;
  sparkData: { v: number }[];
  sparkColor: string;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="card card-hover p-4 sm:p-5 text-left w-full flex flex-col justify-between group focus-ring overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2">
          <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-subtle text-ink-muted">
            {code}
          </span>
          <span className="text-[12.5px] font-medium text-ink-secondary">{label}</span>
        </span>
        <ArrowUpRight className="w-4 h-4 text-ink-muted opacity-0 -translate-x-1 translate-y-1 group-hover:opacity-100 group-hover:translate-x-0 group-hover:translate-y-0 transition-all" />
      </div>

      <div className="flex items-end justify-between gap-3 mt-4">
        <div className="font-display text-[26px] sm:text-[28px] font-bold tracking-[-0.035em] text-ink tabular-nums leading-none">
          {value}
        </div>

        <div className="w-24 h-10 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={sparkData}>
              <defs>
                <linearGradient id={`nx-sp-${code}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={sparkColor} stopOpacity={0.3} />
                  <stop offset="100%" stopColor={sparkColor} stopOpacity={0} />
                </linearGradient>
              </defs>
              <Area
                type="monotone"
                dataKey="v"
                stroke={sparkColor}
                strokeWidth={2}
                fill={`url(#nx-sp-${code})`}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="flex items-center gap-2 mt-3 pt-3 border-t border-line/70 flex-wrap">
        <span
          className={cn(
            'inline-flex items-center gap-0.5 text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded-md tabular-nums shrink-0',
            positive
              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 text-rose-700 dark:text-rose-300'
          )}
        >
          {positive ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
          {delta}
        </span>
        <span className="text-[12px] text-ink-muted whitespace-nowrap">{deltaLabel}</span>
      </div>
    </button>
  );
}

export function DashboardPage() {
  const { db, setActiveSection, setQuickCreate, theme, accent } = useStore();
  const [range, setRange] = useState<TimeRange>('90D');
  const [hoveredStage, setHoveredStage] = useState<string | null>(null);
  const currency = db.settings.currency;
  const isDark = theme === 'dark';
  const palette = ACCENT_HEX[accent] ?? ACCENT_HEX.cobalt;

  const metrics = useMemo(() => {
    const collectedRevenue = db.invoices
      .filter((i) => i.status === 'paid')
      .reduce((sum, i) => sum + computeLineItemsTotals(i.items, i.taxRate).total, 0);

    const totalBilled = db.invoices.reduce(
      (sum, i) => sum + computeLineItemsTotals(i.items, i.taxRate).total,
      0
    );

    const openPipeline = db.deals
      .filter((d) => d.stage !== 'won' && d.stage !== 'lost')
      .reduce((sum, d) => sum + d.value, 0);

    const weightedPipeline = db.deals
      .filter((d) => d.stage !== 'won' && d.stage !== 'lost')
      .reduce((sum, d) => sum + d.value * (d.probability / 100), 0);

    const wonCount = db.deals.filter((d) => d.stage === 'won').length;
    const lostCount = db.deals.filter((d) => d.stage === 'lost').length;
    const winRate = wonCount + lostCount > 0 ? Math.round((wonCount / (wonCount + lostCount)) * 100) : 70;

    const pendingInvoices = db.invoices.filter((i) => i.status === 'sent' || i.status === 'overdue');
    const pendingAmount = pendingInvoices.reduce(
      (sum, i) => sum + computeLineItemsTotals(i.items, i.taxRate).total,
      0
    );
    const overdueInvoices = db.invoices.filter((i) => i.status === 'overdue');
    const lowStockProducts = db.products.filter((p) => p.quantity <= p.reorderPoint);
    const inventoryValue = db.products.reduce((sum, p) => sum + p.quantity * p.unitPrice, 0);

    const collectionRate = totalBilled > 0 ? Math.round((collectedRevenue / totalBilled) * 100) : 0;
    const stockHealth =
      db.products.length > 0
        ? Math.round(((db.products.length - lowStockProducts.length) / db.products.length) * 100)
        : 100;

    const pulseScore = Math.round(collectionRate * 0.4 + stockHealth * 0.3 + winRate * 0.3);

    return {
      collectedRevenue,
      totalBilled,
      openPipeline,
      weightedPipeline,
      winRate,
      collectionRate,
      stockHealth,
      pulseScore,
      pendingCount: pendingInvoices.length,
      pendingAmount,
      overdueInvoices,
      lowStockProducts,
      inventoryValue,
    };
  }, [db]);

  const revenueSeries = useMemo(() => {
    const base = Math.max(metrics.collectedRevenue, 20000);
    const scale = range === '7D' ? 0.14 : range === '30D' ? 0.35 : range === '90D' ? 0.72 : 1;
    const labelsMap: Record<TimeRange, string[]> = {
      '7D': ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      '30D': ['W1', 'W2', 'W3', 'W4', 'W5', 'W6'],
      '90D': ['Oct W1', 'Oct W3', 'Nov W1', 'Nov W3', 'Dec W1', 'Dec W3'],
      '12M': ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    };
    const weights = [0.58, 0.72, 0.66, 0.84, 0.79, 0.94, 0.88, 1.02, 0.96, 1.12, 1.05, 1.24];
    const labels = labelsMap[range];
    return labels.map((label, idx) => {
      const w = weights[idx % weights.length];
      const invoiced = Math.round((base / labels.length) * w * (1.28 * scale + 0.5));
      const collected = Math.round(invoiced * (0.76 + (idx % 3) * 0.05));
      return { label, invoiced, collected };
    });
  }, [metrics.collectedRevenue, range]);

  const stageSeries = useMemo(() => {
    const items = STAGE_ORDER.map((st) => {
      const deals = db.deals.filter((d) => d.stage === st.id);
      return {
        stage: st.label,
        value: deals.reduce((s, d) => s + d.value, 0),
        count: deals.length,
        color: st.color,
      };
    });
    const total = items.reduce((s, i) => s + i.value, 0);
    return { items, total };
  }, [db.deals]);

  const invoiceBreakdown = useMemo(() => {
    const groups: { name: string; value: number; color: string }[] = [
      { name: 'Paid', value: 0, color: '#10b981' },
      { name: 'Sent', value: 0, color: palette.primary },
      { name: 'Overdue', value: 0, color: '#f43f5e' },
      { name: 'Draft', value: 0, color: '#94a3b8' },
    ];
    db.invoices.forEach((inv) => {
      const tot = computeLineItemsTotals(inv.items, inv.taxRate).total;
      const g = groups.find((x) => x.name.toLowerCase() === inv.status);
      if (g) g.value += tot;
    });
    return groups.filter((g) => g.value > 0);
  }, [db.invoices, palette.primary]);

  const isCompletelyEmpty =
    db.deals.length === 0 &&
    db.orders.length === 0 &&
    db.products.length === 0 &&
    db.invoices.length === 0;

  const tickColor = isDark ? '#7f8da3' : '#667085';

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Compact Editorial Greeting Strip */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 px-0.5">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-medium uppercase tracking-[0.08em] text-brand-ink mb-1">
            <Sparkles className="w-3 h-3" />
            <span>Executive Briefing</span>
          </div>
          <h1 className="font-display text-[24px] sm:text-[28px] font-bold tracking-[-0.035em] text-ink leading-tight">
            Good evening, {db.team[0]?.name.split(' ')[0] ?? 'Operator'}
          </h1>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="secondary"
            onClick={() => setActiveSection('analytics')}
            rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
          >
            Deep Analytics
          </Button>
          <Button
            variant="primary"
            leftIcon={<Plus className="w-3.5 h-3.5" />}
            onClick={() => {
              setActiveSection('crm');
              setQuickCreate('deal');
            }}
          >
            New Deal
          </Button>
        </div>
      </div>

      {isCompletelyEmpty ? (
        <EmptyState
          icon={<TrendingUp className="w-5 h-5" />}
          title="Your Nexora command center is blank"
          description="Create your first deal, product SKU, or invoice to ignite live pulse telemetry, pipeline ribbons, and revenue analytics."
          action={
            <Button
              variant="primary"
              leftIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => {
                setActiveSection('crm');
                setQuickCreate('deal');
              }}
            >
              Create First Deal
            </Button>
          }
          secondaryAction={
            <Button variant="secondary" onClick={() => setActiveSection('settings')}>
              Restore Demo Data
            </Button>
          }
        />
      ) : (
        <>
          {/* HERO ASYMMETRIC BENTO ROW */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            {/* Hero Revenue Command Card (8 cols) */}
            <div className="xl:col-span-8 card hero-surface p-5 sm:p-6 overflow-hidden flex flex-col justify-between">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-ink-muted">
                      Collected Cashflow
                    </span>
                    <span className="inline-flex items-center gap-0.5 font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                      <ArrowUpRight className="w-3 h-3" /> +18.4%
                    </span>
                  </div>
                  <div className="font-display text-[36px] sm:text-[42px] font-extrabold tracking-[-0.045em] text-ink tabular-nums leading-none mt-2">
                    {formatCurrency(metrics.collectedRevenue, currency)}
                  </div>
                  <p className="text-[12.5px] text-ink-muted mt-1.5">
                    of <span className="font-medium text-ink tabular-nums">{formatCurrency(metrics.totalBilled, currency)}</span> total invoiced ·{' '}
                    <span className="font-mono text-brand-ink">{metrics.collectionRate}%</span> settled
                  </p>
                </div>

                <SegmentedControl<TimeRange>
                  value={range}
                  onChange={setRange}
                  options={[
                    { value: '7D', label: '7D' },
                    { value: '30D', label: '30D' },
                    { value: '90D', label: '90D' },
                    { value: '12M', label: '12M' },
                  ]}
                />
              </div>

              <div className="h-[220px] sm:h-[238px] w-full mt-5">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={revenueSeries} margin={{ top: 8, right: 20, left: -12, bottom: 0 }}>
                    <defs>
                      <linearGradient id="nxHeroA" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={palette.primary} stopOpacity={0.28} />
                        <stop offset="100%" stopColor={palette.primary} stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="nxHeroB" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={palette.secondary} stopOpacity={0.22} />
                        <stop offset="100%" stopColor={palette.secondary} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: tickColor, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: tickColor, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                      tickFormatter={(v) => formatCurrency(v, currency, true)}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? '#151b27' : '#ffffff',
                        borderColor: isDark ? 'rgba(148,163,184,0.22)' : 'rgba(13,17,23,0.12)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        boxShadow: '0 14px 32px -8px rgba(2,6,23,0.2)',
                        color: isDark ? '#f4f6fb' : '#0d1117',
                      }}
                      formatter={(value: number, name: string) => [
                        formatCurrency(value, currency),
                        name === 'invoiced' ? 'Invoiced' : 'Collected',
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey="invoiced"
                      stroke={palette.primary}
                      strokeWidth={2.25}
                      fill="url(#nxHeroA)"
                    />
                    <Area
                      type="monotone"
                      dataKey="collected"
                      stroke={palette.secondary}
                      strokeWidth={2.25}
                      fill="url(#nxHeroB)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* Subtle Live Insight Ticker */}
              <div className="mt-4 pt-3 border-t border-line/70 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <div className="flex items-center gap-4 text-ink-secondary">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-1 rounded-full" style={{ backgroundColor: palette.primary }} />
                    Invoiced
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-1 rounded-full" style={{ backgroundColor: palette.secondary }} />
                    Collected
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {metrics.overdueInvoices.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveSection('invoices')}
                      className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:bg-rose-500/20 transition-colors"
                    >
                      {metrics.overdueInvoices.length} overdue invoice{metrics.overdueInvoices.length === 1 ? '' : 's'} →
                    </button>
                  )}
                  {metrics.lowStockProducts.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveSection('inventory')}
                      className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-amber-500/12 text-amber-800 dark:text-amber-300 hover:bg-amber-500/20 transition-colors"
                    >
                      {metrics.lowStockProducts.length} stock alert{metrics.lowStockProducts.length === 1 ? '' : 's'} →
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Operational Pulse Score Card (4 cols) */}
            <Card className="xl:col-span-4 p-5 sm:p-6 flex flex-col justify-between">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                    System Telemetry
                  </span>
                  <h2 className="font-display text-[17px] font-bold tracking-[-0.02em] text-ink mt-0.5">
                    Nexora Pulse Score
                  </h2>
                </div>
                <span className="beacon-dot mt-1.5" />
              </div>

              <div className="my-4">
                <PulseGauge score={metrics.pulseScore} color={palette.primary} />
              </div>

              <div className="space-y-3 pt-3 border-t border-line/70">
                {[
                  { label: 'Cash Collection', val: metrics.collectionRate, color: '#10b981' },
                  { label: 'Stock Resilience', val: metrics.stockHealth, color: palette.primary },
                  { label: 'Deal Win Rate', val: metrics.winRate, color: '#f59e0b' },
                ].map((bar) => (
                  <div key={bar.label} className="space-y-1">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="text-ink-secondary font-medium">{bar.label}</span>
                      <span className="font-mono font-semibold text-ink tabular-nums">{bar.val}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-subtle overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${bar.val}%`, backgroundColor: bar.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* 3 INDEXED ARCHITECTURAL METRIC TILES */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <BentoMetric
              code="01"
              label="Open Pipeline"
              value={formatCurrency(metrics.openPipeline, currency, true)}
              delta={formatCurrency(metrics.weightedPipeline, currency, true)}
              deltaLabel="weighted forecast"
              positive
              sparkColor={palette.primary}
              sparkData={[{ v: 26 }, { v: 32 }, { v: 29 }, { v: 42 }, { v: 47 }, { v: 45 }, { v: 58 }]}
              onClick={() => setActiveSection('crm')}
            />
            <BentoMetric
              code="02"
              label="Receivables Due"
              value={formatCurrency(metrics.pendingAmount, currency, true)}
              delta={`${metrics.overdueInvoices.length} overdue`}
              deltaLabel={`${metrics.pendingCount} unpaid invoices`}
              positive={metrics.overdueInvoices.length === 0}
              sparkColor={metrics.overdueInvoices.length > 0 ? '#f43f5e' : '#0ea5e9'}
              sparkData={[{ v: 44 }, { v: 41 }, { v: 48 }, { v: 36 }, { v: 34 }, { v: 38 }, { v: 30 }]}
              onClick={() => setActiveSection('invoices')}
            />
            <BentoMetric
              code="03"
              label="Inventory Valuation"
              value={formatCurrency(metrics.inventoryValue, currency, true)}
              delta={`${metrics.lowStockProducts.length} low SKU`}
              deltaLabel={`across ${db.products.length} products`}
              positive={metrics.lowStockProducts.length === 0}
              sparkColor="#f59e0b"
              sparkData={[{ v: 22 }, { v: 29 }, { v: 27 }, { v: 33 }, { v: 31 }, { v: 39 }, { v: 37 }]}
              onClick={() => setActiveSection('inventory')}
            />
          </div>

          {/* SIGNATURE PROPORTIONAL PIPELINE FLOW RIBBON */}
          <Card className="p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3.5">
              <div>
                <h2 className="font-display text-[15px] font-bold tracking-[-0.02em] text-ink">
                  Pipeline Velocity Ribbon
                </h2>
                <p className="text-[12px] text-ink-muted mt-0.5">
                  Proportional deal value across stages — click to jump into Kanban board
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSection('crm')}
                className="text-[12px] font-semibold text-brand-ink hover:underline inline-flex items-center gap-1 shrink-0"
              >
                Open Board <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {stageSeries.total === 0 ? (
              <div className="py-5 text-center text-[12.5px] text-ink-muted">
                Add deals to visualize stage flow.
              </div>
            ) : (
              <>
                <div className="h-3.5 w-full rounded-full bg-subtle p-0.5 flex gap-0.5 overflow-hidden">
                  {stageSeries.items
                    .filter((s) => s.value > 0)
                    .map((seg) => {
                      const pct = (seg.value / stageSeries.total) * 100;
                      const active = hoveredStage === seg.stage;
                      return (
                        <button
                          key={seg.stage}
                          type="button"
                          onMouseEnter={() => setHoveredStage(seg.stage)}
                          onMouseLeave={() => setHoveredStage(null)}
                          onClick={() => setActiveSection('crm')}
                          title={`${seg.stage}: ${formatCurrency(seg.value, currency)}`}
                          className={cn(
                            'h-full rounded-full transition-all duration-200',
                            hoveredStage && !active && 'opacity-40'
                          )}
                          style={{ width: `${Math.max(4, pct)}%`, backgroundColor: seg.color }}
                        />
                      );
                    })}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 mt-4">
                  {stageSeries.items.map((seg) => {
                    const pct = stageSeries.total > 0 ? Math.round((seg.value / stageSeries.total) * 100) : 0;
                    const active = hoveredStage === seg.stage;
                    return (
                      <button
                        key={seg.stage}
                        type="button"
                        onMouseEnter={() => setHoveredStage(seg.stage)}
                        onMouseLeave={() => setHoveredStage(null)}
                        onClick={() => setActiveSection('crm')}
                        className={cn(
                          'p-2.5 rounded-xl border text-left transition-all',
                          active
                            ? 'border-line-strong bg-subtle/70'
                            : 'border-line/70 hover:border-line-strong hover:bg-hover/60'
                        )}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-ink-secondary">
                            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: seg.color }} />
                            {seg.stage}
                          </span>
                          <span className="font-mono text-[10.5px] text-ink-muted">{seg.count}</span>
                        </div>
                        <div className="font-display text-[15px] font-bold text-ink tabular-nums mt-1">
                          {formatCurrency(seg.value, currency, true)}
                        </div>
                        <div className="font-mono text-[10.5px] text-ink-muted mt-0.5">{pct}% share</div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </Card>

          {/* LOWER TRIO: Billing Mix + Attention Queue + Signal Timeline */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card className="p-5 flex flex-col">
              <div className="mb-2">
                <h2 className="font-display text-[14.5px] font-bold text-ink">Billing Status Mix</h2>
                <p className="text-[12px] text-ink-muted mt-0.5">Distribution by invoice value</p>
              </div>
              {invoiceBreakdown.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-[12.5px] text-ink-muted">
                  No invoice data yet
                </div>
              ) : (
                <div className="flex-1 flex flex-col justify-between">
                  <div className="h-[175px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={invoiceBreakdown}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={52}
                          outerRadius={76}
                          paddingAngle={3}
                          stroke="none"
                        >
                          {invoiceBreakdown.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            backgroundColor: isDark ? '#151b27' : '#ffffff',
                            borderColor: isDark ? 'rgba(148,163,184,0.22)' : 'rgba(13,17,23,0.12)',
                            borderRadius: '10px',
                            fontSize: '12px',
                          }}
                          formatter={(val: number) => formatCurrency(val, currency)}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-2 pt-2.5 border-t border-line/70">
                    {invoiceBreakdown.map((item) => (
                      <div key={item.name} className="flex items-center justify-between text-[12.5px]">
                        <span className="flex items-center gap-2 text-ink-secondary">
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                          {item.name}
                        </span>
                        <span className="font-mono font-semibold text-ink tabular-nums">
                          {formatCurrency(item.value, currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>

            <Card className="p-5 flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="font-display text-[14.5px] font-bold text-ink">Action Queue</h2>
                  <p className="text-[12px] text-ink-muted mt-0.5">Priority operational alerts</p>
                </div>
                <AlertTriangle className="w-4 h-4 text-amber-500" />
              </div>

              <div className="space-y-2 flex-1">
                {metrics.overdueInvoices.length === 0 && metrics.lowStockProducts.length === 0 ? (
                  <div className="h-full min-h-[160px] flex flex-col items-center justify-center text-center">
                    <CheckCircle2 className="w-7 h-7 text-emerald-500 mb-2" />
                    <p className="text-[13px] font-semibold text-ink">All clear across systems</p>
                    <p className="text-[12px] text-ink-muted mt-0.5">Zero overdue invoices or reorder flags.</p>
                  </div>
                ) : (
                  <>
                    {metrics.overdueInvoices.slice(0, 2).map((inv) => (
                      <button
                        key={inv.id}
                        type="button"
                        onClick={() => setActiveSection('invoices')}
                        className="w-full p-2.5 rounded-xl border border-line hover:border-rose-400/50 bg-subtle/45 hover:bg-hover transition-colors flex items-center justify-between gap-2 text-left"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[12px] font-semibold text-ink font-mono">
                              {inv.invoiceNumber}
                            </span>
                            <StatusBadge status="overdue" />
                          </div>
                          <div className="text-[12px] text-ink-muted truncate mt-0.5">
                            {inv.customerName}
                          </div>
                        </div>
                        <span className="text-[12.5px] font-mono font-semibold text-ink tabular-nums shrink-0">
                          {formatCurrency(computeLineItemsTotals(inv.items, inv.taxRate).total, currency)}
                        </span>
                      </button>
                    ))}
                    {metrics.lowStockProducts.slice(0, 3).map((prod) => (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => setActiveSection('inventory')}
                        className="w-full p-2.5 rounded-xl border border-line hover:border-amber-400/50 bg-subtle/45 hover:bg-hover transition-colors flex items-center justify-between gap-2 text-left"
                      >
                        <div className="min-w-0">
                          <div className="text-[12.5px] font-medium text-ink truncate">{prod.name}</div>
                          <div className="text-[11px] text-ink-muted font-mono mt-0.5">
                            {prod.sku} · min {prod.reorderPoint}
                          </div>
                        </div>
                        <StatusBadge status={prod.quantity === 0 ? 'Out of Stock' : 'Low Stock'} />
                      </button>
                    ))}
                  </>
                )}
              </div>
            </Card>

            <Card className="p-5 flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="font-display text-[14.5px] font-bold text-ink">Signal Timeline</h2>
                  <p className="text-[12px] text-ink-muted mt-0.5">Recent live mutations</p>
                </div>
                <Clock className="w-4 h-4 text-ink-muted" />
              </div>

              <div className="relative space-y-3.5 flex-1 before:absolute before:left-[13px] before:top-2 before:bottom-2 before:w-px before:bg-line">
                {db.activities.slice(0, 5).map((act) => {
                  const iconColor =
                    act.type === 'invoice'
                      ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                      : act.type === 'inventory'
                      ? 'bg-amber-500/12 text-amber-600 dark:text-amber-400'
                      : act.type === 'order'
                      ? 'bg-sky-500/12 text-sky-600 dark:text-sky-400'
                      : 'bg-brand-soft text-brand-ink';

                  return (
                    <div key={act.id} className="relative flex items-start gap-3 pl-0.5">
                      <span
                        className={cn(
                          'relative z-10 w-6 h-6 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ring-4 ring-surface',
                          iconColor
                        )}
                      >
                        {act.type === 'order' ? (
                          <ShoppingCart className="w-3 h-3" />
                        ) : act.type === 'inventory' ? (
                          <Package className="w-3 h-3" />
                        ) : act.type === 'invoice' ? (
                          <ReceiptText className="w-3 h-3" />
                        ) : (
                          <KanbanSquare className="w-3 h-3" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-[12.5px] font-semibold text-ink truncate">
                            {act.title}
                          </span>
                          <span className="font-mono text-[10.5px] text-ink-muted shrink-0 tabular-nums">
                            {formatRelativeTime(act.timestamp)}
                          </span>
                        </div>
                        <p className="text-[12px] text-ink-muted truncate">{act.description}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
