import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useI18n } from '../contexts/LanguageContext';

interface TablePaginationProps {
  totalItems: number;
  page: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
  pageSizeOptions?: number[];
  itemLabel?: string;
  compact?: boolean;
}

export const TablePagination: React.FC<TablePaginationProps> = ({
  totalItems,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [5, 8, 10, 20, 50],
  itemLabel,
  compact = false,
}) => {
  const { t } = useI18n();
  const resolvedItemLabel = itemLabel ?? t('pagination.defaultItem');
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startItem = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endItem = Math.min(totalItems, safePage * pageSize);

  const normalizedOptions = pageSizeOptions.includes(pageSize)
    ? pageSizeOptions
    : [...pageSizeOptions, pageSize].sort((a, b) => a - b);

  const pageNumbers: (number | 'ellipsis')[] = [];
  if (totalPages <= 5) {
    for (let i = 1; i <= totalPages; i++) pageNumbers.push(i);
  } else {
    pageNumbers.push(1);
    if (safePage > 3) pageNumbers.push('ellipsis');
    const start = Math.max(2, safePage - 1);
    const end = Math.min(totalPages - 1, safePage + 1);
    for (let i = start; i <= end; i++) pageNumbers.push(i);
    if (safePage < totalPages - 2) pageNumbers.push('ellipsis');
    pageNumbers.push(totalPages);
  }

  return (
    <div
      className={`shrink-0 border-t border-outline-variant/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-on-surface-variant bg-surface-container-lowest ${
        compact ? 'px-3.5 py-2' : 'px-4 py-2.5'
      }`}
    >
      {/* Range & Page Limit Selector */}
      <div className="flex flex-wrap items-center gap-3">
        <span>
          {t('pagination.showing')}{' '}
          <strong className="text-on-surface tabular-nums">
            {startItem}–{endItem}
          </strong>{' '}
          / <strong className="text-on-surface tabular-nums">{totalItems}</strong> {resolvedItemLabel}
        </span>

        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-on-surface-variant">
          <span>{t('pagination.rows')}</span>
          <select
            value={pageSize}
            onChange={(e) => {
              onPageSizeChange(Number(e.target.value));
              onPageChange(1);
            }}
            aria-label={t('pagination.rowsPerPageAria')}
            className="h-8 px-2 rounded-lg border border-outline-variant/60 bg-surface-container-low text-xs font-bold text-on-surface focus:outline-none focus:border-primary tabular-nums"
          >
            {normalizedOptions.map((opt) => (
              <option key={opt} value={opt}>
                {t('pagination.perPage', { n: opt })}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Pagination Controls */}
      <div className="flex items-center gap-1 self-end sm:self-auto">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          className="h-8 px-2.5 rounded-lg border border-outline-variant/60 font-bold text-on-surface disabled:opacity-40 hover:bg-surface-container-low inline-flex items-center gap-1 transition-colors"
        >
          <ChevronLeft className="w-[15px] h-[15px]" />
          {!compact && <span>{t('pagination.prev')}</span>}
        </button>

        {!compact &&
          pageNumbers.map((item, idx) =>
            item === 'ellipsis' ? (
              <span key={`el-${idx}`} className="px-1.5 text-outline">
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                onClick={() => onPageChange(item)}
                className={`min-w-[32px] h-8 px-2 rounded-lg text-xs font-bold tabular-nums transition-colors ${
                  item === safePage
                    ? 'bg-primary text-white shadow-xs'
                    : 'border border-outline-variant/50 text-on-surface-variant hover:bg-surface-container-low'
                }`}
              >
                {item}
              </button>
            )
          )}

        {compact && (
          <span className="px-2 font-bold text-on-surface tabular-nums">
            {safePage} / {totalPages}
          </span>
        )}

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
          className="h-8 px-2.5 rounded-lg border border-outline-variant/60 font-bold text-on-surface disabled:opacity-40 hover:bg-surface-container-low inline-flex items-center gap-1 transition-colors"
        >
          {!compact && <span>{t('pagination.next')}</span>}
          <ChevronRight className="w-[15px] h-[15px]" />
        </button>
      </div>
    </div>
  );
};
