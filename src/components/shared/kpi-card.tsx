import React from 'react';
import { cn } from '@/lib/utils';
import { TrendingUp, TrendingDown, Minus, ChevronDown } from 'lucide-react';

interface KPICardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  subtitle?: string;
  trendPct?: number;
  trendLabel?: string;
  accentColor?: string;
  className?: string;
  onClick?: () => void;
  isActive?: boolean;
  actionHint?: string;
}

export function KPICard({
  title,
  value,
  icon,
  subtitle,
  trendPct,
  trendLabel = 'vs last month',
  accentColor = '#5A1A2E',
  className,
  onClick,
  isActive = false,
  actionHint,
}: KPICardProps) {
  const isInteractive = Boolean(onClick);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!onClick) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick();
    }
  };

  return (
    <div
      role={isInteractive ? 'button' : undefined}
      tabIndex={isInteractive ? 0 : undefined}
      aria-expanded={isInteractive ? isActive : undefined}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      className={cn(
        'relative bg-white rounded-2xl border p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md overflow-hidden group text-left',
        isInteractive && 'cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#D4622B]/40',
        isActive
          ? 'border-[#5A1A2E] ring-2 ring-[#5A1A2E]/15 shadow-md -translate-y-0.5'
          : 'border-[#E6DCD0]',
        className
      )}
    >
      {/* Top accent line */}
      <div
        className={cn(
          'absolute top-0 left-0 right-0 transition-all',
          isActive ? 'h-1.5 opacity-100' : 'h-1 opacity-85 group-hover:opacity-100'
        )}
        style={{
          background: accentColor.includes('gradient')
            ? accentColor
            : `linear-gradient(90deg, ${accentColor} 0%, ${accentColor}88 100%)`,
        }}
      />

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B5A5F]">{title}</p>
          <div className="mt-2.5">
            <h3 className="text-2xl lg:text-3xl font-extrabold tracking-tight text-[#2B1A1F] leading-none">
              {value}
            </h3>
          </div>
        </div>
        <div
          className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 shadow-xs transition-transform duration-200 group-hover:scale-105"
          style={{
            background: `${accentColor}12`,
            color: accentColor,
            border: `1px solid ${accentColor}25`,
          }}
        >
          {icon}
        </div>
      </div>

      {(trendPct !== undefined || subtitle || isInteractive) && (
        <div className="mt-3.5 pt-2.5 border-t border-[#E6DCD0]/60 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            {trendPct !== undefined && (
              <span
                className={cn(
                  'inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-full text-[11px] shrink-0',
                  trendPct > 0
                    ? 'text-[#2D6A4F] bg-[#2D6A4F]/10 border border-[#2D6A4F]/20'
                    : trendPct < 0
                    ? 'text-[#B3382C] bg-[#B3382C]/10 border border-[#B3382C]/20'
                    : 'text-[#6B5A5F] bg-[#6B5A5F]/10 border border-[#6B5A5F]/20'
                )}
              >
                {trendPct > 0 ? (
                  <TrendingUp className="w-3 h-3" />
                ) : trendPct < 0 ? (
                  <TrendingDown className="w-3 h-3" />
                ) : (
                  <Minus className="w-3 h-3" />
                )}
                {Math.abs(trendPct)}%
              </span>
            )}
            <span className="text-[#6B5A5F] text-[11px] font-medium truncate">
              {subtitle || trendLabel}
            </span>
          </div>

          {isInteractive && (
            <span
              className={cn(
                'inline-flex items-center gap-0.5 text-[10px] font-bold uppercase tracking-wider shrink-0 transition-colors',
                isActive ? 'text-[#5A1A2E]' : 'text-[#6B5A5F] group-hover:text-[#D4622B]'
              )}
            >
              {actionHint && <span className="hidden xl:inline">{isActive ? 'Close' : actionHint}</span>}
              <ChevronDown
                className={cn(
                  'w-3.5 h-3.5 transition-transform duration-200',
                  isActive && 'rotate-180'
                )}
              />
            </span>
          )}
        </div>
      )}
    </div>
  );
}
