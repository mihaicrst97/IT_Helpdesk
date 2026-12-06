import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Fragment, useEffect, useState } from 'react';
import { Alert, Button, Card, Col, Form, ListGroup, Row } from 'react-bootstrap';
import { useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router-dom';
import { z } from 'zod';
import { extractApiError } from '../api/client';
import { addTicketCommentApi, fetchTicketByIdApi, updateTicketStatusApi } from '../api/endpoints';
import { ArrowLeftIcon, ClockIcon, CopyIcon, RefreshIcon, UserIcon } from '../components/Icons';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { CategoryBadge, PriorityBadge, RoleBadge, StatusBadge } from '../components/StatusBadges';
import { useAuth } from '../context/useAuth';
import { useToast } from '../context/useToast';
import { TicketStatus } from '../types/api';
import { formatRelativeTime, formatStatusLabel, getInitials } from '../utils/format';
import { useDocumentTitle } from '../utils/useDocumentTitle';

const commentSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Comment cannot be empty')
    .max(2000, 'Comment must be at most 2000 characters'),
});

type CommentFormValues = z.infer<typeof commentSchema>;

const LIFECYCLE_STEPS: Array<{ status: TicketStatus; label: string }> = [
  { status: 'OPEN', label: 'Open' },
  { status: 'IN_PROGRESS', label: 'In Progress' },
  { status: 'RESOLVED', label: 'Resolved' },
];

function getLifecycleStepIndex(status: TicketStatus): number {
  return LIFECYCLE_STEPS.findIndex((step) => step.status === status);
}

