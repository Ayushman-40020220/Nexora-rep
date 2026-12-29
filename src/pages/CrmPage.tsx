import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Calendar,
  Download,
  KanbanSquare,
  List,
  Mail,
  MessageSquarePlus,
  Plus,
  Trash2,
  Edit3,
  Building2,
  User,
} from 'lucide-react';
import type { Deal, DealStage, Priority } from '../types';
import { useStore } from '../context/StoreContext';
import {
  cn,
  exportToCsv,
  formatCurrency,
  formatDate,
  formatRelativeTime,
  toInputDate,
} from '../lib/utils';
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  PageHeader,
  SearchInput,
  SegmentedControl,
  StatusBadge,
} from '../components/ui/Primitives';
import { ConfirmDialog, Drawer, Modal } from '../components/ui/Overlays';
import { DataTable, type Column } from '../components/ui/DataTable';

const STAGES: { id: DealStage; label: string; dot: string; accent: string }[] = [
  { id: 'lead', label: 'Lead', dot: 'bg-slate-400', accent: 'border-t-slate-400' },
  { id: 'qualified', label: 'Qualified', dot: 'bg-sky-500', accent: 'border-t-sky-500' },
  { id: 'proposal', label: 'Proposal', dot: 'bg-indigo-500', accent: 'border-t-indigo-500' },
  { id: 'negotiation', label: 'Negotiation', dot: 'bg-amber-500', accent: 'border-t-amber-500' },
  { id: 'won', label: 'Won', dot: 'bg-emerald-500', accent: 'border-t-emerald-500' },
  { id: 'lost', label: 'Lost', dot: 'bg-rose-500', accent: 'border-t-rose-500' },
];

