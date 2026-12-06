import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Alert, Button, Card, Col, Form, InputGroup, Row, Table } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { extractApiError } from '../api/client';
import { fetchAdminTicketsApi, updateTicketStatusApi } from '../api/endpoints';
import {
  ChartIcon,
  DownloadIcon,
  FilterIcon,
  RefreshIcon,
  SearchIcon,
  ShieldIcon,
} from '../components/Icons';
import { PageHeader } from '../components/PageHeader';
import { CategoryBadge, PriorityBadge, StatusBadge } from '../components/StatusBadges';
import { TablePagination } from '../components/TablePagination';
import { EmptyState, TicketTableSkeleton } from '../components/TableState';
import { useAuth } from '../context/useAuth';
import { useToast } from '../context/useToast';
import { TicketPriority, TicketStatus } from '../types/api';
import { exportTicketsToCsv } from '../utils/csv';
import { formatRelativeTime, formatStatusLabel, getInitials } from '../utils/format';
import { useDocumentTitle } from '../utils/useDocumentTitle';
import { useSearchShortcut } from '../utils/useSearchShortcut';
import { useTicketFilters } from '../utils/useTicketFilters';

const STATUS_TABS: Array<{ value: TicketStatus | ''; label: string }> = [
  { value: '', label: 'All' },
  { value: 'OPEN', label: 'Open' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'RESOLVED', label: 'Resolved' },
];