export function TicketDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [selectedStatus, setSelectedStatus] = useState<TicketStatus>('OPEN');
  const [actionError, setActionError] = useState<string | null>(null);

  const ticketQuery = useQuery({
    queryKey: ['ticket', id],
    queryFn: () => fetchTicketByIdApi(id ?? ''),
    enabled: Boolean(id),
    refetchInterval: 15_000,
  });

  useDocumentTitle(
    ticketQuery.data
      ? `#${ticketQuery.data.id.slice(0, 8)} ${ticketQuery.data.title}`
      : 'Ticket Details',
  );

  useEffect(() => {
    if (ticketQuery.data) {
      setSelectedStatus(ticketQuery.data.status);
    }
  }, [ticketQuery.data]);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<CommentFormValues>({
    resolver: zodResolver(commentSchema),
  });

  const commentLength = watch('content')?.length ?? 0;
  const commentCounterTone =
    commentLength > 2000
      ? 'text-danger'
      : commentLength >= 1700
        ? 'text-warning'
        : 'text-body-secondary';

  const statusMutation = useMutation({
    mutationFn: (nextStatus: TicketStatus) => updateTicketStatusApi(id ?? '', nextStatus),
    onSuccess: async (_data, nextStatus) => {
      setActionError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['ticket', id] }),
        queryClient.invalidateQueries({ queryKey: ['user-tickets'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-tickets'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-analytics'] }),
      ]);
      showToast(`Status updated to ${formatStatusLabel(nextStatus)}.`, 'success');
    },
    onError: (error: unknown) => {
      setActionError(extractApiError(error, 'Failed to update ticket status.'));
    },
  });

  const commentMutation = useMutation({
    mutationFn: (content: string) => addTicketCommentApi(id ?? '', content),
    onSuccess: async () => {
      setActionError(null);
      reset();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['ticket', id] }),
        queryClient.invalidateQueries({ queryKey: ['user-tickets'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-tickets'] }),
      ]);
      showToast('Comment posted.', 'success');
    },
    onError: (error: unknown) => {
      setActionError(extractApiError(error, 'Failed to post comment.'));
    },
  });

  const backPath = user?.role === 'ADMIN' ? '/admin' : '/dashboard';

  if (ticketQuery.isLoading) {
    return <LoadingSpinner label="Loading ticket..." />;
  }

  if (ticketQuery.isError || !ticketQuery.data) {
    return (
      <div>
        <Alert variant="danger">
          {extractApiError(ticketQuery.error, 'Ticket could not be loaded.')}
        </Alert>
        <Link to={backPath} className="btn btn-outline-secondary">
          Go Back
        </Link>
      </div>
    );
  }

  const ticket = ticketQuery.data;
  const isCertifiedAdmin =
    user?.role === 'ADMIN' && user.certifications.some((cert) => cert.id === ticket.category.id);

  function onCommentSubmit(values: CommentFormValues): void {
    setActionError(null);
    commentMutation.mutate(values.content);
  }

  async function handleCopyTicketId(): Promise<void> {
    try {
      await navigator.clipboard.writeText(ticket.id);
      showToast('Ticket ID copied.', 'primary');
    } catch {
      showToast('Unable to copy ticket ID.', 'danger');
    }
  }

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <Link
          to={backPath}
          className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-2"
        >
          <ArrowLeftIcon size={14} />
          <span>Back to List</span>
        </Link>
        <div className="d-flex align-items-center gap-2">
          <Button
            type="button"
            variant="outline-secondary"
            size="sm"
            className="d-inline-flex align-items-center gap-1"
            disabled={ticketQuery.isFetching}
            onClick={() => void ticketQuery.refetch()}
          >
            <RefreshIcon size={13} />
            <span>{ticketQuery.isFetching ? 'Refreshing...' : 'Refresh'}</span>
          </Button>
          <Button
            type="button"
            variant="outline-secondary"
            size="sm"
            className="d-inline-flex align-items-center gap-1 ticket-id-tag"
            title="Copy full ticket ID"
            onClick={() => void handleCopyTicketId()}
          >
            <span>#{ticket.id.slice(0, 8)}</span>
            <CopyIcon size={13} />
          </Button>
        </div>
      </div>

      {actionError && <Alert variant="danger">{actionError}</Alert>}

      <Card className="mb-4">
        <Card.Body className="p-3 p-sm-4">
          <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
            <CategoryBadge name={ticket.category.name} />
            <PriorityBadge priority={ticket.priority} />
            <StatusBadge status={ticket.status} testId="ticket-status-badge" />
          </div>
          <h1 className="h4 mb-0 text-body-emphasis fw-semibold text-break">{ticket.title}</h1>

          <div className="ticket-stepper" aria-label="Ticket lifecycle">
            {LIFECYCLE_STEPS.map((step, index) => {
              const currentIndex = getLifecycleStepIndex(ticket.status);
              const isDone =
                index < currentIndex || (ticket.status === 'RESOLVED' && index === currentIndex);
              const isActive = !isDone && index === currentIndex;
              const stepClass = isDone
                ? 'stepper-step stepper-step-done'
                : isActive
                  ? 'stepper-step stepper-step-active'
                  : 'stepper-step';

              return (
                <Fragment key={step.status}>
                  {index > 0 && (
                    <div
                      className={`stepper-line${index <= currentIndex ? ' stepper-line-done' : ''}`}
                    />
                  )}
                  <div className={stepClass}>
                    <span className="stepper-node" aria-hidden="true">
                      {isDone ? '✓' : index + 1}
                    </span>
                    <span>{step.label}</span>
                  </div>
                </Fragment>
              );
            })}
          </div>
        </Card.Body>
      </Card>

      <Row className="g-4">
        <Col lg={8} className="order-2 order-lg-1">
          <Card className="mb-4">
            <Card.Header className="py-3">
              <h2 className="h6 mb-0 text-body-emphasis">Description</h2>
            </Card.Header>
            <Card.Body className="p-3 p-sm-4">
              <p className="mb-0 text-pre-wrap text-break">{ticket.description}</p>
            </Card.Body>
          </Card>

          <Card>
            <Card.Header className="py-3">
              <h2 className="h6 mb-0 text-body-emphasis tabular-nums">
                Discussion Thread ({ticket.comments.length})
              </h2>
            </Card.Header>
            <ListGroup variant="flush">
              {ticket.comments.length === 0 ? (
                <ListGroup.Item className="text-body-secondary py-4 text-center">
                  No comments yet.
                </ListGroup.Item>
              ) : (
                ticket.comments.map((comment) => (
                  <ListGroup.Item
                    key={comment.id}
                    className={`comment-item${comment.author.role === 'ADMIN' ? ' comment-item-admin' : ''}`}
                  >
                    <div className="d-flex align-items-start gap-2 gap-sm-3">
                      <span className="avatar-initials avatar-initials-sm mt-1">
                        {getInitials(comment.author.fullName)}
                      </span>
                      <div className="min-w-0 flex-grow-1">
                        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
                          <div className="d-flex flex-wrap align-items-center gap-2">
                            <span className="fw-semibold text-body-emphasis">
                              {comment.author.fullName}
                            </span>
                            <RoleBadge role={comment.author.role} />
                          </div>
                          <time
                            dateTime={comment.createdAt}
                            title={new Date(comment.createdAt).toLocaleString()}
                            className="text-body-secondary small tabular-nums"
                          >
                            {formatRelativeTime(comment.createdAt)}
                          </time>
                        </div>
                        <p className="mb-0 text-pre-wrap text-break">{comment.content}</p>
                      </div>
                    </div>
                  </ListGroup.Item>
                ))
              )}
            </ListGroup>
            <Card.Footer className="p-3 p-sm-4">
              <Form onSubmit={handleSubmit(onCommentSubmit)} noValidate>
                <Form.Group className="mb-3" controlId="ticket-comment-input">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <Form.Label className="small fw-semibold mb-0">Add a Comment</Form.Label>
                    <span className={`small tabular-nums ${commentCounterTone}`}>
                      {commentLength} / 2000
                    </span>
                  </div>
                  <Form.Control
                    as="textarea"
                    rows={3}
                    placeholder="Write a troubleshooting update or question"
                    isInvalid={Boolean(errors.content)}
                    onKeyDown={(e) => {
                      if (
                        (e.ctrlKey || e.metaKey) &&
                        e.key === 'Enter' &&
                        !commentMutation.isPending
                      ) {
                        e.preventDefault();
                        void handleSubmit(onCommentSubmit)();
                      }
                    }}
                    {...register('content')}
                  />
                  <Form.Control.Feedback type="invalid">
                    {errors.content?.message}
                  </Form.Control.Feedback>
                </Form.Group>
                <div className="d-flex flex-column-reverse flex-sm-row justify-content-between align-items-stretch align-items-sm-center gap-2">
                  <span className="text-body-secondary small d-none d-md-inline">
                    Press <kbd className="kbd-hint">Ctrl+Enter</kbd> to post
                  </span>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    className="ms-sm-auto"
                    disabled={commentMutation.isPending}
                  >
                    {commentMutation.isPending ? 'Posting...' : 'Post Comment'}
                  </Button>
                </div>
              </Form>
            </Card.Footer>
          </Card>
        </Col>

        <Col lg={4} className="order-1 order-lg-2">
          {isCertifiedAdmin && (
            <Card className="mb-4">
              <Card.Header className="py-3">
                <h2 className="h6 mb-0 text-body-emphasis">Update Status</h2>
              </Card.Header>
              <Card.Body>
                <Form.Select
                  aria-label="Ticket Status"
                  data-testid="detail-status-select"
                  className="mb-2"
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value as TicketStatus)}
                  disabled={statusMutation.isPending}
                >
                  <option value="OPEN">Open</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="RESOLVED">Resolved</option>
                </Form.Select>
                <Button
                  variant="primary"
                  className="w-100"
                  disabled={statusMutation.isPending || selectedStatus === ticket.status}
                  onClick={() => statusMutation.mutate(selectedStatus)}
                >
                  {statusMutation.isPending ? 'Saving...' : 'Update Status'}
                </Button>
              </Card.Body>
            </Card>
          )}

          <Card>
            <Card.Header className="py-3">
              <h2 className="h6 mb-0 text-body-emphasis">Details</h2>
            </Card.Header>
            <Card.Body className="small">
              <div className="detail-row">
                <div className="text-body-secondary d-flex align-items-center gap-1">
                  <UserIcon size={14} />
                  <span>Reporter</span>
                </div>
                <div className="text-body-emphasis fw-medium">{ticket.author.fullName}</div>
                <div className="text-body-secondary text-break">{ticket.author.email}</div>
              </div>

              <div className="detail-row">
                <div className="text-body-secondary">Assigned Admin</div>
                <div className="text-body-emphasis">
                  {ticket.assignedAdmin ? ticket.assignedAdmin.fullName : 'Unassigned'}
                </div>
              </div>

              <div className="detail-row">
                <div className="text-body-secondary d-flex align-items-center gap-1">
                  <ClockIcon size={14} />
                  <span>Created</span>
                </div>
                <div className="text-body-emphasis tabular-nums">
                  {new Date(ticket.createdAt).toLocaleString()}
                </div>
              </div>

              <div className="detail-row">
                <div className="text-body-secondary">Last Updated</div>
                <div className="text-body-emphasis tabular-nums">
                  {new Date(ticket.updatedAt).toLocaleString()}
                </div>
              </div>
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </>
  );
}
