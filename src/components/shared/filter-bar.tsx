'use client';

import React from 'react';
import { X, Filter } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AppButton } from './app-button';

export interface FilterOption {
  label: string;
  value: string;
}

export interface FilterGroup {
  id: string;
  label: string;
  options: FilterOption[];
  value: string;
  onChange: (val: string) => void;
  allLabel?: string;
}

interface FilterBarProps {
  filters: FilterGroup[];
  onReset: () => void;
  className?: string;
  children?: React.ReactNode; // e.g. search input
}

export function FilterBar({ filters, onReset, className, children }: FilterBarProps) {
  const activeFilters = filters.filter((f) => f.value && f.value !== 'all');

  const getDefaultAllLabel = (label: string) => {
    if (label.toLowerCase().endsWith('y')) {
      return `All ${label.slice(0, -1)}ies`;
    }
    if (label.toLowerCase().endsWith('s')) {
      return `All ${label}es`;
    }
    return `All ${label}s`;
  };

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Left side: Search or custom controls */}
        <div className="w-full lg:max-w-md shrink-0">{children}</div>

        {/* Right side: Filter dropdowns */}
        <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto lg:justify-end">
          {filters.map((filter) => (
            <div key={filter.id} className="relative flex-1 sm:flex-initial min-w-[130px]">
              <select
                value={filter.value}
                onChange={(e) => filter.onChange(e.target.value)}
                className="w-full h-9 px-3 pr-8 bg-white border border-[#E6DCD0] rounded-lg text-xs font-semibold text-[#2B1A1F] focus:outline-none focus:ring-2 focus:ring-[#D4622B] focus:border-transparent transition-all cursor-pointer appearance-none shadow-2xs hover:border-[#D4622B]/40"
              >
                <option value="all">
                  {filter.allLabel || getDefaultAllLabel(filter.label)}
                </option>
                {filter.options.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-[#6B5A5F]">
                <Filter className="w-3.5 h-3.5 opacity-60" />
              </div>
            </div>
          ))}

          {activeFilters.length > 0 && (
            <AppButton
              variant="ghost"
              size="sm"
              onClick={onReset}
              className="h-9 px-2.5 text-xs text-[#B3382C] hover:text-[#992F24] hover:bg-[#B3382C]/10 font-semibold shrink-0"
            >
              Clear all
            </AppButton>
          )}
        </div>
      </div>

      {/* Active filter chips */}
      {activeFilters.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#E6DCD0]/40">
          <span className="text-xs text-[#6B5A5F] font-semibold mr-1">Active Filters:</span>
          {activeFilters.map((f) => {
            const opt = f.options.find((o) => o.value === f.value);
            return (
              <span
                key={f.id}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#F6DCCB] text-[#D4622B] border border-[#D4622B]/20 shadow-2xs"
              >
                <span>
                  {f.label}: {opt?.label || f.value}
                </span>
                <button
                  type="button"
                  onClick={() => f.onChange('all')}
                  className="hover:opacity-75 focus:outline-none p-0.5 rounded-full hover:bg-[#D4622B]/10"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
