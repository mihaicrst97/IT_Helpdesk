import { ReactNode } from 'react';
import { Table } from 'react-bootstrap';

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="text-center py-5 px-3">
      <div className="empty-state-icon mx-auto mb-3">{icon}</div>
      <div className="fw-semibold text-body-emphasis mb-1">{title}</div>
      <p className="text-body-secondary small mb-3 mx-auto" style={{ maxWidth: '340px' }}>
        {description}
      </p>
      {action}
    </div>
  );
}

export function TicketTableSkeleton({
  rows = 5,
  columns = 6,
}: {
  rows?: number;
  columns?: number;
}) {
  const widths = ['65%', '48%', '52%', '56%', '40%', '45%', '42%'];

  return (
    <>
      <div className="d-none d-md-block">
        <Table responsive className="mb-0 align-middle" aria-hidden="true">
          <thead>
            <tr>
              {Array.from({ length: columns }, (_, colIdx) => (
                <th
                  key={colIdx}
                  className={colIdx === 0 ? 'ps-3' : colIdx === columns - 1 ? 'pe-3' : undefined}
                >
                  <div className="skeleton-bar" style={{ width: '64px', height: '10px' }} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }, (_, rowIdx) => (
              <tr key={rowIdx}>
                {Array.from({ length: columns }, (_, colIdx) => (
                  <td
                    key={colIdx}
                    className={
                      colIdx === 0 ? 'ps-3 py-3' : colIdx === columns - 1 ? 'pe-3 py-3' : 'py-3'
                    }
                  >
                    <div
                      className="skeleton-bar"
                      style={{ width: widths[(rowIdx + colIdx) % widths.length] }}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </Table>
      </div>

      <div className="d-md-none" aria-hidden="true">
        {Array.from({ length: Math.min(rows, 4) }, (_, idx) => (
          <div key={idx} className="ticket-card">
            <div className="d-flex justify-content-between mb-2">
              <div className="skeleton-bar" style={{ width: '72px' }} />
              <div className="skeleton-bar" style={{ width: '56px' }} />
            </div>
            <div className="skeleton-bar mb-2" style={{ width: '78%', height: '14px' }} />
            <div className="skeleton-bar mb-3" style={{ width: '92%' }} />
            <div className="d-flex gap-2">
              <div className="skeleton-bar" style={{ width: '68px', height: '20px' }} />
              <div className="skeleton-bar" style={{ width: '64px', height: '20px' }} />
              <div className="skeleton-bar" style={{ width: '58px', height: '20px' }} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
