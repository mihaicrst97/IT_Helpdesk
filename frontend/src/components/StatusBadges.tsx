import { Role, TicketPriority, TicketStatus } from '../types/api';

type Tone = 'primary' | 'info' | 'success' | 'danger' | 'warning' | 'secondary';

function toneClass(tone: Tone): string {
  return `badge bg-${tone}-subtle text-${tone}-emphasis border border-${tone}-subtle`;
}

const priorityTone: Record<TicketPriority, Tone> = {
  CRITICAL: 'danger',
  MEDIUM: 'warning',
  LOW: 'secondary',
};

const statusTone: Record<TicketStatus, Tone> = {
  OPEN: 'primary',
  IN_PROGRESS: 'info',
  RESOLVED: 'success',
};

const statusLabels: Record<TicketStatus, string> = {
  OPEN: 'Open',
  IN_PROGRESS: 'In Progress',
  RESOLVED: 'Resolved',
};

export function PriorityBadge({ priority }: { priority: TicketPriority }) {
  return <span className={toneClass(priorityTone[priority])}>{priority}</span>;
}

export function StatusBadge({ status, testId }: { status: TicketStatus; testId?: string }) {
  return (
    <span className={toneClass(statusTone[status])} data-testid={testId}>
      {statusLabels[status]}
    </span>
  );
}

export function CategoryBadge({ name }: { name: string }) {
  return <span className="badge border text-body-secondary fw-medium">{name}</span>;
}

export function RoleBadge({ role }: { role: Role }) {
  return <span className={toneClass(role === 'ADMIN' ? 'primary' : 'secondary')}>{role}</span>;
}
