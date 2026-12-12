'use client';

import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import { ArrowUpDown, ArrowUp, ArrowDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { AppButton } from './app-button';

export interface Column<T> {
  key: string;
  header: string;
  render?: (item: T) => React.ReactNode;
  sortable?: boolean;
  align?: 'left' | 'center' | 'right';
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyField: keyof T;
  isLoading?: boolean;
  pageSize?: number;
  emptyState?: {
    title: string;
    description: string;
    actionLabel?: string;
    onAction?: () => void;
  };
  onRowClick?: (item: T) => void;
}

export function DataTable<T extends Record<string, any>>({
  columns,
  data,
  keyField,
  isLoading = false,
  pageSize = 10,
  emptyState = {
    title: 'No records found',
    description: 'There are no items matching the criteria.',
  },
  onRowClick,
}: DataTableProps<T>) {
  const [currentPage, setCurrentPage] = useState(1);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const handleSort = (key: string) => {
    if (sortKey === key) {
      if (sortDirection === 'asc') {
        setSortDirection('desc');
      } else {
        setSortKey(null);
      }
    } else {
      setSortKey(key);
      setSortDirection('asc');
    }
  };

  // Sorted data
  const sortedData = React.useMemo(() => {
    if (!sortKey) return data;
    return [...data].sort((a, b) => {
      const aVal = a[sortKey];
      const bVal = b[sortKey];
      if (aVal === bVal) return 0;
      if (aVal === null || aVal === undefined) return 1;
      if (bVal === null || bVal === undefined) return -1;
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return sortDirection === 'asc' ? aVal - bVal : bVal - aVal;
      }
      const strA = String(aVal).toLowerCase();
      const strB = String(bVal).toLowerCase();
      return sortDirection === 'asc' ? strA.localeCompare(strB) : strB.localeCompare(strA);
    });
  }, [data, sortKey, sortDirection]);

  // Paginated data
  const totalPages = Math.max(1, Math.ceil(sortedData.length / pageSize));
  const paginatedData = React.useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedData.slice(start, start + pageSize);
  }, [sortedData, currentPage, pageSize]);

  // Loading skeleton
  if (isLoading) {
    return (
      <div className="bg-white rounded-xl border border-[#E6DCD0] overflow-hidden shadow-xs">
        <div className="bg-[#F5EFE6] px-6 py-3.5 border-b border-[#E6DCD0]">
          <div className="h-4 bg-[#E6DCD0]/60 rounded w-1/4 animate-pulse" />
        </div>
        <div className="divide-y divide-[#E6DCD0]/60">
          {[...Array(pageSize)].map((_, i) => (
            <div key={i} className="px-6 py-4 flex gap-4 items-center">
              <div className="h-4 bg-stone-100 rounded w-1/5 animate-pulse" />
              <div className="h-4 bg-stone-100 rounded w-1/3 animate-pulse" />
              <div className="h-4 bg-stone-100 rounded w-1/4 animate-pulse" />
              <div className="h-4 bg-stone-100 rounded w-1/6 animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Empty state
  if (data.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-[#E6DCD0] p-12 text-center shadow-xs">
        <div className="w-12 h-12 rounded-full bg-[#F6DCCB] text-[#D4622B] mx-auto flex items-center justify-center font-bold text-lg mb-3">
          !
        </div>
        <h3 className="text-base font-semibold text-[#5A1A2E]">{emptyState.title}</h3>
        <p className="text-sm text-[#6B5A5F] mt-1 max-w-sm mx-auto">{emptyState.description}</p>
        {emptyState.actionLabel && emptyState.onAction && (
          <div className="mt-4">
            <AppButton variant="secondary" size="sm" onClick={emptyState.onAction}>
              {emptyState.actionLabel}
            </AppButton>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-[#E6DCD0] overflow-hidden shadow-xs flex flex-col">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] text-left border-collapse text-sm">
          <thead>
            <tr className="bg-[#FAF6F0] border-b border-[#E6DCD0] text-[#5A1A2E] font-bold">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={cn(
                    'px-4 py-3.5 tracking-wider text-[11px] uppercase whitespace-nowrap',
                    col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left',
                    col.sortable && 'cursor-pointer hover:bg-[#F1E8DF] select-none transition-colors',
                    col.className
                  )}
                  onClick={() => col.sortable && handleSort(col.key)}
                >
                  <div
                    className={cn(
                      'inline-flex items-center gap-1.5',
                      col.align === 'right' && 'justify-end w-full',
                      col.align === 'center' && 'justify-center w-full'
                    )}
                  >
                    <span>{col.header}</span>
                    {col.sortable && (
                      <span className="text-[#6B5A5F]/70">
                        {sortKey === col.key ? (
                          sortDirection === 'asc' ? (
                            <ArrowUp className="w-3.5 h-3.5 text-[#D4622B]" />
                          ) : (
                            <ArrowDown className="w-3.5 h-3.5 text-[#D4622B]" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 opacity-50" />
                        )}
                      </span>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E6DCD0]/60">
            {paginatedData.map((row) => (
              <tr
                key={String(row[keyField])}
                onClick={() => onRowClick && onRowClick(row)}
                className={cn(
                  'transition-colors duration-150',
                  onRowClick ? 'cursor-pointer hover:bg-[#FBF8F3]' : 'hover:bg-[#FBF8F3]/60'
                )}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={cn(
                      'px-4 py-3.5 text-[#2B1A1F] align-middle',
                      col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left',
                      col.className
                    )}
                  >
                    {col.render ? col.render(row) : row[col.key] ?? '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination Controls */}
      <div className="px-4 py-3 border-t border-[#E6DCD0] bg-white flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#6B5A5F]">
        <div>
          Showing <span className="font-semibold text-[#2B1A1F]">{(currentPage - 1) * pageSize + 1}</span> to{' '}
          <span className="font-semibold text-[#2B1A1F]">
            {Math.min(currentPage * pageSize, sortedData.length)}
          </span>{' '}
          of <span className="font-semibold text-[#2B1A1F]">{sortedData.length}</span> entries
        </div>

        {totalPages > 1 && (
          <div className="flex items-center gap-1.5">
            <AppButton
              variant="ghost"
              size="sm"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="h-7 px-2"
            >
              <ChevronLeft className="w-4 h-4 mr-0.5" />
              Previous
            </AppButton>

            <span className="px-2 font-medium text-[#2B1A1F]">
              Page {currentPage} of {totalPages}
            </span>

            <AppButton
              variant="ghost"
              size="sm"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="h-7 px-2"
            >
              Next
              <ChevronRight className="w-4 h-4 ml-0.5" />
            </AppButton>
          </div>
        )}
      </div>
    </div>
  );
}
