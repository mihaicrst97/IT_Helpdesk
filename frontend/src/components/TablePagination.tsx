import { Pagination } from 'react-bootstrap';
import { PaginationMeta } from '../types/api';

export function TablePagination({
  pagination,
  onPageChange,
}: {
  pagination: PaginationMeta;
  onPageChange: (page: number) => void;
}) {
  const { page, totalPages, total } = pagination;

  return (
    <div className="d-flex flex-column flex-sm-row justify-content-between align-items-center gap-2">
      <span className="text-body-secondary small tabular-nums">
        Page {page} of {Math.max(totalPages, 1)} ({total} total)
      </span>
      {totalPages > 1 && (
        <Pagination size="sm" className="mb-0 flex-wrap justify-content-center">
          <Pagination.Prev disabled={page <= 1} onClick={() => onPageChange(page - 1)} />
          {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
            <Pagination.Item
              key={pageNum}
              active={pageNum === page}
              onClick={() => onPageChange(pageNum)}
            >
              {pageNum}
            </Pagination.Item>
          ))}
          <Pagination.Next disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} />
        </Pagination>
      )}
    </div>
  );
}
