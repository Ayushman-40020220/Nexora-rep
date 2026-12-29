import React, { useEffect, useMemo, useState } from 'react';
import { Edit3, LayoutGrid, List, Mail, Plus, Trash2, Users } from 'lucide-react';
import type { Department, MemberRole, MemberStatus, TeamMember } from '../types';
import { useStore } from '../context/StoreContext';
import { formatCurrency, formatRelativeTime } from '../lib/utils';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  SearchInput,
  SegmentedControl,
  StatusBadge,
} from '../components/ui/Primitives';
import { ConfirmDialog, Modal } from '../components/ui/Overlays';
import { DataTable, type Column } from '../components/ui/DataTable';

const DEPARTMENTS: Department[] = ['Executive', 'Sales', 'Operations', 'Finance', 'Warehouse', 'Engineering'];
const ROLES: MemberRole[] = ['Admin', 'Manager', 'Member', 'Viewer'];
const AVATAR_COLORS = ['#4f46e5', '#0284c7', '#0d9488', '#d97706', '#7c3aed', '#2563eb', '#db2777', '#475569'];

export function TeamPage() {
  const { db, quickCreate, setQuickCreate, saveMember, deleteMembers } = useStore();
  const currency = db.settings.currency;

  const [view, setView] = useState<'table' | 'grid'>('grid');
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState<'all' | Department>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | MemberRole>('all');
  const [deleteTarget, setDeleteTarget] = useState<string[] | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TeamMember | null>(null);
  const [form, setForm] = useState({
    name: '',
    email: '',
    title: '',
    department: 'Sales' as Department,
    role: 'Member' as MemberRole,
    status: 'invited' as MemberStatus,
    avatarColor: AVATAR_COLORS[0],
  });
  const [formError, setFormError] = useState('');

  const openInviteModal = () => {
    setEditing(null);
    setForm({
      name: '',
      email: '',
      title: '',
      department: 'Sales',
      role: 'Member',
      status: 'invited',
      avatarColor: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (m: TeamMember) => {
    setEditing(m);
    setForm({
      name: m.name,
      email: m.email,
      title: m.title,
      department: m.department,
      role: m.role,
      status: m.status,
      avatarColor: m.avatarColor,
    });
    setFormError('');
    setModalOpen(true);
  };

  useEffect(() => {
    if (quickCreate === 'member') {
      openInviteModal();
      setQuickCreate(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quickCreate]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.team.filter((m) => {
      if (deptFilter !== 'all' && m.department !== deptFilter) return false;
      if (roleFilter !== 'all' && m.role !== roleFilter) return false;
      if (q) {
        return (
          m.name.toLowerCase().includes(q) ||
          m.email.toLowerCase().includes(q) ||
          m.title.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [db.team, search, deptFilter, roleFilter]);

  const getOwnerStats = (memberId: string) => {
    const assigned = db.deals.filter((d) => d.ownerId === memberId && d.stage !== 'lost');
    const openVal = assigned.filter((d) => d.stage !== 'won').reduce((s, d) => s + d.value, 0);
    return { dealCount: assigned.length, openVal };
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) {
      setFormError('Name and email address are required.');
      return;
    }
    saveMember({
      id: editing?.id,
      name: form.name.trim(),
      email: form.email.trim(),
      title: form.title.trim() || 'Team Member',
      department: form.department,
      role: form.role,
      status: form.status,
      avatarColor: form.avatarColor,
      quota: editing?.quota,
      joinedAt: editing?.joinedAt,
      lastActive: editing?.lastActive,
    });
    setModalOpen(false);
  };

  const columns: Column<TeamMember>[] = [
    {
      id: 'member',
      header: 'Member',
      sortable: true,
      accessor: (m) => m.name,
      cell: (m) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={m.name} color={m.avatarColor} size="md" />
          <div>
            <div className="font-medium text-ink">{m.name}</div>
            <div className="text-[11.5px] text-ink-muted">{m.email}</div>
          </div>
        </div>
      ),
    },
    {
      id: 'title',
      header: 'Title',
      cell: (m) => <span className="text-ink-secondary">{m.title}</span>,
    },
    {
      id: 'department',
      header: 'Department',
      sortable: true,
      accessor: (m) => m.department,
      cell: (m) => <Badge tone="slate">{m.department}</Badge>,
    },
    {
      id: 'role',
      header: 'Role',
      sortable: true,
      accessor: (m) => m.role,
      cell: (m) => (
        <Badge tone={m.role === 'Admin' ? 'indigo' : m.role === 'Manager' ? 'sky' : 'slate'}>
          {m.role}
        </Badge>
      ),
    },
    {
      id: 'pipeline',
      header: 'Open Pipeline',
      align: 'right',
      sortable: true,
      accessor: (m) => getOwnerStats(m.id).openVal,
      cell: (m) => {
        const st = getOwnerStats(m.id);
        return (
          <div className="tabular-nums">
            <span className="font-medium text-ink">{formatCurrency(st.openVal, currency)}</span>
            <span className="text-[11px] text-ink-muted ml-1.5">({st.dealCount})</span>
          </div>
        );
      },
    },
    {
      id: 'status',
      header: 'Status',
      cell: (m) => <StatusBadge status={m.status} />,
    },
    {
      id: 'lastActive',
      header: 'Last Active',
      cell: (m) => <span className="text-ink-muted text-[12px]">{formatRelativeTime(m.lastActive)}</span>,
    },
    {
      id: 'actions',
      header: '',
      align: 'right',
      cell: (m) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button size="xs" variant="ghost" onClick={() => openEditModal(m)} aria-label="Edit member">
            <Edit3 className="w-3.5 h-3.5" />
          </Button>
          <Button
            size="xs"
            variant="ghost"
            className="text-rose-500"
            onClick={() => setDeleteTarget([m.id])}
            aria-label="Remove member"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4 animate-fade-in">
      <PageHeader
        title="Team Directory"
        description="Manage workspace members, role-based access levels, and live deal ownership."
        badge={<Badge tone="slate">{db.team.length} members</Badge>}
        actions={
          <>
            <SegmentedControl
              value={view}
              onChange={setView}
              options={[
                { value: 'grid', label: <span className="inline-flex items-center gap-1"><LayoutGrid className="w-3.5 h-3.5" /> Grid</span> },
                { value: 'table', label: <span className="inline-flex items-center gap-1"><List className="w-3.5 h-3.5" /> Table</span> },
              ]}
            />
            <Button variant="primary" leftIcon={<Plus className="w-3.5 h-3.5" />} onClick={openInviteModal}>
              Invite Member
            </Button>
          </>
        }
      />

      <div className="flex items-center gap-2 flex-wrap">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search name, email, or title…"
          className="w-full sm:w-72"
        />
        <select
          className="select-base h-8 text-[12.5px]"
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value as 'all' | Department)}
        >
          <option value="all">All Departments</option>
          {DEPARTMENTS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        <select
          className="select-base h-8 text-[12.5px]"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as 'all' | MemberRole)}
        >
          <option value="all">All Roles</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="w-5 h-5" />}
          title="No team members found"
          description="Invite colleagues to collaborate on deals, orders, and billing operations."
          action={
            <Button variant="primary" leftIcon={<Plus className="w-3.5 h-3.5" />} onClick={openInviteModal}>
              Invite Member
            </Button>
          }
        />
      ) : view === 'table' ? (
        <DataTable data={filtered} columns={columns} onRowClick={openEditModal} emptyState={<div />} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((member) => {
            const stats = getOwnerStats(member.id);
            return (
              <Card key={member.id} className="p-4 card-hover flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <Avatar name={member.name} color={member.avatarColor} size="lg" />
                    <StatusBadge status={member.status} />
                  </div>
                  <div className="mt-3">
                    <h3 className="text-[14px] font-semibold text-ink truncate">{member.name}</h3>
                    <p className="text-[12.5px] text-ink-muted truncate">{member.title}</p>
                    <p className="text-[12px] text-ink-secondary mt-1.5 inline-flex items-center gap-1.5 truncate max-w-full">
                      <Mail className="w-3 h-3 text-ink-muted shrink-0" />
                      <span className="truncate">{member.email}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 mt-3">
                    <Badge tone={member.role === 'Admin' ? 'indigo' : 'slate'}>{member.role}</Badge>
                    <Badge tone="slate">{member.department}</Badge>
                  </div>
                </div>

                <div className="pt-3 border-t border-line flex items-center justify-between text-[12px]">
                  <div>
                    <div className="text-ink-muted">Pipeline</div>
                    <div className="font-semibold text-ink tabular-nums">
                      {formatCurrency(stats.openVal, currency, true)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button size="xs" variant="secondary" onClick={() => openEditModal(member)}>
                      Edit
                    </Button>
                    <Button
                      size="xs"
                      variant="ghost"
                      className="text-rose-500"
                      onClick={() => setDeleteTarget([member.id])}
                      aria-label="Remove"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Invite / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Invite Team Member'}
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="member-form">
              {editing ? 'Save Changes' : 'Send Invite'}
            </Button>
          </>
        }
      >
        <form id="member-form" onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-[12.5px] text-rose-700 dark:text-rose-300">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="label-base">Full Name *</label>
              <input
                className="input-base"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <label className="label-base">Work Email *</label>
              <input
                type="email"
                className="input-base"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label-base">Job Title</label>
              <input
                className="input-base"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Account Executive"
              />
            </div>
            <div>
              <label className="label-base">Department</label>
              <select
                className="input-base"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value as Department })}
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-base">Role</label>
              <select
                className="input-base"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as MemberRole })}
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-base">Status</label>
              <select
                className="input-base"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as MemberStatus })}
              >
                <option value="active">Active</option>
                <option value="invited">Invited</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
            <div>
              <label className="label-base">Avatar Color</label>
              <div className="flex items-center gap-1.5 h-9">
                {AVATAR_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setForm({ ...form, avatarColor: c })}
                    className={`w-6 h-6 rounded-full transition-transform ${
                      form.avatarColor === c ? 'ring-2 ring-offset-2 ring-brand scale-110' : ''
                    }`}
                    style={{ backgroundColor: c }}
                    aria-label={c}
                  />
                ))}
              </div>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Remove team member?"
        description="They will lose workspace access. Existing deals and orders assigned to them remain preserved."
        confirmLabel="Remove"
        onConfirm={() => {
          if (deleteTarget) deleteMembers(deleteTarget);
        }}
      />
    </div>
  );
}
