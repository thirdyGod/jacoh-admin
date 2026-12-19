'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/context';
import { OrgLogo } from '@/components/shared/org-logo';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Search,
  LayoutDashboard,
  Building2,
  Package,
  Boxes,
  Receipt,
  UserCheck,
  Users,
  BarChart3,
  PieChart,
  Grid3x3,
  History,
  Settings,
  ArrowRight,
  Filter,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface CommandItem {
  id: string;
  group: 'Pages' | 'Divisions' | 'Scope Filter';
  label: string;
  description: string;
  keywords: string;
  orgCode?: string;
  icon?: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const router = useRouter();
  const { selectedOrgId, setSelectedOrgId } = useAuth();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onOpenChange]);

  // Reset search when opened/closed
  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [open]);

  const items: CommandItem[] = useMemo(() => {
    const navigate = (href: string) => {
      onOpenChange(false);
      router.push(href);
    };

    const setScope = (orgId: string | null) => {
      setSelectedOrgId(orgId);
      onOpenChange(false);
    };

    return [
      // Pages
      {
        id: 'nav-dashboard',
        group: 'Pages',
        label: 'Executive Dashboard',
        description: 'Consolidated KPIs, division scorecards, and executive PDF export',
        keywords: 'home overview kpi revenue summary pdf',
        icon: LayoutDashboard,
        onSelect: () => navigate('/dashboard'),
      },
      {
        id: 'nav-organizations',
        group: 'Pages',
        label: 'Organizations',
        description: 'Manage Strand & Co., JACOH Step, and JACOH Apparel divisions',
        keywords: 'divisions companies branches brands',
        icon: Building2,
        onSelect: () => navigate('/organizations'),
      },
      {
        id: 'nav-products',
        group: 'Pages',
        label: 'Products & Services',
        description: 'Catalog SKUs, categories, pricing, and margins across divisions',
        keywords: 'sku catalog items pricing margin',
        icon: Package,
        onSelect: () => navigate('/products'),
      },
      {
        id: 'nav-inventory',
        group: 'Pages',
        label: 'Inventory & Stock Levels',
        description: 'Monitor stock quantities, low-stock warnings, and depleted SKUs',
        keywords: 'stock warehouse reorder depleted alerts',
        icon: Boxes,
        onSelect: () => navigate('/inventory'),
      },
      {
        id: 'nav-transactions',
        group: 'Pages',
        label: 'Transactions',
        description: 'Sales ledger, order status, payment channels, and receipts',
        keywords: 'orders sales payments receipts refunds',
        icon: Receipt,
        onSelect: () => navigate('/transactions'),
      },
      {
        id: 'nav-customers',
        group: 'Pages',
        label: 'Customers',
        description: 'Customer directory and per-customer transaction history',
        keywords: 'buyers clients profiles history',
        icon: UserCheck,
        onSelect: () => navigate('/customers'),
      },
      {
        id: 'nav-users',
        group: 'Pages',
        label: 'Users & Staff',
        description: 'Manage staff accounts, roles, and locked account recovery',
        keywords: 'staff accounts admins locked password',
        icon: Users,
        onSelect: () => navigate('/users'),
      },
      {
        id: 'nav-report-consolidated',
        group: 'Pages',
        label: 'Consolidated Reports',
        description: 'Cross-division revenue comparison, market share, and trends',
        keywords: 'analytics charts comparison finance',
        icon: PieChart,
        onSelect: () => navigate('/reports/consolidated'),
      },
      {
        id: 'nav-report-org',
        group: 'Pages',
        label: 'Organization Reports',
        description: 'Deep-dive performance analytics for a single division',
        keywords: 'division analytics revenue breakdown',
        icon: BarChart3,
        onSelect: () => navigate('/reports/organization'),
      },
      {
        id: 'nav-report-olap',
        group: 'Pages',
        label: 'OLAP Explorer',
        description: 'Multi-dimensional pivot table, heatmap, and drill-down cube',
        keywords: 'pivot cube slice dice heatmap drilldown',
        icon: Grid3x3,
        onSelect: () => navigate('/reports/olap'),
      },
      {
        id: 'nav-activity',
        group: 'Pages',
        label: 'Activity Audit Logs',
        description: 'Chronological audit trail of administrative and system actions',
        keywords: 'audit history trail events security',
        icon: History,
        onSelect: () => navigate('/activity-logs'),
      },
      {
        id: 'nav-settings',
        group: 'Pages',
        label: 'System Settings',
        description: 'Portal preferences, data connections, and sync configuration',
        keywords: 'config preferences supabase sync',
        icon: Settings,
        onSelect: () => navigate('/settings'),
      },

      // Direct Division Shortcuts
      {
        id: 'div-hair',
        group: 'Divisions',
        label: 'Strand & Co. (HAIR) — Division Profile',
        description: 'View Strand & Co. revenue, catalog, and staff profile',
        keywords: 'strand hair salon profile division',
        orgCode: 'HAIR',
        onSelect: () => navigate('/organizations/org-hair'),
      },
      {
        id: 'div-shoe',
        group: 'Divisions',
        label: 'JACOH Step (SHOE) — Division Profile',
        description: 'View JACOH Step revenue, catalog, and staff profile',
        keywords: 'step shoe footwear profile division',
        orgCode: 'SHOE',
        onSelect: () => navigate('/organizations/org-shoe'),
      },
      {
        id: 'div-clothing',
        group: 'Divisions',
        label: 'JACOH Apparel (CLOTHING) — Division Profile',
        description: 'View JACOH Apparel revenue, catalog, and staff profile',
        keywords: 'apparel clothing fashion profile division',
        orgCode: 'CLOTHING',
        onSelect: () => navigate('/organizations/org-clothing'),
      },

      // Quick Scope Switching
      {
        id: 'scope-all',
        group: 'Scope Filter',
        label: 'Scope: All Organizations',
        description: selectedOrgId === null ? 'Currently active' : 'Show consolidated data across all 3 divisions',
        keywords: 'filter reset all organizations scope',
        icon: Filter,
        onSelect: () => setScope(null),
      },
      {
        id: 'scope-hair',
        group: 'Scope Filter',
        label: 'Scope: Filter to Strand & Co. (HAIR)',
        description: selectedOrgId === 'org-hair' ? 'Currently active' : 'Focus tables and filters on Strand & Co.',
        keywords: 'filter scope strand hair',
        orgCode: 'HAIR',
        onSelect: () => setScope('org-hair'),
      },
      {
        id: 'scope-shoe',
        group: 'Scope Filter',
        label: 'Scope: Filter to JACOH Step (SHOE)',
        description: selectedOrgId === 'org-shoe' ? 'Currently active' : 'Focus tables and filters on JACOH Step',
        keywords: 'filter scope step shoe',
        orgCode: 'SHOE',
        onSelect: () => setScope('org-shoe'),
      },
      {
        id: 'scope-clothing',
        group: 'Scope Filter',
        label: 'Scope: Filter to JACOH Apparel (CLOTHING)',
        description: selectedOrgId === 'org-clothing' ? 'Currently active' : 'Focus tables and filters on JACOH Apparel',
        keywords: 'filter scope apparel clothing',
        orgCode: 'CLOTHING',
        onSelect: () => setScope('org-clothing'),
      },
    ];
  }, [router, onOpenChange, selectedOrgId, setSelectedOrgId]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const grouped = useMemo(() => {
    const groups: Array<{ name: CommandItem['group']; entries: CommandItem[] }> = [];
    for (const groupName of ['Pages', 'Divisions', 'Scope Filter'] as const) {
      const entries = filteredItems.filter((i) => i.group === groupName);
      if (entries.length > 0) {
        groups.push({ name: groupName, entries });
      }
    }
    return groups;
  }, [filteredItems]);

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (filteredItems.length > 0 ? (prev + 1) % filteredItems.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        filteredItems.length > 0 ? (prev - 1 + filteredItems.length) % filteredItems.length : 0
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredItems[activeIndex]) {
        filteredItems[activeIndex].onSelect();
      } else if (query.trim()) {
        onOpenChange(false);
        router.push(`/products?search=${encodeURIComponent(query.trim())}`);
      }
    }
  };

  let runningIdx = -1;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl p-0 bg-white border-[#E6DCD0] rounded-2xl overflow-hidden shadow-2xl gap-0">
        <DialogTitle className="sr-only">Quick Command & Navigation Palette</DialogTitle>

        {/* Search Input Header */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#E6DCD0] bg-[#FBF8F3]">
          <Search className="w-4.5 h-4.5 text-[#D4622B] shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Jump to a page, division, or switch scope..."
            className="flex-1 bg-transparent text-sm text-[#2B1A1F] placeholder:text-[#6B5A5F]/70 focus:outline-none"
          />
          <kbd className="hidden sm:inline-flex px-1.5 py-0.5 text-[10px] font-bold text-[#6B5A5F] bg-white border border-[#E6DCD0] rounded shadow-2xs">
            ESC
          </kbd>
        </div>

        {/* Results List */}
        <div className="max-h-96 overflow-y-auto p-2 space-y-3">
          {grouped.length === 0 ? (
            <div className="py-10 px-4 text-center space-y-2">
              <Sparkles className="w-6 h-6 text-[#D4622B]/70 mx-auto" />
              <p className="text-sm font-semibold text-[#2B1A1F]">No matching commands</p>
              {query.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenChange(false);
                    router.push(`/products?search=${encodeURIComponent(query.trim())}`);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D4622B] hover:underline cursor-pointer"
                >
                  Search Products for &ldquo;{query.trim()}&rdquo; <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ) : (
            grouped.map((group) => (
              <div key={group.name} className="space-y-1">
                <p className="px-2.5 pt-1 text-[10px] font-bold uppercase tracking-wider text-[#6B5A5F]">
                  {group.name}
                </p>
                {group.entries.map((item) => {
                  runningIdx += 1;
                  const idx = runningIdx;
                  const isHighlighted = idx === activeIndex;
                  const Icon = item.icon;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={item.onSelect}
                      className={cn(
                        'w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer',
                        isHighlighted
                          ? 'bg-[#5A1A2E] text-white'
                          : 'text-[#2B1A1F] hover:bg-[#FBF8F3]'
                      )}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {item.orgCode ? (
                          <OrgLogo orgCode={item.orgCode} size="sm" />
                        ) : Icon ? (
                          <span
                            className={cn(
                              'w-7 h-7 rounded-lg flex items-center justify-center shrink-0',
                              isHighlighted
                                ? 'bg-white/15 text-[#F6DCCB]'
                                : 'bg-[#F5EFE6] text-[#5A1A2E]'
                            )}
                          >
                            <Icon className="w-4 h-4" />
                          </span>
                        ) : null}
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">{item.label}</p>
                          <p
                            className={cn(
                              'text-[11px] truncate',
                              isHighlighted ? 'text-white/75' : 'text-[#6B5A5F]'
                            )}
                          >
                            {item.description}
                          </p>
                        </div>
                      </div>
                      <ArrowRight
                        className={cn(
                          'w-3.5 h-3.5 shrink-0 transition-opacity',
                          isHighlighted ? 'opacity-100 text-[#F6DCCB]' : 'opacity-0'
                        )}
                      />
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Footer Hints */}
        <div className="px-4 py-2.5 border-t border-[#E6DCD0] bg-[#FBF8F3] flex items-center justify-between text-[11px] text-[#6B5A5F]">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="px-1 py-0.5 bg-white border border-[#E6DCD0] rounded text-[10px] font-semibold">↑↓</kbd>{' '}
              Navigate
            </span>
            <span>
              <kbd className="px-1 py-0.5 bg-white border border-[#E6DCD0] rounded text-[10px] font-semibold">↵</kbd>{' '}
              Open
            </span>
          </div>
          <span className="font-semibold text-[#5A1A2E]">JACOH Quick Command</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
