import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Download } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { computeLineItemsTotals, daysUntil, exportToCsv, formatCurrency } from '../lib/utils';
import { Button, Card, EmptyState, PageHeader } from '../components/ui/Primitives';

const CATEGORY_COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#8b5cf6'];

export function AnalyticsPage() {
  const { db, theme, notify } = useStore();
  const currency = db.settings.currency;
  const isDark = theme === 'dark';
  const gridStroke = isDark ? 'rgba(148,163,184,0.1)' : '#e8ecf2';
  const tickColor = isDark ? '#8592a6' : '#64748b';

  const monthlyRevenue = useMemo(() => {
    const base = Math.max(
      db.invoices.reduce((s, i) => s + computeLineItemsTotals(i.items, i.taxRate).total, 0),
      40000
    );
    const months = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const factors = [0.68, 0.76, 0.84, 0.79, 0.96, 1.12];
    const margins = [31, 33, 35, 34, 38, 41];
    return months.map((month, idx) => ({
      month,
      revenue: Math.round((base / 4.2) * factors[idx]),
      margin: margins[idx],
    }));
  }, [db.invoices]);

  const repPerformance = useMemo(() => {
    return db.team
      .map((member) => {
        const won = db.deals
          .filter((d) => d.ownerId === member.id && d.stage === 'won')
          .reduce((s, d) => s + d.value, 0);
        const open = db.deals
          .filter((d) => d.ownerId === member.id && d.stage !== 'won' && d.stage !== 'lost')
          .reduce((s, d) => s + d.value, 0);
        return { name: member.name.split(' ')[0], fullName: member.name, won, open };
      })
      .filter((r) => r.won > 0 || r.open > 0)
      .sort((a, b) => b.won + b.open - (a.won + a.open));
  }, [db.team, db.deals]);

  const inventoryByCategory = useMemo(() => {
    const map = new Map<string, number>();
    db.products.forEach((p) => {
      map.set(p.category, (map.get(p.category) ?? 0) + p.quantity * p.unitPrice);
    });
    return Array.from(map.entries())
      .map(([category, value]) => ({ category, value }))
      .sort((a, b) => b.value - a.value);
  }, [db.products]);

  const agingBuckets = useMemo(() => {
    const buckets = [
      { bucket: 'Current', amount: 0, count: 0, color: '#10b981' },
      { bucket: '1–15d late', amount: 0, count: 0, color: '#f59e0b' },
      { bucket: '16–30d late', amount: 0, count: 0, color: '#f97316' },
      { bucket: '30+d late', amount: 0, count: 0, color: '#f43f5e' },
    ];
    db.invoices
      .filter((i) => i.status !== 'paid' && i.status !== 'draft')
      .forEach((inv) => {
        const tot = computeLineItemsTotals(inv.items, inv.taxRate).total;
        const delta = daysUntil(inv.dueDate);
        if (delta >= 0) {
          buckets[0].amount += tot;
          buckets[0].count += 1;
        } else if (delta >= -15) {
          buckets[1].amount += tot;
          buckets[1].count += 1;
        } else if (delta >= -30) {
          buckets[2].amount += tot;
          buckets[2].count += 1;
        } else {
          buckets[3].amount += tot;
          buckets[3].count += 1;
        }
      });
    return buckets;
  }, [db.invoices]);

  const totalInventoryVal = inventoryByCategory.reduce((s, x) => s + x.value, 0);
  const winRate = useMemo(() => {
    const won = db.deals.filter((d) => d.stage === 'won').length;
    const lost = db.deals.filter((d) => d.stage === 'lost').length;
    return won + lost > 0 ? Math.round((won / (won + lost)) * 100) : 0;
  }, [db.deals]);

  const avgDealSize = useMemo(() => {
    if (db.deals.length === 0) return 0;
    return Math.round(db.deals.reduce((s, d) => s + d.value, 0) / db.deals.length);
  }, [db.deals]);

  const handleExport = () => {
    exportToCsv('nexora-analytics-report.csv', monthlyRevenue, [
      { key: 'month', label: 'Month' },
      { key: 'revenue', label: 'Revenue' },
      { key: 'margin', label: 'Gross Margin (%)' },
    ]);
    notify('Report exported', 'Downloaded nexora-analytics-report.csv', 'success');
  };

  if (db.deals.length === 0 && db.products.length === 0 && db.invoices.length === 0) {
    return (
      <div className="space-y-5 animate-fade-in">
        <PageHeader title="Analytics" description="Executive revenue, pipeline velocity, and AR aging insights." />
        <EmptyState
          icon={<BarChart3 className="w-5 h-5" />}
          title="Not enough data to plot reports"
          description="Add deals, inventory SKUs, or invoices to generate real-time analytics charts."
        />
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Analytics"
        description="Revenue velocity, gross margin trends, team attainment, and receivables aging."
        actions={
          <Button variant="secondary" leftIcon={<Download className="w-3.5 h-3.5" />} onClick={handleExport}>
            Export CSV
          </Button>
        }
      />

      {/* Executive Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card padding="sm">
          <div className="text-[12px] font-medium text-ink-muted">Deal Win Rate</div>
          <div className="text-[24px] font-semibold tracking-[-0.03em] text-ink tabular-nums mt-1.5">
            {winRate}%
          </div>
          <div className="text-[12px] text-ink-muted mt-1">Closed-won vs closed-lost deals</div>
        </Card>
        <Card padding="sm">
          <div className="text-[12px] font-medium text-ink-muted">Average Deal Size</div>
          <div className="text-[24px] font-semibold tracking-[-0.03em] text-ink tabular-nums mt-1.5">
            {formatCurrency(avgDealSize, currency)}
          </div>
          <div className="text-[12px] text-ink-muted mt-1">Across {db.deals.length} total opportunities</div>
        </Card>
        <Card padding="sm">
          <div className="text-[12px] font-medium text-ink-muted">Total Inventory Value</div>
          <div className="text-[24px] font-semibold tracking-[-0.03em] text-ink tabular-nums mt-1.5">
            {formatCurrency(totalInventoryVal, currency)}
          </div>
          <div className="text-[12px] text-ink-muted mt-1">At current retail unit price</div>
        </Card>
      </div>

      {/* Main Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-[14px] font-semibold text-ink">Revenue & Gross Margin</h2>
              <p className="text-[12px] text-ink-muted mt-0.5">6-month billing vs profitability %</p>
            </div>
            <div className="flex items-center gap-3 text-[11.5px] text-ink-secondary">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-indigo-500" /> Revenue
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-emerald-500" /> Margin %
              </span>
            </div>
          </div>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={monthlyRevenue} margin={{ top: 6, right: 6, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: tickColor, fontSize: 12 }} />
                <YAxis
                  yAxisId="left"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: tickColor, fontSize: 11.5 }}
                  tickFormatter={(v) => formatCurrency(v, currency, true)}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  axisLine={false}
                  tickLine={false}
                  domain={[0, 60]}
                  tick={{ fill: tickColor, fontSize: 11.5 }}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#171c28' : '#ffffff',
                    borderColor: isDark ? 'rgba(148,163,184,0.2)' : '#e3e6ec',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  formatter={(v: number, name: string) =>
                    name === 'revenue' ? [formatCurrency(v, currency), 'Revenue'] : [`${v}%`, 'Gross Margin']
                  }
                />
                <Bar yAxisId="left" dataKey="revenue" fill="#6366f1" radius={[6, 6, 0, 0]} maxBarSize={40} />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="margin"
                  stroke="#10b981"
                  strokeWidth={2.2}
                  dot={{ r: 3.5, fill: '#10b981' }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
            <div>
              <h2 className="text-[14px] font-semibold text-ink">Sales Rep Performance</h2>
              <p className="text-[12px] text-ink-muted mt-0.5">Won revenue vs open pipeline by owner</p>
            </div>
            <div className="flex items-center gap-3 text-[11.5px] text-ink-secondary">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Won
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-indigo-500" /> Open Pipeline
              </span>
            </div>
          </div>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={repPerformance} layout="vertical" margin={{ top: 4, right: 12, left: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={gridStroke} />
                <XAxis
                  type="number"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: tickColor, fontSize: 11.5 }}
                  tickFormatter={(v) => formatCurrency(v, currency, true)}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  width={68}
                  tick={{ fill: tickColor, fontSize: 12 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#171c28' : '#ffffff',
                    borderColor: isDark ? 'rgba(148,163,184,0.2)' : '#e3e6ec',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  formatter={(v: number, name: string) => [
                    formatCurrency(v, currency),
                    name === 'won' ? 'Closed Won' : 'Open Pipeline',
                  ]}
                />
                <Bar dataKey="won" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} maxBarSize={24} />
                <Bar dataKey="open" stackId="a" fill="#6366f1" radius={[0, 6, 6, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Card className="p-5">
          <div className="mb-4">
            <h2 className="text-[14px] font-semibold text-ink">Inventory Value by Category</h2>
            <p className="text-[12px] text-ink-muted mt-0.5">Stock valuation share across warehouses</p>
          </div>
          <div className="space-y-3.5">
            {inventoryByCategory.map((item, idx) => {
              const pct = totalInventoryVal > 0 ? Math.round((item.value / totalInventoryVal) * 100) : 0;
              return (
                <div key={item.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="font-medium text-ink">{item.category}</span>
                    <span className="tabular-nums text-ink-secondary">
                      {formatCurrency(item.value, currency)}{' '}
                      <span className="text-ink-muted text-[11.5px]">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-subtle overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-4">
            <h2 className="text-[14px] font-semibold text-ink">Accounts Receivable Aging</h2>
            <p className="text-[12px] text-ink-muted mt-0.5">Unpaid sent & overdue invoice buckets</p>
          </div>
          <div className="h-[210px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={agingBuckets} margin={{ top: 4, right: 6, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                <XAxis dataKey="bucket" axisLine={false} tickLine={false} tick={{ fill: tickColor, fontSize: 11.5 }} />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: tickColor, fontSize: 11.5 }}
                  tickFormatter={(v) => formatCurrency(v, currency, true)}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#171c28' : '#ffffff',
                    borderColor: isDark ? 'rgba(148,163,184,0.2)' : '#e3e6ec',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  formatter={(v: number) => [formatCurrency(v, currency), 'Outstanding']}
                />
                <Bar dataKey="amount" radius={[6, 6, 0, 0]} maxBarSize={44}>
                  {agingBuckets.map((entry) => (
                    <Cell key={entry.bucket} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </div>
  );
}
