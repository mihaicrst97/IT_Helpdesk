import { Role, TicketPriority, TicketStatus } from '../types/api';

const priorityTone: Record<TicketPriority, { className: string; bars: number }> = {
  LOW: { className: 'priority-low', bars: 1 },
  MEDIUM: { className: 'priority-medium', bars: 2 },
  CRITICAL: { className: 'priority-critical', bars: 3 },
};

const statusConfig: Record<TicketStatus, { className: string; label: string }> = {
  OPEN: { className: 'status-pill-open', label: 'Open' },
  IN_PROGRESS: { className: 'status-pill-in_progress', label: 'In Progress' },
  RESOLVED: { className: 'status-pill-resolved', label: 'Resolved' },
};

function PrioritySignal({ bars }: { bars: number }) {
  return (
    <svg width="13" height="12" viewBox="0 0 13 12" fill="none" aria-hidden="true">
      <rect x="1" y="7" width="2.5" height="4" rx="0.75" fill="currentColor" />
      <rect
        x="5.25"
        y="4.5"
        width="2.5"
        height="6.5"
        rx="0.75"
        fill="currentColor"
        opacity={bars >= 2 ? 1 : 0.25}
      />
      <rect
        x="9.5"
        y="2"
        width="2.5"
        height="9"
        rx="0.75"
        fill="currentColor"
        opacity={bars >= 3 ? 1 : 0.25}
      />
    </svg>
  );
}

export function PriorityBadge({ priority }: { priority: TicketPriority }) {
  const { className, bars } = priorityTone[priority];
  return (
    <span className={`priority-indicator ${className}`}>
      <PrioritySignal bars={bars} />
      {priority}
    </span>
  );
}

export function StatusBadge({ status, testId }: { status: TicketStatus; testId?: string }) {
  const { className, label } = statusConfig[status];
  return (
    <span className={`status-pill ${className}`} data-testid={testId}>
      <span className="status-dot" aria-hidden="true" />
      {label}
    </span>
  );
}

export function CategoryBadge({ name }: { name: string }) {
  return <span className="category-tag">{name}</span>;
}

export function RoleBadge({ role }: { role: Role }) {
  const tone = role === 'ADMIN' ? 'primary' : 'secondary';
  return (
    <span className={`badge bg-${tone}-subtle text-${tone}-emphasis border border-${tone}-subtle`}>
      {role}
    </span>
  );
}
