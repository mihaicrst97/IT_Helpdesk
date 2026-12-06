import { useQuery } from '@tanstack/react-query';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { ReactNode } from 'react';
import { Alert, Button, Card, Col, ProgressBar, Row } from 'react-bootstrap';
import { Bar, Doughnut } from 'react-chartjs-2';
import { Link } from 'react-router-dom';
import { extractApiError } from '../api/client';
import { fetchAdminAnalyticsApi } from '../api/endpoints';
import {
  ArrowLeftIcon,
  CheckCircleIcon,
  ClockIcon,
  RefreshIcon,
  ShieldIcon,
  TicketIcon,
} from '../components/Icons';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { PageHeader } from '../components/PageHeader';
import { useDocumentTitle } from '../utils/useDocumentTitle';

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend);
ChartJS.defaults.font.family =
  "'Plus Jakarta Sans Variable', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
ChartJS.defaults.color = 'rgba(213, 221, 232, 0.62)';
ChartJS.defaults.borderColor = '#253346';
ChartJS.defaults.animation = false;

const CARD_BG = '#141e2b';
const ACCENT = '#4fa3e0';
const PRIORITY_COLORS = ['#6c7a8c', '#e0a43a', '#e05a5a'];
const STATUS_COLORS = [ACCENT, '#3cc4d8', '#4cae7a'];

const doughnutOptions = {
  responsive: true,
  maintainAspectRatio: false,
  cutout: '66%',
  plugins: { legend: { display: false } },
};

interface BreakdownItem {
  label: string;
  count: number;
  color: string;
}

function StatCard({
  label,
  value,
  accentClass,
  tone,
  icon,
}: {
  label: string;
  value: number;
  accentClass: string;
  tone?: string;
  icon: ReactNode;
}) {
  return (
    <Card className={`h-100 kpi-card ${accentClass}`}>
      <Card.Body className="p-3 p-sm-4">
        <div className="d-flex justify-content-between align-items-center mb-2">
          <span
            className="small text-uppercase text-body-secondary fw-semibold"
            style={{ fontSize: '0.7rem', letterSpacing: '0.04em' }}
          >
            {label}
          </span>
          <span className="text-body-secondary">{icon}</span>
        </div>
        <div className={`h2 mb-0 fw-semibold tabular-nums ${tone ?? 'text-body-emphasis'}`}>
          {value}
        </div>
      </Card.Body>
    </Card>
  );
}

