import { ReactNode, useCallback, useMemo, useRef, useState } from 'react';
import { Toast, ToastContainer } from 'react-bootstrap';
import { ToastContext, ToastTone } from './toast-context';

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextIdRef = useRef(1);

  const showToast = useCallback((message: string, tone: ToastTone = 'primary') => {
    const id = nextIdRef.current;
    nextIdRef.current += 1;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
  }, []);

  const removeToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastContainer position="bottom-end" className="p-3 position-fixed" style={{ zIndex: 1080 }}>
        {toasts.map((item) => (
          <Toast
            key={item.id}
            animation={false}
            autohide
            delay={3000}
            role="status"
            aria-live="polite"
            className={`app-toast app-toast-${item.tone}`}
            onClose={() => removeToast(item.id)}
          >
            <Toast.Body className="d-flex justify-content-between align-items-center gap-3 py-2 px-3">
              <span className="small text-body-emphasis">{item.message}</span>
              <button
                type="button"
                className="btn-close btn-close-white"
                style={{ fontSize: '0.65rem' }}
                aria-label="Close notification"
                onClick={() => removeToast(item.id)}
              />
            </Toast.Body>
          </Toast>
        ))}
      </ToastContainer>
    </ToastContext.Provider>
  );
}
