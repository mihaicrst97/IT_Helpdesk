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

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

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
    </AuthCard>
  );
}
