import { createContext } from 'react';

export type ToastTone = 'primary' | 'success' | 'danger';

export interface ToastContextValue {
  showToast: (message: string, tone?: ToastTone) => void;
}

export const ToastContext = createContext<ToastContextValue | null>(null);
