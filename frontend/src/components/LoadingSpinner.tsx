import { Spinner } from 'react-bootstrap';

export function LoadingSpinner({
  label = 'Loading...',
  fullScreen = false,
}: {
  label?: string;
  fullScreen?: boolean;
}) {
  return (
    <div
      className={`d-flex justify-content-center align-items-center ${fullScreen ? 'min-vh-100' : 'py-5'}`}
    >
      <Spinner animation="border" role="status" variant="primary">
        <span className="visually-hidden">{label}</span>
      </Spinner>
    </div>
  );
}
