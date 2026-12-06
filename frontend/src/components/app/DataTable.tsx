import React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, RefreshCw } from 'lucide-react';
import { EmptyState } from './EmptyState';
import { TableSkeleton } from './Skeleton';

export interface ColumnDef<T> {
  key: string;
  header: string;
  sortable?: boolean;
  align?: 'left' | 'right';
  className?: string;
  render: (row: T) => React.ReactNode;
}

interface DataTableProps<T> {
  columns: ColumnDef<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  onSort?: (key: string) => void;
  onRowClick?: (row: T) => void;
  mobileCard?: (row: T) => React.ReactNode;
  page?: number;
  pageSize?: number;
  total?: number;
  onPageChange?: (page: number) => void;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading = false,
  error = null,
  onRetry,
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting your search or filter criteria.',
  emptyAction,
  sortBy,
  sortDir,
  onSort,
  onRowClick,
  mobileCard,
  page = 1,
  pageSize = 25,
  total,
  onPageChange,
}: DataTableProps<T>) {
  if (loading) return <TableSkeleton />;

  if (error) {
    return (
      <EmptyState
        variant="error"
        title="Unable to load records"
        description={error}
        action={
          onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-[8px] px-[14px] py-[8px] rounded bg-primary text-on-primary text-[14px] font-medium hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <RefreshCw className="w-[14px] h-[14px]" />
              Retry
            </button>
          )
        }
      />
    );
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  const totalItems = total ?? rows.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  return (
    <div className="space-y-[12px]">
      {/* Mobile card list */}
      {mobileCard && (
        <div className="md:hidden border border-outline bg-surface divide-y divide-outline">
          {rows.map((row) => (
            <div
              key={rowKey(row)}
              onClick={() => onRowClick?.(row)}
              className={onRowClick ? 'cursor-pointer hover:bg-surface-soft p-[14px]' : 'p-[14px]'}
            >
              {mobileCard(row)}
            </div>
          ))}
        </div>
      )}

      {/* Desktop/Tablet table */}
      <div
        className={`${mobileCard ? 'hidden md:block' : 'block'} border border-outline bg-surface overflow-x-auto`}
      >
        <table className="w-full border-collapse text-left">
          <thead className="bg-surface-soft border-b border-outline sticky top-0 z-10">
            <tr>
              {columns.map((col) => {
                const isSorted = sortBy === col.key;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    className={`px-[14px] py-[10px] font-mono text-[11px] uppercase tracking-[0.06em] font-medium text-on-surface-secondary whitespace-nowrap ${
                      col.align === 'right' ? 'text-right' : ''
                    } ${col.className ?? ''}`}
                  >
                    {col.sortable && onSort ? (
                      <button
                        type="button"
                        onClick={() => onSort(col.key)}
                        className="inline-flex items-center gap-[5px] hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-tag"
                      >
                        <span>{col.header}</span>
                        {isSorted ? (
                          sortDir === 'asc' ? (
                            <ArrowUp className="w-[12px] h-[12px] text-primary" />
                          ) : (
                            <ArrowDown className="w-[12px] h-[12px] text-primary" />
                          )
                        ) : (
                          <ArrowUpDown className="w-[12px] h-[12px] opacity-50" />
                        )}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-outline">
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={() => onRowClick?.(row)}
                tabIndex={onRowClick ? 0 : undefined}
                onKeyDown={(e) => {
                  if (onRowClick && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onRowClick(row);
                  }
                }}
                className={`min-h-[54px] transition-colors ${
                  onRowClick
                    ? 'cursor-pointer hover:bg-primary-tint/35 focus-visible:outline-none focus-visible:bg-primary-tint/50'
                    : ''
                }`}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`px-[14px] py-[12px] text-[14px] text-on-surface align-middle ${
                      col.align === 'right' ? 'text-right' : ''
                    } ${col.className ?? ''}`}
                  >
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {onPageChange && totalPages > 1 && (
        <div className="flex items-center justify-between text-[13px] text-on-surface-secondary">
          <span className="font-mono text-[12px] tabular-nums">
            Page {page} of {totalPages} · {totalItems} record(s)
          </span>
          <div className="flex items-center gap-[8px]">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              className="px-[10px] py-[5px] border border-outline rounded text-[13px] disabled:opacity-40 hover:bg-surface-soft"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
              className="px-[10px] py-[5px] border border-outline rounded text-[13px] disabled:opacity-40 hover:bg-surface-soft"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
