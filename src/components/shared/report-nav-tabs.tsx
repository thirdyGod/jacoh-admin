'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PieChart, BarChart3, Grid3x3 } from 'lucide-react';
import { cn } from '@/lib/utils';

const REPORT_TABS = [
  {
    href: '/reports/consolidated',
    label: 'Consolidated Report',
    description: 'Cross-division overview',
    icon: PieChart,
  },
  {
    href: '/reports/organization',
    label: 'Organization Report',
    description: 'Single-division deep dive',
    icon: BarChart3,
  },
  {
    href: '/reports/olap',
    label: 'OLAP Explorer',
    description: 'Pivot & drill-down cube',
    icon: Grid3x3,
  },
];

export function ReportNavTabs({ className }: { className?: string }) {
  const pathname = usePathname();

  return (
    <div
      className={cn(
        'inline-flex flex-wrap items-center gap-1.5 p-1.5 bg-white border border-[#E6DCD0] rounded-xl shadow-2xs mb-6',
        className
      )}
      role="tablist"
      aria-label="Analytics report views"
    >
      {REPORT_TABS.map((tab) => {
        const isActive = pathname === tab.href;
        const Icon = tab.icon;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            role="tab"
            aria-selected={isActive}
            className={cn(
              'inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all',
              isActive
                ? 'bg-[#5A1A2E] text-white shadow-xs'
                : 'text-[#6B5A5F] hover:text-[#5A1A2E] hover:bg-[#FBF8F3]'
            )}
          >
            <Icon className={cn('w-3.5 h-3.5', isActive ? 'text-[#F6DCCB]' : 'text-[#D4622B]')} />
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </div>
  );
}
