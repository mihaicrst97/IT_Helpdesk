import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Alert, Button, Form, Spinner } from 'react-bootstrap';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { extractApiError } from '../api/client';
import { loginApi } from '../api/endpoints';
import { AuthCard } from '../components/AuthCard';
import { useAuth } from '../context/useAuth';
import { useDocumentTitle } from '../utils/useDocumentTitle';

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

interface LocationState {
  from?: {
    pathname: string;
  };
}

const DEMO_ACCOUNTS = [
  { label: 'Standard User', email: 'user@helpdesk.local', password: 'Password123!' },
  { label: 'Hardware Admin', email: 'admin.hw@helpdesk.local', password: 'Admin123!' },
  { label: 'Licenses Admin', email: 'admin.lic@helpdesk.local', password: 'Admin123!' },
  { label: 'SW & Net Admin', email: 'admin.sw@helpdesk.local', password: 'Admin123!' },
] as const;

export function LoginPage() {
  useDocumentTitle('Sign In');

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showDemo, setShowDemo] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  function fillDemoAccount(email: string, password: string): void {
    setServerError(null);
    setValue('email', email, { shouldValidate: true });
    setValue('password', password, { shouldValidate: true });
  }

  async function onSubmit(values: LoginFormValues): Promise<void> {
    setServerError(null);
    try {
      const result = await loginApi(values);
      login(result);
      const state = location.state as LocationState | null;
      const target =
        state?.from?.pathname ?? (result.user.role === 'ADMIN' ? '/admin' : '/dashboard');
      navigate(target, { replace: true });
    } catch (error: unknown) {
      setServerError(extractApiError(error, 'Unable to sign in. Please check your credentials.'));
    }
  }

  return (
    <AuthCard
      title="Sign in"
      subtitle="Use your work account to manage and track support tickets."
      footer={
        <>
          Need an account? <Link to="/register">Register here</Link>
        </>
      }
    >
      {serverError && <Alert variant="danger">{serverError}</Alert>}

      <Form onSubmit={handleSubmit(onSubmit)} noValidate>
        <Form.Group className="mb-3" controlId="login-email">
          <Form.Label>Email</Form.Label>
          <Form.Control
            type="email"
            placeholder="user@helpdesk.local"
            autoComplete="email"
            isInvalid={Boolean(errors.email)}
            {...register('email')}
          />
          <Form.Control.Feedback type="invalid">{errors.email?.message}</Form.Control.Feedback>
        </Form.Group>

        <Form.Group className="mb-4" controlId="login-password">
          <Form.Label>Password</Form.Label>
          <Form.Control
            type="password"
            placeholder="Enter your password"
            autoComplete="current-password"
            isInvalid={Boolean(errors.password)}
            {...register('password')}
          />
          <Form.Control.Feedback type="invalid">{errors.password?.message}</Form.Control.Feedback>
        </Form.Group>

        <Button type="submit" variant="primary" className="w-100 py-2" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Spinner size="sm" animation="border" className="me-2" />
              Signing In...
            </>
          ) : (
            'Sign In'
          )}
        </Button>
      </Form>

      <div className="border-top pt-3 mt-3">
        <button
          type="button"
          className="btn btn-link btn-sm p-0 text-decoration-none text-body-secondary w-100 d-flex justify-content-between align-items-center"
          aria-expanded={showDemo}
          onClick={() => setShowDemo((prev) => !prev)}
        >
          <span>Demo accounts</span>
          <span>{showDemo ? 'Hide' : 'Show'}</span>
        </button>

        {showDemo && (
          <div className="d-grid gap-2 mt-2" style={{ gridTemplateColumns: '1fr 1fr' }}>
            {DEMO_ACCOUNTS.map((account) => (
              <Button
                key={account.email}
                type="button"
                variant="outline-secondary"
                size="sm"
                onClick={() => fillDemoAccount(account.email, account.password)}
              >
                {account.label}
              </Button>
            ))}
          </div>
        )}
      </div>
    </AuthCard>
  );
}
