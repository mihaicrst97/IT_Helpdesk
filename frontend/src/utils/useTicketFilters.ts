import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { TicketPriority, TicketStatus } from '../types/api';

const VALID_STATUSES: ReadonlySet<string> = new Set<TicketStatus>([
  'OPEN',
  'IN_PROGRESS',
  'RESOLVED',
]);
const VALID_PRIORITIES: ReadonlySet<string> = new Set<TicketPriority>([
  'LOW',
  'MEDIUM',
  'CRITICAL',
]);

function parseStatus(value: string | null): TicketStatus | '' {
  return value && VALID_STATUSES.has(value) ? (value as TicketStatus) : '';
}

function parsePriority(value: string | null): TicketPriority | '' {
  return value && VALID_PRIORITIES.has(value) ? (value as TicketPriority) : '';
}

function parsePage(value: string | null): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : 1;
}

export function useTicketFilters() {
  const [searchParams, setSearchParams] = useSearchParams();

  const urlSearch = searchParams.get('search') ?? '';
  const status = parseStatus(searchParams.get('status'));
  const priority = parsePriority(searchParams.get('priority'));
  const categoryId = searchParams.get('categoryId') ?? '';
  const page = parsePage(searchParams.get('page'));

  const [searchInput, setSearchInput] = useState(urlSearch);
  const lastPushedSearchRef = useRef(urlSearch);

  useEffect(() => {
    if (urlSearch === lastPushedSearchRef.current) {
      return;
    }
    lastPushedSearchRef.current = urlSearch;
    setSearchInput(urlSearch);
  }, [urlSearch]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchParams(
        (prev) => {
          const current = prev.get('search') ?? '';
          if (current === searchInput) {
            return prev;
          }
          lastPushedSearchRef.current = searchInput;
          const next = new URLSearchParams(prev);
          if (searchInput) {
            next.set('search', searchInput);
          } else {
            next.delete('search');
          }
          next.delete('page');
          return next;
        },
        { replace: true },
      );
    }, 250);

    return () => window.clearTimeout(timer);
  }, [searchInput, setSearchParams]);

  const setStatus = useCallback(
    (nextStatus: TicketStatus | '') => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (nextStatus) {
            next.set('status', nextStatus);
          } else {
            next.delete('status');
          }
          next.delete('page');
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const setPriority = useCallback(
    (nextPriority: TicketPriority | '') => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (nextPriority) {
            next.set('priority', nextPriority);
          } else {
            next.delete('priority');
          }
          next.delete('page');
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const setCategoryId = useCallback(
    (nextCategoryId: string) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (nextCategoryId) {
            next.set('categoryId', nextCategoryId);
          } else {
            next.delete('categoryId');
          }
          next.delete('page');
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const setPage = useCallback(
    (nextPage: number) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (nextPage > 1) {
            next.set('page', String(nextPage));
          } else {
            next.delete('page');
          }
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const resetFilters = useCallback(() => {
    lastPushedSearchRef.current = '';
    setSearchInput('');
    setSearchParams({}, { replace: true });
  }, [setSearchParams]);

  const activeFilterCount = [status, priority, categoryId].filter(Boolean).length;
  const hasFilters = Boolean(searchInput || urlSearch || activeFilterCount > 0);

  return {
    searchInput,
    setSearchInput,
    debouncedSearch: urlSearch,
    status,
    setStatus,
    priority,
    setPriority,
    categoryId,
    setCategoryId,
    page,
    setPage,
    activeFilterCount,
    hasFilters,
    resetFilters,
  };
}
