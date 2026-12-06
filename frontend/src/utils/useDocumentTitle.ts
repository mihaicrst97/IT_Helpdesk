import { useEffect } from 'react';

export function useDocumentTitle(title?: string): void {
  useEffect(() => {
    document.title = title ? `${title} | IT Helpdesk` : 'IT Helpdesk';
    return () => {
      document.title = 'IT Helpdesk';
    };
  }, [title]);
}
