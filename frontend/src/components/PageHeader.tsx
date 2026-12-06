import { ReactNode } from 'react';

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
  children,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="d-flex flex-column flex-sm-row justify-content-between align-items-stretch align-items-sm-start gap-3 mb-4">
      <div className="min-w-0">
        {eyebrow && (
          <div
            className="small text-uppercase fw-semibold text-primary mb-1"
            style={{ fontSize: '0.72rem', letterSpacing: '0.06em' }}
          >
            {eyebrow}
          </div>
        )}
        <h1 className="h3 mb-1 text-body-emphasis fw-semibold">{title}</h1>
        {subtitle && <p className="text-body-secondary small mb-0">{subtitle}</p>}
        {children}
      </div>
      {actions && <div className="d-grid d-sm-flex gap-2 flex-shrink-0">{actions}</div>}
    </div>
  );
}
