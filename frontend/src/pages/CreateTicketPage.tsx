import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Button, Card, Col, Form, Row, Spinner } from 'react-bootstrap';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { extractApiError } from '../api/client';
import { createTicketApi, fetchCategoriesApi } from '../api/endpoints';
import { ArrowLeftIcon } from '../components/Icons';
import { PageHeader } from '../components/PageHeader';
import { PriorityBadge } from '../components/StatusBadges';
import { useToast } from '../context/useToast';
import { useDocumentTitle } from '../utils/useDocumentTitle';

const createTicketSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Title must be at least 3 characters')
    .max(150, 'Title must be at most 150 characters'),
  categoryId: z.string().uuid('Please select a category'),
  priority: z.enum(['LOW', 'MEDIUM', 'CRITICAL']),
  description: z
    .string()
    .trim()
    .min(5, 'Description must be at least 5 characters')
    .max(5000, 'Description must be at most 5000 characters'),
});

type CreateTicketFormValues = z.infer<typeof createTicketSchema>;

export function CreateTicketPage() {
  useDocumentTitle('New Ticket');

  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategoriesApi,
  });

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<CreateTicketFormValues>({
    resolver: zodResolver(createTicketSchema),
    defaultValues: {
      title: '',
      categoryId: '',
      priority: 'MEDIUM',
      description: '',
    },
  });

  const titleLength = watch('title')?.length ?? 0;
  const descriptionLength = watch('description')?.length ?? 0;

  function counterClass(length: number, max: number): string {
    if (length > max) {
      return 'text-danger';
    }
    if (length >= Math.floor(max * 0.85)) {
      return 'text-warning';
    }
    return 'text-body-secondary';
  }

  const createMutation = useMutation({
    mutationFn: createTicketApi,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['user-tickets'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-tickets'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-analytics'] }),
      ]);
      showToast('Support ticket submitted.', 'success');
      navigate('/dashboard');
    },
    onError: (error: unknown) => {
      setServerError(extractApiError(error, 'Failed to submit support ticket.'));
    },
  });

  function onSubmit(values: CreateTicketFormValues): void {
    setServerError(null);
    createMutation.mutate(values);
  }

  return (
    <>
      <PageHeader
        eyebrow="Workspace"
        title="Create Support Ticket"
        subtitle="Describe the issue and choose the category that best matches it."
        actions={
          <Link
            to="/dashboard"
            className="btn btn-outline-secondary d-inline-flex align-items-center justify-content-center gap-2"
          >
            <ArrowLeftIcon size={15} />
            <span>Back to My Tickets</span>
          </Link>
        }
      />

      <Row className="g-4">
        <Col lg={8}>
          <Card>
            <Card.Body className="p-4">
              {serverError && <Alert variant="danger">{serverError}</Alert>}
              {categoriesQuery.isError && (
                <Alert variant="danger">
                  {extractApiError(categoriesQuery.error, 'Unable to load categories.')}
                </Alert>
              )}

              <Form onSubmit={handleSubmit(onSubmit)} noValidate>
                <Form.Group className="mb-3" controlId="ticket-title">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <Form.Label className="mb-0">Title</Form.Label>
                    <span className={`small tabular-nums ${counterClass(titleLength, 150)}`}>
                      {titleLength} / 150
                    </span>
                  </div>
                  <Form.Control
                    type="text"
                    placeholder="Brief summary of the issue"
                    isInvalid={Boolean(errors.title)}
                    {...register('title')}
                  />
                  <Form.Control.Feedback type="invalid">
                    {errors.title?.message}
                  </Form.Control.Feedback>
                </Form.Group>

                <Row className="g-3 mb-3">
                  <Col md={6}>
                    <Form.Group controlId="ticket-category">
                      <Form.Label>Category</Form.Label>
                      <Form.Select
                        disabled={categoriesQuery.isLoading}
                        isInvalid={Boolean(errors.categoryId)}
                        {...register('categoryId')}
                      >
                        <option value="">Select a category</option>
                        {(categoriesQuery.data ?? []).map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.name}
                          </option>
                        ))}
                      </Form.Select>
                      <Form.Control.Feedback type="invalid">
                        {errors.categoryId?.message}
                      </Form.Control.Feedback>
                      <Form.Text className="text-body-secondary">
                        Routes the ticket to the matching support team.
                      </Form.Text>
                    </Form.Group>
                  </Col>

                  <Col md={6}>
                    <Form.Group controlId="ticket-priority">
                      <Form.Label>Priority</Form.Label>
                      <Form.Select isInvalid={Boolean(errors.priority)} {...register('priority')}>
                        <option value="LOW">LOW</option>
                        <option value="MEDIUM">MEDIUM</option>
                        <option value="CRITICAL">CRITICAL</option>
                      </Form.Select>
                      <Form.Control.Feedback type="invalid">
                        {errors.priority?.message}
                      </Form.Control.Feedback>
                      <Form.Text className="text-body-secondary">
                        Select CRITICAL only when work is fully blocked.
                      </Form.Text>
                    </Form.Group>
                  </Col>
                </Row>

                <Form.Group className="mb-4" controlId="ticket-description">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <Form.Label className="mb-0">Description</Form.Label>
                    <span className={`small tabular-nums ${counterClass(descriptionLength, 5000)}`}>
                      {descriptionLength} / 5000
                    </span>
                  </div>
                  <Form.Control
                    as="textarea"
                    rows={6}
                    placeholder="Steps to reproduce, workstation ID, or error details"
                    isInvalid={Boolean(errors.description)}
                    {...register('description')}
                  />
                  <Form.Control.Feedback type="invalid">
                    {errors.description?.message}
                  </Form.Control.Feedback>
                </Form.Group>

                <div className="d-flex flex-column-reverse flex-sm-row justify-content-end gap-2">
                  <Link to="/dashboard" className="btn btn-outline-secondary">
                    Cancel
                  </Link>
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={createMutation.isPending || categoriesQuery.isLoading}
                  >
                    {createMutation.isPending ? (
                      <>
                        <Spinner size="sm" animation="border" className="me-2" />
                        Submitting...
                      </>
                    ) : (
                      'Submit Ticket'
                    )}
                  </Button>
                </div>
              </Form>
            </Card.Body>
          </Card>
        </Col>

        <Col lg={4}>
          <Card>
            <Card.Header className="py-3">
              <h2 className="h6 mb-0 text-body-emphasis">Submission Guidelines</h2>
            </Card.Header>
            <Card.Body className="small">
              <div className="mb-3">
                <div
                  className="text-uppercase text-body-secondary fw-semibold mb-2"
                  style={{ fontSize: '0.7rem', letterSpacing: '0.06em' }}
                >
                  Priority Levels
                </div>
                <div>
                  <div className="guideline-item">
                    <div className="mb-1">
                      <PriorityBadge priority="LOW" />
                    </div>
                    <div className="text-body-secondary">
                      Minor inconvenience or general question with an available workaround.
                    </div>
                  </div>
                  <div className="guideline-item">
                    <div className="mb-1">
                      <PriorityBadge priority="MEDIUM" />
                    </div>
                    <div className="text-body-secondary">
                      Degraded tool, license request, or intermittent device issue.
                    </div>
                  </div>
                  <div className="guideline-item">
                    <div className="mb-1">
                      <PriorityBadge priority="CRITICAL" />
                    </div>
                    <div className="text-body-secondary">
                      Workstation outage, network loss, or blocker affecting production work.
                    </div>
                  </div>
                </div>
              </div>

              <div className="recessed-well">
                <div
                  className="text-uppercase text-body-secondary fw-semibold mb-2"
                  style={{ fontSize: '0.7rem', letterSpacing: '0.06em' }}
                >
                  Helpful Details
                </div>
                <ul className="text-body-secondary ps-3 mb-0 d-flex flex-column gap-1">
                  <li>Workstation hostname, asset tag, or room number.</li>
                  <li>Exact error message or application name and version.</li>
                  <li>Steps already attempted before submitting.</li>
                </ul>
              </div>
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </>
  );
}