function BreakdownList({ items, total }: { items: BreakdownItem[]; total: number }) {
  return (
    <div className="flex-grow-1 w-100 d-flex flex-column gap-2">
      {items.map((item) => {
        const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
        return (
          <div
            key={item.label}
            className="d-flex justify-content-between align-items-center py-1 border-bottom"
          >
            <div className="d-flex align-items-center gap-2 small">
              <span className="legend-dot" style={{ backgroundColor: item.color }} />
              <span className="text-body-emphasis">{item.label}</span>
            </div>
            <div className="small tabular-nums">
              <span className="fw-semibold text-body-emphasis">{item.count}</span>
              <span className="text-body-secondary ms-2">({pct}%)</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function AnalyticsPage() {
  useDocumentTitle('Analytics');

  const analyticsQuery = useQuery({
    queryKey: ['admin-analytics'],
    queryFn: fetchAdminAnalyticsApi,
  });

  if (analyticsQuery.isLoading) {
    return <LoadingSpinner label="Loading analytics..." />;
  }

  if (analyticsQuery.isError || !analyticsQuery.data) {
    return (
      <Alert variant="danger">
        {extractApiError(analyticsQuery.error, 'Unable to load analytics.')}
      </Alert>
    );
  }

  const data = analyticsQuery.data;
  const openCount = data.byStatus.find((item) => item.status === 'OPEN')?.count ?? 0;
  const inProgressCount = data.byStatus.find((item) => item.status === 'IN_PROGRESS')?.count ?? 0;
  const resolvedCount = data.byStatus.find((item) => item.status === 'RESOLVED')?.count ?? 0;
  const criticalCount = data.byPriority.find((item) => item.priority === 'CRITICAL')?.count ?? 0;
  const resolutionRate =
    data.totalTickets > 0 ? Math.round((resolvedCount / data.totalTickets) * 100) : 0;
  const resolvedPct = data.totalTickets > 0 ? (resolvedCount / data.totalTickets) * 100 : 0;
  const inProgressPct = data.totalTickets > 0 ? (inProgressCount / data.totalTickets) * 100 : 0;
  const openPct = data.totalTickets > 0 ? (openCount / data.totalTickets) * 100 : 0;

  const priorityItems: BreakdownItem[] = data.byPriority.map((item, idx) => ({
    label: item.priority,
    count: item.count,
    color: PRIORITY_COLORS[idx] ?? ACCENT,
  }));

  const statusItems: BreakdownItem[] = [
    { label: 'Open', count: openCount, color: STATUS_COLORS[0] },
    { label: 'In Progress', count: inProgressCount, color: STATUS_COLORS[1] },
    { label: 'Resolved', count: resolvedCount, color: STATUS_COLORS[2] },
  ];

  const categoryChartData = {
    labels: data.byCategory.map((item) => item.categoryName),
    datasets: [
      {
        label: 'Tickets',
        data: data.byCategory.map((item) => item.count),
        backgroundColor: ACCENT,
        borderRadius: 4,
        maxBarThickness: 48,
      },
    ],
  };

  const priorityChartData = {
    labels: priorityItems.map((item) => item.label),
    datasets: [
      {
        data: priorityItems.map((item) => item.count),
        backgroundColor: priorityItems.map((item) => item.color),
        borderColor: CARD_BG,
        borderWidth: 2,
      },
    ],
  };

  const statusChartData = {
    labels: statusItems.map((item) => item.label),
    datasets: [
      {
        data: statusItems.map((item) => item.count),
        backgroundColor: statusItems.map((item) => item.color),
        borderColor: CARD_BG,
        borderWidth: 2,
      },
    ],
  };

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Analytics & Certifications"
        subtitle="Metrics scoped to your certified technical categories."
        actions={
          <>
            <Button
              type="button"
              variant="outline-secondary"
              className="d-inline-flex align-items-center justify-content-center gap-2"
              disabled={analyticsQuery.isFetching}
              onClick={() => void analyticsQuery.refetch()}
            >
              <RefreshIcon size={15} />
              <span>{analyticsQuery.isFetching ? 'Refreshing...' : 'Refresh'}</span>
            </Button>
            <Link
              to="/admin"
              className="btn btn-outline-secondary d-inline-flex align-items-center justify-content-center gap-2"
            >
              <ArrowLeftIcon size={15} />
              <span>Back to Admin Board</span>
            </Link>
          </>
        }
      />

      <Row className="g-3 mb-4">
        <Col xs={6} lg={3}>
          <StatCard
            label="Total Certified"
            value={data.totalTickets}
            accentClass="kpi-accent-neutral"
            icon={<TicketIcon size={16} />}
          />
        </Col>
        <Col xs={6} lg={3}>
          <StatCard
            label="Open"
            value={openCount}
            accentClass="kpi-accent-primary"
            tone="text-primary"
            icon={<ClockIcon size={16} />}
          />
        </Col>
        <Col xs={6} lg={3}>
          <StatCard
            label="In Progress"
            value={inProgressCount}
            accentClass="kpi-accent-info"
            tone="text-info"
            icon={<ClockIcon size={16} />}
          />
        </Col>
        <Col xs={6} lg={3}>
          <StatCard
            label="Resolved"
            value={resolvedCount}
            accentClass="kpi-accent-success"
            tone="text-success"
            icon={<CheckCircleIcon size={16} />}
          />
        </Col>
      </Row>

      <Card className="mb-4">
        <Card.Header className="py-3">
          <h2 className="h6 mb-0 text-body-emphasis">Active Administrator Certifications</h2>
        </Card.Header>
        <Card.Body>
          {data.certifications.length === 0 ? (
            <p className="text-body-secondary mb-0">
              No active certifications assigned to this account.
            </p>
          ) : (
            <Row className="g-3">
              {data.certifications.map((cert) => (
                <Col key={cert.id} xs={12} sm={6} lg={3}>
                  <div className="border rounded p-3 h-100 bg-body-tertiary">
                    <div className="d-flex align-items-center gap-2 text-primary mb-1">
                      <ShieldIcon size={16} />
                      <span className="fw-semibold text-body-emphasis">{cert.name}</span>
                    </div>
                    <div className="small text-body-secondary tabular-nums">
                      Certified {new Date(cert.certifiedAt).toLocaleDateString()}
                    </div>
                  </div>
                </Col>
              ))}
            </Row>
          )}
        </Card.Body>
      </Card>

      <Row className="g-4">
        <Col lg={7}>
          <Card className="h-100">
            <Card.Header className="py-3">
              <h2 className="h6 mb-0 text-body-emphasis">Distribution by Category</h2>
            </Card.Header>
            <Card.Body>
              {data.byCategory.length === 0 ? (
                <div className="text-body-secondary text-center py-4">No certified categories.</div>
              ) : (
                <div className="chart-bar-wrap">
                  <Bar
                    data={categoryChartData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: { legend: { display: false } },
                      scales: {
                        x: { grid: { display: false } },
                        y: { beginAtZero: true, ticks: { precision: 0 } },
                      },
                    }}
                  />
                </div>
              )}
            </Card.Body>
          </Card>
        </Col>

        <Col lg={5}>
          <Card className="h-100">
            <Card.Header className="py-3">
              <h2 className="h6 mb-0 text-body-emphasis">Resolution Overview</h2>
            </Card.Header>
            <Card.Body className="d-flex flex-column justify-content-between gap-4">
              <div>
                <div className="d-flex justify-content-between align-items-baseline mb-2">
                  <span className="small text-body-secondary">Resolution Rate</span>
                  <span className="h3 mb-0 fw-semibold text-success tabular-nums">
                    {resolutionRate}%
                  </span>
                </div>
                <ProgressBar style={{ height: '10px', backgroundColor: '#1a2535' }}>
                  <ProgressBar variant="success" now={resolvedPct} key="resolved" />
                  <ProgressBar variant="info" now={inProgressPct} key="in-progress" />
                  <ProgressBar variant="primary" now={openPct} key="open" />
                </ProgressBar>
                <div className="small text-body-secondary mt-2 tabular-nums">
                  {resolvedCount} of {data.totalTickets} certified tickets resolved
                </div>
              </div>

              <div className="d-flex flex-column gap-2 small">
                <div className="d-flex justify-content-between align-items-center py-1 border-bottom">
                  <span className="text-body-secondary">Active Queue (Open + In Progress)</span>
                  <span className="fw-semibold text-body-emphasis tabular-nums">
                    {openCount + inProgressCount}
                  </span>
                </div>
                <div className="d-flex justify-content-between align-items-center py-1 border-bottom">
                  <span className="text-body-secondary">Critical Priority</span>
                  <span className="fw-semibold text-danger tabular-nums">{criticalCount}</span>
                </div>
                <div className="d-flex justify-content-between align-items-center py-1">
                  <span className="text-body-secondary">Certified Domains</span>
                  <span className="fw-semibold text-body-emphasis tabular-nums">
                    {data.certifications.length}
                  </span>
                </div>
              </div>
            </Card.Body>
          </Card>
        </Col>

        <Col lg={6}>
          <Card className="h-100">
            <Card.Header className="py-3">
              <h2 className="h6 mb-0 text-body-emphasis">Distribution by Priority</h2>
            </Card.Header>
            <Card.Body className="d-flex flex-column flex-sm-row align-items-center gap-4">
              <div className="chart-doughnut-wrap">
                <Doughnut data={priorityChartData} options={doughnutOptions} />
              </div>
              <BreakdownList items={priorityItems} total={data.totalTickets} />
            </Card.Body>
          </Card>
        </Col>

        <Col lg={6}>
          <Card className="h-100">
            <Card.Header className="py-3">
              <h2 className="h6 mb-0 text-body-emphasis">Distribution by Status</h2>
            </Card.Header>
            <Card.Body className="d-flex flex-column flex-sm-row align-items-center gap-4">
              <div className="chart-doughnut-wrap">
                <Doughnut data={statusChartData} options={doughnutOptions} />
              </div>
              <BreakdownList items={statusItems} total={data.totalTickets} />
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </>
  );
}
