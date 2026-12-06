import { ReactNode } from 'react';
import { Card } from 'react-bootstrap';
import { BrandMark, ClockIcon, ShieldIcon, TicketIcon } from './Icons';

const SUPPORTED_DOMAINS = ['HARDWARE', 'SOFTWARE', 'LICENSES', 'NETWORK'] as const;

export function AuthCard({
  title,
  subtitle,
  footer,
  children,
}: {
  title: string;
  subtitle: string;
  footer: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="auth-shell">
      <aside className="auth-brand-panel d-none d-lg-flex">
        <div>
          <div className="d-flex align-items-center gap-2 mb-3">
            <BrandMark size={26} />
            <span className="h5 mb-0 fw-semibold text-body-emphasis">IT Helpdesk</span>
          </div>
          <p className="text-body-secondary mb-4">
            Internal incident management and category-routed technical support.
          </p>

          <div>
            <div className="auth-feature-item d-flex align-items-start gap-3">
              <span className="auth-feature-icon mt-1">
                <TicketIcon size={16} />
              </span>
              <div>
                <div className="small fw-semibold text-body-emphasis mb-1">
                  Category-Based Routing
                </div>
                <div className="small text-body-secondary">
                  Tickets route automatically across dedicated support queues via RabbitMQ.
                </div>
              </div>
            </div>
            <div className="auth-feature-item d-flex align-items-start gap-3">
              <span className="auth-feature-icon mt-1">
                <ShieldIcon size={16} />
              </span>
              <div>
                <div className="small fw-semibold text-body-emphasis mb-1">
                  Certified Access Control
                </div>
                <div className="small text-body-secondary">
                  Support engineers manage only the incidents matching their verified
                  certifications.
                </div>
              </div>
            </div>
            <div className="auth-feature-item d-flex align-items-start gap-3">
              <span className="auth-feature-icon mt-1">
                <ClockIcon size={16} />
              </span>
              <div>
                <div className="small fw-semibold text-body-emphasis mb-1">
                  Live Status Tracking
                </div>
                <div className="small text-body-secondary">
                  Follow progress updates and discussion threads from submission to resolution.
                </div>
              </div>
            </div>
          </div>
        </div>

        <div>
          <div
            className="small text-uppercase text-body-secondary fw-semibold mb-2"
            style={{ fontSize: '0.6875rem', letterSpacing: '0.06em' }}
          >
            Supported Domains
          </div>
          <div className="d-flex flex-wrap gap-2">
            {SUPPORTED_DOMAINS.map((domain) => (
              <span key={domain} className="category-tag">
                {domain}
              </span>
            ))}
          </div>
        </div>
      </aside>

      <main className="auth-form-panel">
        <div className="auth-form-container">
          <div className="d-flex align-items-center justify-content-center gap-2 mb-4 d-lg-none">
            <BrandMark size={24} />
            <span className="h5 mb-0 fw-semibold text-body-emphasis">IT Helpdesk</span>
          </div>

          <Card>
            <Card.Body className="p-4">
              <h1 className="h4 mb-1 text-body-emphasis fw-semibold">{title}</h1>
              <p className="text-body-secondary small mb-4">{subtitle}</p>
              {children}
            </Card.Body>
          </Card>

          <div className="text-center text-body-secondary small mt-3">{footer}</div>
        </div>
      </main>
    </div>
  );
}
