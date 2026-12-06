import { Component, ErrorInfo, ReactNode } from 'react';
import { Button, Card, Container } from 'react-bootstrap';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Unhandled UI error:', error, info);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <Container className="min-vh-100 d-flex align-items-center justify-content-center py-5">
          <Card style={{ maxWidth: '440px', width: '100%' }}>
            <Card.Body className="p-4 text-center">
              <div className="font-mono small text-danger mb-2">APPLICATION ERROR</div>
              <h1 className="h4 text-body-emphasis mb-2">Something went wrong</h1>
              <p className="text-body-secondary small mb-4">
                An unexpected rendering error occurred. Reload the page to continue.
              </p>
              <Button variant="primary" onClick={() => window.location.reload()}>
                Reload Page
              </Button>
            </Card.Body>
          </Card>
        </Container>
      );
    }

    return this.props.children;
  }
}
