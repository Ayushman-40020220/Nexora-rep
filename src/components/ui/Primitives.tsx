import React from 'react';
import { Search, X } from 'lucide-react';
import { cn, getInitials } from '../../lib/utils';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
type ButtonSize = 'xs' | 'sm' | 'md';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'secondary', size = 'sm', leftIcon, rightIcon, children, type = 'button', ...props }, ref) => {
    const variants: Record<ButtonVariant, string> = {
      primary:
        'bg-brand-grad text-white hover:opacity-95 border border-transparent shadow-glow active:scale-[0.98]',
      secondary:
        'bg-surface text-ink hover:bg-hover border border-line hover:border-line-strong shadow-xs dark:shadow-none active:scale-[0.98]',
      outline:
        'bg-transparent text-ink hover:bg-hover border border-line hover:border-line-strong active:scale-[0.98]',
      ghost: 'bg-transparent text-ink-secondary hover:text-ink hover:bg-hover border border-transparent',
      danger:
        'bg-rose-600 text-white hover:bg-rose-700 border border-transparent shadow-xs active:scale-[0.98]',
    };
    const sizes: Record<ButtonSize, string> = {
      xs: 'h-7 px-2.5 text-[12px] gap-1.5 rounded-[6px]',
      sm: 'h-8 px-3 text-[13px] gap-1.5 rounded-control',
      md: 'h-9 px-3.5 text-[13px] gap-2 rounded-control',
    };

    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'inline-flex items-center justify-center font-medium transition-all duration-150 whitespace-nowrap select-none focus-ring disabled:opacity-50 disabled:pointer-events-none',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        {leftIcon && <span className="shrink-0 flex items-center">{leftIcon}</span>}
        {children}
        {rightIcon && <span className="shrink-0 flex items-center">{rightIcon}</span>}
      </button>
    );
  }
);
Button.displayName = 'Button';

export type BadgeTone = 'slate' | 'indigo' | 'emerald' | 'amber' | 'rose' | 'sky' | 'violet';

const TONE_STYLES: Record<BadgeTone, { wrap: string; dot: string }> = {
  slate: {
    wrap: 'bg-slate-100 text-slate-700 border-slate-200/80 dark:bg-slate-800/80 dark:text-slate-300 dark:border-slate-700/70',
    dot: 'bg-slate-400 dark:bg-slate-500',
  },
  indigo: {
    wrap: 'bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/25',
    dot: 'bg-indigo-500',
  },
  emerald: {
    wrap: 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/25',
    dot: 'bg-emerald-500',
  },
  amber: {
    wrap: 'bg-amber-50 text-amber-800 border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/25',
    dot: 'bg-amber-500',
  },
  rose: {
    wrap: 'bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/25',
    dot: 'bg-rose-500',
  },
  sky: {
    wrap: 'bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/25',
    dot: 'bg-sky-500',
  },
  violet: {
    wrap: 'bg-violet-50 text-violet-700 border-violet-200/80 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/25',
    dot: 'bg-violet-500',
  },
};

export function Badge({
  children,
  tone = 'slate',
  dot = false,
  className,
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  dot?: boolean;
  className?: string;
}) {
  const style = TONE_STYLES[tone];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[11.5px] font-medium leading-4 whitespace-nowrap',
        style.wrap,
        className
      )}
    >
      {dot && <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', style.dot)} />}
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const key = status.toLowerCase();
  const map: Record<string, { label: string; tone: BadgeTone }> = {
    // Deals
    lead: { label: 'Lead', tone: 'slate' },
    qualified: { label: 'Qualified', tone: 'sky' },
    proposal: { label: 'Proposal', tone: 'indigo' },
    negotiation: { label: 'Negotiation', tone: 'amber' },
    won: { label: 'Won', tone: 'emerald' },
    lost: { label: 'Lost', tone: 'rose' },
    // Orders
    draft: { label: 'Draft', tone: 'slate' },
    confirmed: { label: 'Confirmed', tone: 'sky' },
    fulfilled: { label: 'Fulfilled', tone: 'emerald' },
    cancelled: { label: 'Cancelled', tone: 'rose' },
    // Invoices
    sent: { label: 'Sent', tone: 'sky' },
    paid: { label: 'Paid', tone: 'emerald' },
    overdue: { label: 'Overdue', tone: 'rose' },
    // Inventory
    'in stock': { label: 'In Stock', tone: 'emerald' },
    'low stock': { label: 'Low Stock', tone: 'amber' },
    'out of stock': { label: 'Out of Stock', tone: 'rose' },
    // Team
    active: { label: 'Active', tone: 'emerald' },
    invited: { label: 'Invited', tone: 'indigo' },
    inactive: { label: 'Inactive', tone: 'slate' },
    // Priority
    high: { label: 'High', tone: 'rose' },
    medium: { label: 'Medium', tone: 'amber' },
    low: { label: 'Low', tone: 'slate' },
  };
  const cfg = map[key] ?? { label: status, tone: 'slate' as BadgeTone };
  return (
    <Badge tone={cfg.tone} dot>
      {cfg.label}
    </Badge>
  );
}

