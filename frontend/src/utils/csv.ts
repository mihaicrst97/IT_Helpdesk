import { TicketSummary } from '../types/api';

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportTicketsToCsv(tickets: TicketSummary[], filenamePrefix: string): void {
  const headers = [
    'ID',
    'Title',
    'Category',
    'Priority',
    'Status',
    'Reporter',
    'Assigned Admin',
    'Comments',
    'Created At',
  ];

  const rows = tickets.map((ticket) =>
    [
      ticket.id,
      ticket.title,
      ticket.category.name,
      ticket.priority,
      ticket.status,
      ticket.author.fullName,
      ticket.assignedAdmin?.fullName ?? 'Unassigned',
      String(ticket._count?.comments ?? 0),
      ticket.createdAt,
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  const csvContent = [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const dateStamp = new Date().toISOString().slice(0, 10);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenamePrefix}-${dateStamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