export function CrmPage() {
  const {
    db,
    quickCreate,
    setQuickCreate,
    saveDeal,
    updateDealStage,
    addDealNote,
    deleteDeals,
    convertDealToOrder,
    setActiveSection,
    notify,
  } = useStore();

  const currency = db.settings.currency;
  const [view, setView] = useState<'kanban' | 'table'>('kanban');
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<'all' | DealStage>('all');
  const [ownerFilter, setOwnerFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | Priority>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<DealStage | null>(null);

  const [activeDealId, setActiveDealId] = useState<string | null>(null);
  const [noteInput, setNoteInput] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingDeal, setEditingDeal] = useState<Deal | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string[] | null>(null);

  const [form, setForm] = useState({
    title: '',
    company: '',
    contactName: '',
    contactEmail: '',
    value: '',
    stage: 'lead' as DealStage,
    probability: '25',
    priority: 'medium' as Priority,
    ownerId: db.team[0]?.id ?? 'tm_1',
    expectedCloseDate: toInputDate(30),
    source: 'Inbound' as Deal['source'],
  });
  const [formError, setFormError] = useState('');

  const activeDeal = useMemo(
    () => db.deals.find((d) => d.id === activeDealId) ?? null,
    [db.deals, activeDealId]
  );

  const openCreateModal = (initialStage: DealStage = 'lead') => {
    setEditingDeal(null);
    setForm({
      title: '',
      company: '',
      contactName: '',
      contactEmail: '',
      value: '',
      stage: initialStage,
      probability: initialStage === 'won' ? '100' : initialStage === 'negotiation' ? '80' : '25',
      priority: 'medium',
      ownerId: db.team[0]?.id ?? '',
      expectedCloseDate: toInputDate(30),
      source: 'Inbound',
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (deal: Deal) => {
    setEditingDeal(deal);
    setForm({
      title: deal.title,
      company: deal.company,
      contactName: deal.contactName,
      contactEmail: deal.contactEmail,
      value: String(deal.value),
      stage: deal.stage,
      probability: String(deal.probability),
      priority: deal.priority,
      ownerId: deal.ownerId,
      expectedCloseDate: deal.expectedCloseDate,
      source: deal.source,
    });
    setFormError('');
    setModalOpen(true);
  };

  useEffect(() => {
    if (quickCreate === 'deal') {
      openCreateModal();
      setQuickCreate(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quickCreate]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.deals.filter((d) => {
      if (stageFilter !== 'all' && d.stage !== stageFilter) return false;
      if (ownerFilter !== 'all' && d.ownerId !== ownerFilter) return false;
      if (priorityFilter !== 'all' && d.priority !== priorityFilter) return false;
      if (q) {
        return (
          d.title.toLowerCase().includes(q) ||
          d.company.toLowerCase().includes(q) ||
          d.contactName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [db.deals, search, stageFilter, ownerFilter, priorityFilter]);

  const summary = useMemo(() => {
    const open = filtered.filter((d) => d.stage !== 'won' && d.stage !== 'lost');
    return {
      totalOpen: open.reduce((s, d) => s + d.value, 0),
      weighted: open.reduce((s, d) => s + d.value * (d.probability / 100), 0),
      won: filtered.filter((d) => d.stage === 'won').reduce((s, d) => s + d.value, 0),
      count: filtered.length,
    };
  }, [filtered]);

  const getOwner = (ownerId: string) => db.team.find((m) => m.id === ownerId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.company.trim()) {
      setFormError('Deal title and company name are required.');
      return;
    }
    const val = Number(form.value);
    if (!Number.isFinite(val) || val < 0) {
      setFormError('Please enter a valid positive deal value.');
      return;
    }
    saveDeal({
      id: editingDeal?.id,
      title: form.title.trim(),
      company: form.company.trim(),
      contactName: form.contactName.trim() || 'Primary Contact',
      contactEmail: form.contactEmail.trim() || 'contact@company.com',
      value: val,
      stage: form.stage,
      probability: Math.min(100, Math.max(0, Number(form.probability) || 0)),
      priority: form.priority,
      ownerId: form.ownerId,
      expectedCloseDate: form.expectedCloseDate,
      source: form.source,
    });
    setModalOpen(false);
  };

  const handleDrop = (stage: DealStage) => {
    if (draggingId) {
      updateDealStage(draggingId, stage);
    }
    setDraggingId(null);
    setDragOverStage(null);
  };

  const clearFilters = () => {
    setSearch('');
    setStageFilter('all');
    setOwnerFilter('all');
    setPriorityFilter('all');
  };

  const handleExport = () => {
    exportToCsv('nexora-crm-deals.csv', filtered as unknown as Record<string, unknown>[], [
      { key: 'title', label: 'Deal Title' },
      { key: 'company', label: 'Company' },
      { key: 'contactName', label: 'Contact' },
      { key: 'contactEmail', label: 'Email' },
      { key: 'value', label: 'Value' },
      { key: 'stage', label: 'Stage' },
      { key: 'probability', label: 'Probability %' },
      { key: 'priority', label: 'Priority' },
      { key: 'expectedCloseDate', label: 'Close Date' },
    ]);
    notify('CRM exported', `${filtered.length} deals saved to CSV`, 'success');
  };

  const columns: Column<Deal>[] = [
    {
      id: 'deal',
      header: 'Deal / Account',
      sortable: true,
      accessor: (d) => d.title,
      cell: (d) => (
        <div className="min-w-0">
          <div className="font-medium text-ink truncate max-w-[240px]">{d.title}</div>
          <div className="text-[11.5px] text-ink-muted truncate">{d.company}</div>
        </div>
      ),
    },
    {
      id: 'stage',
      header: 'Stage',
      sortable: true,
      accessor: (d) => d.stage,
      cell: (d) => <StatusBadge status={d.stage} />,
    },
    {
      id: 'value',
      header: 'Value',
      sortable: true,
      align: 'right',
      accessor: (d) => d.value,
      cell: (d) => <span className="font-semibold tabular-nums">{formatCurrency(d.value, currency)}</span>,
    },
    {
      id: 'probability',
      header: 'Prob.',
      sortable: true,
      align: 'right',
      accessor: (d) => d.probability,
      cell: (d) => <span className="tabular-nums text-ink-secondary">{d.probability}%</span>,
    },
    {
      id: 'priority',
      header: 'Priority',
      sortable: true,
      accessor: (d) => d.priority,
      cell: (d) => <StatusBadge status={d.priority} />,
    },
    {
      id: 'owner',
      header: 'Owner',
      cell: (d) => {
        const o = getOwner(d.ownerId);
        return o ? (
          <div className="flex items-center gap-2">
            <Avatar name={o.name} color={o.avatarColor} size="sm" />
            <span className="text-ink-secondary">{o.name.split(' ')[0]}</span>
          </div>
        ) : (
          <span className="text-ink-muted">Unassigned</span>
        );
      },
    },
    {
      id: 'closeDate',
      header: 'Close Date',
      sortable: true,
      accessor: (d) => d.expectedCloseDate,
      cell: (d) => <span className="text-ink-secondary tabular-nums">{formatDate(d.expectedCloseDate)}</span>,
    },
  ];

  const hasFilters = search || stageFilter !== 'all' || ownerFilter !== 'all' || priorityFilter !== 'all';

  return (
    <div className="space-y-4 animate-fade-in">
      <PageHeader
        title="CRM & Pipeline"
        description="Track enterprise opportunities, drag deals across stages, and convert wins directly into orders."
        badge={<Badge tone="indigo">{summary.count} deals</Badge>}
        actions={
          <>
            <SegmentedControl
              value={view}
              onChange={setView}
              options={[
                { value: 'kanban', label: <span className="inline-flex items-center gap-1"><KanbanSquare className="w-3.5 h-3.5" /> Board</span> },
                { value: 'table', label: <span className="inline-flex items-center gap-1"><List className="w-3.5 h-3.5" /> Table</span> },
              ]}
            />
            <Button variant="secondary" leftIcon={<Download className="w-3.5 h-3.5" />} onClick={handleExport}>
              Export
            </Button>
            <Button variant="primary" leftIcon={<Plus className="w-3.5 h-3.5" />} onClick={() => openCreateModal()}>
              New Deal
            </Button>
          </>
        }
      />

      {/* Pipeline Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="card px-4 py-3 flex items-center justify-between">
          <span className="text-[12px] font-medium text-ink-muted">Open Pipeline</span>
          <span className="text-[16px] font-semibold text-ink tabular-nums">
            {formatCurrency(summary.totalOpen, currency)}
          </span>
        </div>
        <div className="card px-4 py-3 flex items-center justify-between">
          <span className="text-[12px] font-medium text-ink-muted">Weighted Forecast</span>
          <span className="text-[16px] font-semibold text-brand-ink tabular-nums">
            {formatCurrency(summary.weighted, currency)}
          </span>
        </div>
        <div className="card px-4 py-3 flex items-center justify-between">
          <span className="text-[12px] font-medium text-ink-muted">Closed Won</span>
          <span className="text-[16px] font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {formatCurrency(summary.won, currency)}
          </span>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 flex-wrap flex-1">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search deals or companies…"
            className="w-full sm:w-64 lg:w-72"
          />
          <select
            className="select-base h-8 text-[12.5px]"
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value as 'all' | DealStage)}
          >
            <option value="all">All Stages</option>
            {STAGES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <select
            className="select-base h-8 text-[12.5px]"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'all' | Priority)}
          >
            <option value="all">All Priorities</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <select
            className="select-base h-8 text-[12.5px]"
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value)}
          >
            <option value="all">All Owners</option>
            {db.team.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          {hasFilters && (
            <Button size="xs" variant="ghost" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </div>
      </div>

      {/* Content */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<KanbanSquare className="w-5 h-5" />}
          title={db.deals.length === 0 ? 'No deals in your pipeline yet' : 'No matching deals found'}
          description={
            db.deals.length === 0
              ? 'Start building your revenue pipeline by creating your first opportunity.'
              : 'Try adjusting your search query or clearing the active stage and owner filters.'
          }
          action={
            <Button variant="primary" leftIcon={<Plus className="w-3.5 h-3.5" />} onClick={() => openCreateModal()}>
              New Deal
            </Button>
          }
          secondaryAction={
            hasFilters ? (
              <Button variant="secondary" onClick={clearFilters}>
                Clear Filters
              </Button>
            ) : undefined
          }
        />
      ) : view === 'table' ? (
        <DataTable
          data={filtered}
          columns={columns}
          selectable
          selectedIds={selectedIds}
          onSelectedChange={setSelectedIds}
          onRowClick={(deal) => setActiveDealId(deal.id)}
          initialSort={{ id: 'value', dir: 'desc' }}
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
          emptyState={<div />}
        />
      ) : (
        <div className="flex gap-3.5 overflow-x-auto pb-3 -mx-1 px-1">
          {STAGES.map((stage) => {
            const stageDeals = filtered.filter((d) => d.stage === stage.id);
            const stageTotal = stageDeals.reduce((s, d) => s + d.value, 0);
            const isOver = dragOverStage === stage.id;

            return (
              <div
                key={stage.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverStage(stage.id);
                }}
                onDragLeave={() => setDragOverStage((cur) => (cur === stage.id ? null : cur))}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDrop(stage.id);
                }}
                className={cn(
                  'w-[272px] shrink-0 rounded-xl bg-subtle/60 border border-line flex flex-col max-h-[calc(100vh-290px)] min-h-[380px] transition-all',
                  isOver && 'border-brand ring-2 ring-indigo-500/20 bg-brand-soft/30'
                )}
              >
                {/* Column Header */}
                <div className={cn('p-3 border-b border-line border-t-[3px] rounded-t-xl', stage.accent)}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={cn('w-2 h-2 rounded-full', stage.dot)} />
                      <span className="text-[12.5px] font-semibold text-ink">{stage.label}</span>
                      <span className="text-[11px] font-medium text-ink-muted bg-surface border border-line px-1.5 py-0.5 rounded-full tabular-nums leading-none">
                        {stageDeals.length}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => openCreateModal(stage.id)}
                      aria-label={`Add deal to ${stage.label}`}
                      className="p-1 rounded hover:bg-surface text-ink-muted hover:text-ink transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="text-[12px] font-medium text-ink-secondary mt-1 tabular-nums">
                    {formatCurrency(stageTotal, currency)}
                  </div>
                </div>

                {/* Cards */}
                <div className="p-2 space-y-2 overflow-y-auto flex-1">
                  {stageDeals.length === 0 ? (
                    <div className="py-8 px-3 text-center text-[12px] text-ink-muted border border-dashed border-line rounded-lg">
                      Drop deal here
                    </div>
                  ) : (
                    stageDeals.map((deal) => {
                      const owner = getOwner(deal.ownerId);
                      return (
                        <div
                          key={deal.id}
                          draggable
                          onDragStart={() => setDraggingId(deal.id)}
                          onDragEnd={() => {
                            setDraggingId(null);
                            setDragOverStage(null);
                          }}
                          onClick={() => setActiveDealId(deal.id)}
                          className={cn(
                            'card p-3 cursor-pointer hover:border-line-strong transition-all active:scale-[0.99] group',
                            draggingId === deal.id && 'opacity-45 ring-2 ring-brand/40'
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-[11px] font-medium text-ink-muted truncate">
                              {deal.company}
                            </span>
                            <StatusBadge status={deal.priority} />
                          </div>
                          <h3 className="text-[13px] font-semibold text-ink mt-1 leading-snug group-hover:text-brand-ink transition-colors">
                            {deal.title}
                          </h3>
                          <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-line/70">
                            <span className="text-[13px] font-semibold text-ink tabular-nums">
                              {formatCurrency(deal.value, currency)}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] text-ink-muted tabular-nums">
                                {deal.probability}%
                              </span>
                              {owner && <Avatar name={owner.name} color={owner.avatarColor} size="xs" />}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Deal Detail Slide-Over Drawer */}
      <Drawer
        open={Boolean(activeDeal)}
        onClose={() => setActiveDealId(null)}
        title={activeDeal?.title ?? ''}
        subtitle={
          activeDeal && (
            <>
              <span className="inline-flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5" /> {activeDeal.company}
              </span>
              <StatusBadge status={activeDeal.stage} />
            </>
          )
        }
        headerActions={
          activeDeal && (
            <>
              <Button
                size="xs"
                variant="ghost"
                aria-label="Edit deal"
                onClick={() => openEditModal(activeDeal)}
              >
                <Edit3 className="w-3.5 h-3.5" />
              </Button>
              <Button
                size="xs"
                variant="ghost"
                aria-label="Delete deal"
                onClick={() => setDeleteTarget([activeDeal.id])}
                className="text-rose-500 hover:text-rose-600"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </>
          )
        }
        footer={
          activeDeal && (
            <>
              <span className="text-[12px] text-ink-muted">
                Updated {formatRelativeTime(activeDeal.updatedAt)}
              </span>
              <Button
                variant="primary"
                leftIcon={<ArrowRightLeft className="w-3.5 h-3.5" />}
                onClick={() => {
                  const ord = convertDealToOrder(activeDeal.id);
                  if (ord) {
                    setActiveDealId(null);
                    setActiveSection('sales');
                  }
                }}
              >
                Convert to Order
              </Button>
            </>
          )
        }
      >
        {activeDeal && (
          <div className="space-y-5">
            {/* Value & Probability */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-lg bg-subtle/55 border border-line">
                <div className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">Deal Value</div>
                <div className="text-[20px] font-semibold text-ink tabular-nums mt-0.5">
                  {formatCurrency(activeDeal.value, currency)}
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-subtle/55 border border-line">
                <div className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">Weighted</div>
                <div className="text-[20px] font-semibold text-brand-ink tabular-nums mt-0.5">
                  {formatCurrency(activeDeal.value * (activeDeal.probability / 100), currency)}
                </div>
              </div>
            </div>

            {/* Stage Stepper */}
            <div>
              <div className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-ink-muted mb-2">
                Move Stage
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {STAGES.map((st) => {
                  const current = activeDeal.stage === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => updateDealStage(activeDeal.id, st.id)}
                      className={cn(
                        'h-8 px-2.5 rounded-control text-[12px] font-medium border transition-all',
                        current
                          ? 'bg-brand text-white border-brand shadow-xs'
                          : 'bg-surface text-ink-secondary border-line hover:border-line-strong hover:text-ink'
                      )}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Key Fields */}
            <div className="border border-line rounded-lg divide-y divide-line text-[13px]">
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-ink-muted inline-flex items-center gap-2"><User className="w-3.5 h-3.5" /> Contact</span>
                <span className="font-medium text-ink">{activeDeal.contactName}</span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-ink-muted inline-flex items-center gap-2"><Mail className="w-3.5 h-3.5" /> Email</span>
                <span className="text-ink-secondary">{activeDeal.contactEmail}</span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-ink-muted inline-flex items-center gap-2"><Calendar className="w-3.5 h-3.5" /> Close Date</span>
                <span className="tabular-nums text-ink">{formatDate(activeDeal.expectedCloseDate)}</span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-ink-muted">Source</span>
                <Badge tone="slate">{activeDeal.source}</Badge>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-ink-muted">Priority</span>
                <StatusBadge status={activeDeal.priority} />
              </div>
            </div>

            {/* Notes Timeline */}
            <div>
              <div className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-ink-muted mb-2">
                Notes & Call Log ({activeDeal.notes.length})
              </div>
              <div className="flex gap-2 mb-3">
                <input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && noteInput.trim()) {
                      addDealNote(activeDeal.id, noteInput);
                      setNoteInput('');
                    }
                  }}
                  placeholder="Log a quick call summary or next step…"
                  className="input-base h-9 flex-1"
                />
                <Button
                  variant="secondary"
                  size="md"
                  leftIcon={<MessageSquarePlus className="w-3.5 h-3.5" />}
                  onClick={() => {
                    if (!noteInput.trim()) return;
                    addDealNote(activeDeal.id, noteInput);
                    setNoteInput('');
                  }}
                >
                  Add
                </Button>
              </div>

              {activeDeal.notes.length === 0 ? (
                <p className="text-[12.5px] text-ink-muted py-4 text-center border border-dashed border-line rounded-lg">
                  No notes logged for this deal yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {activeDeal.notes.map((n) => (
                    <div key={n.id} className="p-3 rounded-lg bg-subtle/50 border border-line">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[12px] font-semibold text-ink">{n.authorName}</span>
                        <span className="text-[11px] text-ink-muted tabular-nums">
                          {formatRelativeTime(n.createdAt)}
                        </span>
                      </div>
                      <p className="text-[12.5px] text-ink-secondary leading-relaxed">{n.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* Create / Edit Deal Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingDeal ? 'Edit Deal' : 'Create New Deal'}
        description="Track deal size, stage probability, and expected close date."
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="deal-form">
              {editingDeal ? 'Save Changes' : 'Create Deal'}
            </Button>
          </>
        }
      >
        <form id="deal-form" onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-[12.5px] text-rose-700 dark:text-rose-300">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="label-base">Deal Title *</label>
              <input
                className="input-base"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g., Global Telemetry Rollout"
              />
            </div>
            <div>
              <label className="label-base">Company *</label>
              <input
                className="input-base"
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                placeholder="Acme Logistics"
              />
            </div>
            <div>
              <label className="label-base">Deal Value ({currency}) *</label>
              <input
                type="number"
                min={0}
                className="input-base tabular-nums"
                value={form.value}
                onChange={(e) => setForm({ ...form, value: e.target.value })}
                placeholder="50000"
              />
            </div>
            <div>
              <label className="label-base">Contact Name</label>
              <input
                className="input-base"
                value={form.contactName}
                onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                placeholder="Jordan Ellis"
              />
            </div>
            <div>
              <label className="label-base">Contact Email</label>
              <input
                type="email"
                className="input-base"
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                placeholder="jordan@acmelogistics.com"
              />
            </div>
            <div>
              <label className="label-base">Stage</label>
              <select
                className="input-base"
                value={form.stage}
                onChange={(e) => setForm({ ...form, stage: e.target.value as DealStage })}
              >
                {STAGES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-base">Probability (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                className="input-base tabular-nums"
                value={form.probability}
                onChange={(e) => setForm({ ...form, probability: e.target.value })}
              />
            </div>
            <div>
              <label className="label-base">Priority</label>
              <select
                className="input-base"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })}
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
            <div>
              <label className="label-base">Owner</label>
              <select
                className="input-base"
                value={form.ownerId}
                onChange={(e) => setForm({ ...form, ownerId: e.target.value })}
              >
                {db.team.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-base">Expected Close Date</label>
              <input
                type="date"
                className="input-base tabular-nums"
                value={form.expectedCloseDate}
                onChange={(e) => setForm({ ...form, expectedCloseDate: e.target.value })}
              />
            </div>
            <div>
              <label className="label-base">Source</label>
              <select
                className="input-base"
                value={form.source}
                onChange={(e) => setForm({ ...form, source: e.target.value as Deal['source'] })}
              >
                <option value="Inbound">Inbound</option>
                <option value="Outbound">Outbound</option>
                <option value="Partner">Partner</option>
                <option value="Referral">Referral</option>
                <option value="Event">Event</option>
              </select>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete selected deal(s)?"
        description="This action removes the selected opportunity record(s) and their notes from your workspace."
        onConfirm={() => {
          if (deleteTarget) {
            deleteDeals(deleteTarget);
            if (activeDealId && deleteTarget.includes(activeDealId)) setActiveDealId(null);
            setSelectedIds([]);
          }
        }}
      />
    </div>
  );
}
