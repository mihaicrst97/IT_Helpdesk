import { Card, Container } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { useDocumentTitle } from '../utils/useDocumentTitle';

export function NotFoundPage() {
  useDocumentTitle('Page Not Found');
  const { user } = useAuth();

  const homePath = !user ? '/login' : user.role === 'ADMIN' ? '/admin' : '/dashboard';

  return (
    <Container className="min-vh-100 d-flex align-items-center justify-content-center py-5">
      <Card style={{ maxWidth: '420px', width: '100%' }}>
        <Card.Body className="p-4 text-center">
          <div className="font-mono h2 text-primary mb-2">404</div>
          <h1 className="h4 text-body-emphasis mb-2">Page not found</h1>
          <p className="text-body-secondary small mb-4">
            The requested route does not exist or may have been moved.
          </p>
          <Link to={homePath} className="btn btn-primary">
            Return Home
          </Link>
        </Card.Body>
      </Card>
    </Container>
  );
}