export function Avatar({
  name,
  color = '#4f46e5',
  size = 'md',
  className,
}: {
  name: string;
  color?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const sizes = {
    xs: 'w-5 h-5 text-[9.5px]',
    sm: 'w-6 h-6 text-[10.5px]',
    md: 'w-8 h-8 text-[11.5px]',
    lg: 'w-10 h-10 text-[13px]',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded-full font-semibold text-white shrink-0 select-none ring-1 ring-white/10',
        sizes[size],
        className
      )}
      style={{ backgroundColor: color }}
      title={name}
    >
      {getInitials(name)}
    </span>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  badge,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  badge?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
      <div className="min-w-0">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="font-display text-[22px] sm:text-[25px] font-bold tracking-[-0.03em] text-ink leading-tight">
            {title}
          </h1>
          {badge}
        </div>
        {description && <p className="text-[13px] text-ink-muted mt-0.5 leading-relaxed">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap shrink-0">{actions}</div>}
    </div>
  );
}

export function Card({
  children,
  className,
  padding = 'none',
}: {
  children: React.ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}) {
  const pad = {
    none: '',
    sm: 'p-4',
    md: 'p-5',
    lg: 'p-6',
  };
  return <div className={cn('card', pad[padding], className)}>{children}</div>;
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Search...',
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cn('relative', className)}>
      <Search className="w-3.5 h-3.5 text-ink-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full h-8 pl-8 pr-7 text-[13px] rounded-control bg-surface text-ink placeholder:text-ink-muted border border-line transition-colors focus:outline-none focus:border-brand focus:ring-2 focus:ring-[var(--ring-color)]"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink p-0.5 rounded"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

export function Tabs<T extends string>({
  tabs,
  active,
  onChange,
  className,
}: {
  tabs: { value: T; label: string; count?: number }[];
  active: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div className={cn('flex items-center gap-1 border-b border-line overflow-x-auto no-scrollbar', className)}>
      {tabs.map((tab) => {
        const isActive = tab.value === active;
        return (
          <button
            key={tab.value}
            type="button"
            onClick={() => onChange(tab.value)}
            className={cn(
              'relative inline-flex items-center gap-1.5 px-3 py-2 text-[13px] font-medium whitespace-nowrap transition-colors',
              isActive ? 'text-ink' : 'text-ink-muted hover:text-ink-secondary'
            )}
          >
            <span>{tab.label}</span>
            {typeof tab.count === 'number' && (
              <span
                className={cn(
                  'tabular-nums text-[11px] font-medium px-1.5 py-0.5 rounded-full leading-none',
                  isActive
                    ? 'bg-brand-soft text-brand-ink'
                    : 'bg-subtle text-ink-muted'
                )}
              >
                {tab.count}
              </span>
            )}
            {isActive && (
              <span className="absolute bottom-0 left-2 right-2 h-[2px] bg-brand rounded-t-full" />
            )}
          </button>
        );
      })}
    </div>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: { value: T; label: React.ReactNode; title?: string }[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'inline-flex items-center p-0.5 rounded-control bg-subtle border border-line',
        className
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            title={opt.title}
            onClick={() => onChange(opt.value)}
            className={cn(
              'inline-flex items-center justify-center gap-1.5 h-7 px-2.5 text-[12px] font-medium rounded-[5px] transition-all whitespace-nowrap',
              active
                ? 'bg-surface text-ink shadow-xs border border-line/80'
                : 'text-ink-muted hover:text-ink border border-transparent'
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  secondaryAction,
  compact = false,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  secondaryAction?: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center bg-grid-subtle rounded-card border border-dashed border-line-strong/70',
        compact ? 'px-6 py-10' : 'px-6 py-16'
      )}
    >
      <div className="w-11 h-11 rounded-xl bg-surface border border-line shadow-xs flex items-center justify-center text-ink-muted mb-3.5">
        {icon}
      </div>
      <h3 className="text-[14px] font-semibold text-ink">{title}</h3>
      <p className="text-[13px] text-ink-muted mt-1 max-w-sm leading-relaxed">{description}</p>
      {(action || secondaryAction) && (
        <div className="flex items-center gap-2 mt-4 flex-wrap justify-center">
          {action}
          {secondaryAction}
        </div>
      )}
    </div>
  );
}