export function AdminBoardPage() {
  useDocumentTitle('Admin Board');

  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const searchInputRef = useRef<HTMLInputElement>(null);
  useSearchShortcut(searchInputRef);

  const {
    searchInput,
    setSearchInput,
    debouncedSearch,
    status,
    setStatus,
    priority,
    setPriority,
    categoryId,
    setCategoryId,
    page,
    setPage,
    activeFilterCount,
    hasFilters,
    resetFilters,
  } = useTicketFilters();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const ticketsQuery = useQuery({
    queryKey: ['admin-tickets', { search: debouncedSearch, status, priority, categoryId, page }],
    queryFn: () =>
      fetchAdminTicketsApi({
        search: debouncedSearch,
        status,
        priority,
        categoryId,
        page,
        limit: 10,
      }),
    refetchInterval: 15_000,
  });

  const statusMutation = useMutation({
    mutationFn: (vars: { ticketId: string; status: TicketStatus }) =>
      updateTicketStatusApi(vars.ticketId, vars.status),
    onSuccess: async (_data, vars) => {
      setStatusError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-tickets'] }),
        queryClient.invalidateQueries({ queryKey: ['user-tickets'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-analytics'] }),
        queryClient.invalidateQueries({ queryKey: ['ticket'] }),
      ]);
      showToast(`Status updated to ${formatStatusLabel(vars.status)}.`, 'success');
    },
    onError: (error: unknown) => {
      setStatusError(extractApiError(error, 'Failed to update ticket status.'));
    },
  });

  const certifications = user?.certifications ?? [];
  const tickets = ticketsQuery.data?.tickets ?? [];
  const pagination = ticketsQuery.data?.pagination;

  function handleExportCsv(): void {
    exportTicketsToCsv(tickets, 'admin-tickets');
    showToast(
      `Exported ${tickets.length} ticket${tickets.length === 1 ? '' : 's'} to CSV.`,
      'primary',
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Admin Management Board"
        subtitle="Showing tickets matching your certified technical domains."
        actions={
          <>
            <Button
              type="button"
              variant="outline-secondary"
              className="d-inline-flex align-items-center justify-content-center gap-2"
              disabled={ticketsQuery.isFetching}
              onClick={() => void ticketsQuery.refetch()}
            >
              <RefreshIcon size={15} />
              <span>{ticketsQuery.isFetching ? 'Refreshing...' : 'Refresh'}</span>
            </Button>
            <Link
              to="/analytics"
              className="btn btn-outline-primary d-inline-flex align-items-center justify-content-center gap-2"
            >
              <ChartIcon size={16} />
              <span>View Analytics</span>
            </Link>
          </>
        }
      >
        <div className="d-flex flex-wrap align-items-center gap-2 mt-2">
          <span className="small text-body-secondary">Active Certifications:</span>
          {certifications.length === 0 ? (
            <span className="small text-danger-emphasis">None assigned</span>
          ) : (
            certifications.map((cert) => <CategoryBadge key={cert.id} name={cert.name} />)
          )}
        </div>
      </PageHeader>

      {statusError && <Alert variant="danger">{statusError}</Alert>}

      <Card>
        <Card.Header className="py-3">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <div className="status-tabs" role="tablist" aria-label="Filter by status">
              {STATUS_TABS.map((tab) => (
                <button
                  key={tab.label}
                  type="button"
                  role="tab"
                  aria-selected={status === tab.value}
                  className={`status-tab${status === tab.value ? ' active' : ''}`}
                  onClick={() => setStatus(tab.value)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <Button
              type="button"
              variant="outline-secondary"
              size="sm"
              className="d-inline-flex align-items-center gap-1 flex-shrink-0"
              disabled={tickets.length === 0}
              onClick={handleExportCsv}
            >
              <DownloadIcon size={14} />
              <span>Export CSV</span>
            </Button>
          </div>

          <Row className="g-2 align-items-end">
            <Col xs={12} md={4}>
              <div className="d-flex gap-2">
                <div className="flex-grow-1">
                  <Form.Group controlId="admin-search">
                    <Form.Label className="small text-body-secondary mb-1">Search</Form.Label>
                    <InputGroup>
                      <InputGroup.Text>
                        <SearchIcon size={15} />
                      </InputGroup.Text>
                      <Form.Control
                        ref={searchInputRef}
                        type="text"
                        placeholder="Title or description"
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                      />
                      <InputGroup.Text className="d-none d-md-flex">
                        <kbd className="kbd-hint">/</kbd>
                      </InputGroup.Text>
                    </InputGroup>
                  </Form.Group>
                </div>
                <div className="d-md-none align-self-end">
                  <Button
                    type="button"
                    variant={
                      filtersOpen || activeFilterCount > 0 ? 'outline-primary' : 'outline-secondary'
                    }
                    className="d-inline-flex align-items-center gap-1"
                    style={{ minHeight: '44px' }}
                    aria-expanded={filtersOpen}
                    onClick={() => setFiltersOpen((prev) => !prev)}
                  >
                    <FilterIcon size={15} />
                    <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
                  </Button>
                </div>
              </div>
            </Col>

            <Col xs={12} md={8}>
              <div className={filtersOpen ? 'mt-1 mt-md-0' : 'd-none d-md-block'}>
                <Row className="g-2 align-items-end">
                  <Col xs={12} sm={4} md={3}>
                    <Form.Group controlId="admin-status">
                      <Form.Label className="small text-body-secondary mb-1">Status</Form.Label>
                      <Form.Select
                        value={status}
                        onChange={(e) => setStatus(e.target.value as TicketStatus | '')}
                      >
                        <option value="">All</option>
                        <option value="OPEN">Open</option>
                        <option value="IN_PROGRESS">In Progress</option>
                        <option value="RESOLVED">Resolved</option>
                      </Form.Select>
                    </Form.Group>
                  </Col>
                  <Col xs={12} sm={4} md={3}>
                    <Form.Group controlId="admin-priority">
                      <Form.Label className="small text-body-secondary mb-1">Priority</Form.Label>
                      <Form.Select
                        value={priority}
                        onChange={(e) => setPriority(e.target.value as TicketPriority | '')}
                      >
                        <option value="">All</option>
                        <option value="LOW">LOW</option>
                        <option value="MEDIUM">MEDIUM</option>
                        <option value="CRITICAL">CRITICAL</option>
                      </Form.Select>
                    </Form.Group>
                  </Col>
                  <Col xs={12} sm={4} md={3}>
                    <Form.Group controlId="admin-category">
                      <Form.Label className="small text-body-secondary mb-1">Category</Form.Label>
                      <Form.Select
                        value={categoryId}
                        onChange={(e) => setCategoryId(e.target.value)}
                      >
                        <option value="">All Certified</option>
                        {certifications.map((cert) => (
                          <option key={cert.id} value={cert.id}>
                            {cert.name}
                          </option>
                        ))}
                      </Form.Select>
                    </Form.Group>
                  </Col>
                  <Col xs={12} md={3}>
                    <Button
                      variant="outline-secondary"
                      className="w-100"
                      onClick={resetFilters}
                      disabled={!hasFilters}
                    >
                      Reset
                    </Button>
                  </Col>
                </Row>
              </div>
            </Col>
          </Row>
        </Card.Header>

        <Card.Body className="p-0">
          {ticketsQuery.isLoading ? (
            <TicketTableSkeleton columns={7} />
          ) : ticketsQuery.isError ? (
            <Alert variant="danger" className="m-3">
              {extractApiError(ticketsQuery.error, 'Failed to load admin tickets.')}
            </Alert>
          ) : tickets.length === 0 ? (
            <EmptyState
              icon={<ShieldIcon size={20} />}
              title="No tickets match your certifications."
              description={
                hasFilters
                  ? 'Try clearing your filters to view all tickets in your certified domains.'
                  : 'All caught up. New tickets in your certified categories will appear here.'
              }
              action={
                hasFilters ? (
                  <Button variant="outline-secondary" size="sm" onClick={resetFilters}>
                    Reset Filters
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              <div className="d-none d-md-block">
                <Table
                  responsive
                  hover
                  className="mb-0 align-middle"
                  data-testid="admin-tickets-table"
                >
                  <thead>
                    <tr>
                      <th className="ps-3">Ticket</th>
                      <th>Reporter</th>
                      <th>Category</th>
                      <th>Priority</th>
                      <th>Status</th>
                      <th>Update Status</th>
                      <th className="pe-3">Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tickets.map((ticket) => (
                      <tr
                        key={ticket.id}
                        className={
                          ticket.priority === 'CRITICAL' ? 'ticket-row-critical' : undefined
                        }
                      >
                        <td className="ps-3">
                          <Link
                            to={`/tickets/${ticket.id}`}
                            className="text-decoration-none fw-medium d-inline-block mb-1"
                          >
                            {ticket.title}
                          </Link>
                          <div className="ticket-id-tag">#{ticket.id.slice(0, 8)}</div>
                        </td>
                        <td className="small">
                          <div className="d-flex align-items-center gap-2">
                            <span className="avatar-initials avatar-initials-xs">
                              {getInitials(ticket.author.fullName)}
                            </span>
                            <span>{ticket.author.fullName}</span>
                          </div>
                        </td>
                        <td>
                          <CategoryBadge name={ticket.category.name} />
                        </td>
                        <td>
                          <PriorityBadge priority={ticket.priority} />
                        </td>
                        <td>
                          <StatusBadge status={ticket.status} />
                        </td>
                        <td style={{ minWidth: '150px' }}>
                          <Form.Select
                            size="sm"
                            aria-label={`Status for ${ticket.title}`}
                            data-testid="status-select"
                            value={ticket.status}
                            disabled={statusMutation.isPending}
                            onChange={(e) =>
                              statusMutation.mutate({
                                ticketId: ticket.id,
                                status: e.target.value as TicketStatus,
                              })
                            }
                          >
                            <option value="OPEN">OPEN</option>
                            <option value="IN_PROGRESS">IN PROGRESS</option>
                            <option value="RESOLVED">RESOLVED</option>
                          </Form.Select>
                        </td>
                        <td className="pe-3 text-body-secondary small text-nowrap tabular-nums">
                          <time
                            dateTime={ticket.createdAt}
                            title={new Date(ticket.createdAt).toLocaleString()}
                          >
                            {formatRelativeTime(ticket.createdAt)}
                          </time>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>

              <div className="d-md-none">
                {tickets.map((ticket) => (
                  <div
                    key={ticket.id}
                    className={`ticket-card${ticket.priority === 'CRITICAL' ? ' ticket-card-critical' : ''}`}
                  >
                    <div className="d-flex justify-content-between align-items-center gap-2 mb-1">
                      <span className="ticket-id-tag">#{ticket.id.slice(0, 8)}</span>
                      <time
                        dateTime={ticket.createdAt}
                        title={new Date(ticket.createdAt).toLocaleString()}
                        className="text-body-secondary small tabular-nums"
                      >
                        {formatRelativeTime(ticket.createdAt)}
                      </time>
                    </div>
                    <Link
                      to={`/tickets/${ticket.id}`}
                      className="text-decoration-none fw-semibold d-block mb-1 text-break"
                    >
                      {ticket.title}
                    </Link>
                    <div className="d-flex align-items-center gap-2 text-body-secondary small mb-2">
                      <span className="avatar-initials avatar-initials-xs">
                        {getInitials(ticket.author.fullName)}
                      </span>
                      <span>{ticket.author.fullName}</span>
                    </div>
                    <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
                      <CategoryBadge name={ticket.category.name} />
                      <PriorityBadge priority={ticket.priority} />
                      <StatusBadge status={ticket.status} />
                    </div>
                    <Form.Select
                      size="sm"
                      aria-label={`Update status for ${ticket.title}`}
                      value={ticket.status}
                      disabled={statusMutation.isPending}
                      onChange={(e) =>
                        statusMutation.mutate({
                          ticketId: ticket.id,
                          status: e.target.value as TicketStatus,
                        })
                      }
                    >
                      <option value="OPEN">OPEN</option>
                      <option value="IN_PROGRESS">IN PROGRESS</option>
                      <option value="RESOLVED">RESOLVED</option>
                    </Form.Select>
                  </div>
                ))}
              </div>
            </>
          )}
        </Card.Body>

        {pagination && pagination.total > 0 && (
          <Card.Footer className="py-2">
            <TablePagination pagination={pagination} onPageChange={setPage} />
          </Card.Footer>
        )}
      </Card>
    </>
  );
}
