'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { OrgLogo } from '@/components/shared/org-logo';
import * as inventoryService from '@/lib/services/inventory.service';
import * as userService from '@/lib/services/user.service';
import {
  LayoutDashboard,
  Building2,
  Package,
  Users,
  UserCheck,
  Receipt,
  Boxes,
  BarChart3,
  PieChart,
  Grid3x3,
  History,
  Settings,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';

const STORAGE_KEY = 'jacoh-sidebar-collapsed';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  /** Called whenever the collapsed state changes so the shell can adjust padding */
  onCollapsedChange?: (collapsed: boolean) => void;
  syncVersion?: number;
}

export function Sidebar({ isOpen, onClose, onCollapsedChange, syncVersion = 0 }: SidebarProps) {
  const pathname = usePathname();

  // Live alert badge counts (read-only)
  const [lowStockCount, setLowStockCount] = useState(0);
  const [lockedUsersCount, setLockedUsersCount] = useState(0);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [lowStock, users] = await Promise.all([
          inventoryService.getLowStockItems(),
          userService.getUsers(),
        ]);
        if (!active) return;
        setLowStockCount(lowStock.length);
        setLockedUsersCount(users.filter((u) => u.status === 'locked').length);
      } catch {
        // Ignore silent badge load failures
      }
    })();
    return () => {
      active = false;
    };
  }, [syncVersion]);

  // Pinned-collapsed state (persisted)
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(STORAGE_KEY) === 'true';
  });

  // Hover-expanded state (only relevant when isCollapsed is true)
  const [isHovered, setIsHovered] = useState(false);

  // Sync persisted state on mount (handles SSR hydration)
  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY) === 'true';
    setIsCollapsed(stored);
  }, []);

  const toggleCollapsed = useCallback(() => {
    setIsCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem(STORAGE_KEY, String(next));
      onCollapsedChange?.(next);
      if (!next) setIsHovered(false); // reset hover when pinning open
      return next;
    });
  }, [onCollapsedChange]);

  // Notify parent on first render so padding is correct immediately
  useEffect(() => {
    onCollapsedChange?.(isCollapsed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Whether the sidebar is visually expanded on desktop
  const isExpanded = !isCollapsed || isHovered;

  const navGroups = [
    {
      group: 'Overview',
      items: [{ href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard }],
    },
    {
      group: 'Organizations',
      items: [{ href: '/organizations', label: 'Organizations', icon: Building2 }],
    },
    {
      group: 'Catalog',
      items: [{ href: '/products', label: 'Products / Services', icon: Package }],
    },
    {
      group: 'People',
      items: [
        { href: '/users', label: 'Users / Staff', icon: Users },
        { href: '/customers', label: 'Customers', icon: UserCheck },
      ],
    },
    {
      group: 'Operations',
      items: [
        { href: '/transactions', label: 'Transactions', icon: Receipt },
        { href: '/inventory', label: 'Inventory', icon: Boxes },
      ],
    },
    {
      group: 'Reports',
      items: [
        { href: '/reports/organization', label: 'Organization Reports', icon: BarChart3 },
        { href: '/reports/consolidated', label: 'Consolidated Reports', icon: PieChart },
        { href: '/reports/olap', label: 'OLAP Explorer', icon: Grid3x3 },
      ],
    },
    {
      group: 'System',
      items: [
        { href: '/activity-logs', label: 'Activity Logs', icon: History },
        { href: '/settings', label: 'Settings', icon: Settings },
      ],
    },
  ];

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden backdrop-blur-xs transition-opacity"
          onClick={onClose}
        />
      )}

      {/* Hover floating shadow — only when the rail is hover-expanded */}
      {isCollapsed && isHovered && (
        <div className="fixed inset-0 z-40 pointer-events-none lg:block hidden" aria-hidden />
      )}

      {/* Sidebar container */}
      <aside
        className={cn(
          'fixed top-0 bottom-0 left-0 z-50 bg-[#5A1A2E] text-white flex flex-col',
          'transition-all duration-200 ease-in-out lg:translate-x-0',
          // Width
          isExpanded ? 'w-64' : 'w-16',
          // Mobile open/close via translate
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
          // Floating shadow when hover-expanded from collapsed state
          isCollapsed && isHovered ? 'shadow-2xl' : 'shadow-lg',
        )}
        onMouseEnter={() => isCollapsed && setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {/* Brand Header */}
        <div className="h-16 px-4 border-b border-[#45131F] flex items-center justify-between shrink-0 overflow-hidden">
          <Link href="/dashboard" className="flex items-center gap-2.5 group min-w-0">
            {/* Logo — always visible */}
            <div className="relative w-8 h-8 rounded-xl overflow-hidden bg-[#F1E8DF] p-0.5 flex items-center justify-center shrink-0 shadow-md border border-white/20">
              <Image
                src="/jacoh-emblem.png"
                alt="JACOH Corp"
                width={32}
                height={32}
                className="object-contain"
                priority
              />
            </div>

            {/* Brand text — hidden when collapsed & not hovered */}
            <div
              className={cn(
                'flex flex-col transition-all duration-200 overflow-hidden',
                isExpanded ? 'opacity-100 max-w-[160px]' : 'opacity-0 max-w-0',
              )}
            >
              <span className="font-bold text-sm tracking-[0.16em] uppercase text-white group-hover:text-[#F6DCCB] transition-colors leading-tight whitespace-nowrap">
                JACOH CORP
              </span>
              <span className="text-[10px] text-[#F5EFE6]/70 font-semibold tracking-wider uppercase leading-tight whitespace-nowrap">
                Enterprise Admin
              </span>
            </div>
          </Link>

          {/* Desktop: collapse-toggle button */}
          <button
            type="button"
            onClick={toggleCollapsed}
            className={cn(
              'hidden lg:flex p-1.5 rounded-lg text-[#F5EFE6]/70 hover:text-white hover:bg-[#45131F] transition-colors shrink-0',
              !isExpanded && 'ml-auto',
            )}
            aria-label={isCollapsed ? 'Pin sidebar open' : 'Collapse sidebar'}
            title={isCollapsed ? 'Pin sidebar open' : 'Collapse sidebar'}
          >
            {isCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>

          {/* Mobile: close button */}
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-lg text-[#F5EFE6]/70 hover:text-white hover:bg-[#45131F] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation list */}
        <div className="flex-1 overflow-y-auto px-2 py-4 space-y-5 overflow-x-hidden">
          {navGroups.map((group) => (
            <div key={group.group} className="space-y-0.5">
              {/* Group header — only shown when expanded */}
              <p
                className={cn(
                  'px-3 text-[11px] font-semibold uppercase tracking-wider text-[#F5EFE6]/40 select-none transition-all duration-200 whitespace-nowrap overflow-hidden',
                  isExpanded ? 'opacity-100 h-5 mb-1' : 'opacity-0 h-0 mb-0',
                )}
              >
                {group.group}
              </p>

              {group.items.map((item) => {
                const isActive =
                  pathname === item.href ||
                  (item.href !== '/dashboard' && pathname.startsWith(item.href));
                const Icon = item.icon;
                const badgeCount =
                  item.href === '/inventory'
                    ? lowStockCount
                    : item.href === '/users'
                    ? lockedUsersCount
                    : 0;
                const badgeTone =
                  item.href === '/users'
                    ? 'bg-[#B3382C] text-white'
                    : 'bg-[#D4622B] text-white';

                return (
                  <div key={item.href} className="relative group/item">
                    <Link
                      href={item.href}
                      onClick={() => onClose()}
                      className={cn(
                        'flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-all duration-150 relative select-none',
                        isExpanded ? 'justify-start' : 'justify-center',
                        isActive
                          ? 'bg-[#6E2239] text-white font-semibold border-l-4 border-[#D4622B] shadow-2xs'
                          : 'text-[#F5EFE6]/80 hover:bg-[#4E1727] hover:text-white',
                      )}
                    >
                      <Icon
                        className={cn(
                          'w-4 h-4 shrink-0 transition-colors',
                          isActive ? 'text-[#D4622B]' : 'text-[#F5EFE6]/70',
                        )}
                      />
                      <span
                        className={cn(
                          'flex-1 transition-all duration-200 whitespace-nowrap overflow-hidden',
                          isExpanded ? 'opacity-100 max-w-[140px]' : 'opacity-0 max-w-0',
                        )}
                      >
                        {item.label}
                      </span>
                      {badgeCount > 0 && isExpanded && (
                        <span
                          className={cn(
                            'px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none shrink-0',
                            badgeTone
                          )}
                        >
                          {badgeCount > 999 ? '999+' : badgeCount}
                        </span>
                      )}
                      {badgeCount > 0 && !isExpanded && (
                        <span
                          className={cn(
                            'absolute top-1.5 right-2 w-2 h-2 rounded-full',
                            item.href === '/users' ? 'bg-[#B3382C]' : 'bg-[#D4622B]'
                          )}
                        />
                      )}
                    </Link>

                    {/* Floating tooltip — only shown when fully collapsed and not hover-expanding */}
                    {isCollapsed && !isHovered && (
                      <div
                        className={cn(
                          'absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-[60]',
                          'px-2.5 py-1.5 rounded-lg bg-[#2B1A1F] text-white text-xs font-medium whitespace-nowrap shadow-lg',
                          'pointer-events-none opacity-0 group-hover/item:opacity-100 transition-opacity duration-150',
                        )}
                      >
                        {item.label}
                        {badgeCount > 0 ? ` (${badgeCount})` : ''}
                        {/* Tooltip arrow */}
                        <span className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-[#2B1A1F]" />
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Quick-jump Division links under Organizations */}
              {group.group === 'Organizations' && isExpanded && (
                <div className="mt-1 pl-3 space-y-0.5 border-l border-white/10 ml-5">
                  {[
                    { id: 'org-hair', code: 'HAIR', name: 'Strand & Co.' },
                    { id: 'org-shoe', code: 'SHOE', name: 'JACOH Step' },
                    { id: 'org-clothing', code: 'CLOTHING', name: 'JACOH Apparel' },
                  ].map((div) => {
                    const divHref = `/organizations/${div.id}`;
                    const divActive = pathname === divHref;
                    return (
                      <Link
                        key={div.id}
                        href={divHref}
                        onClick={() => onClose()}
                        className={cn(
                          'flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors',
                          divActive
                            ? 'bg-white/15 text-white font-semibold'
                            : 'text-[#F5EFE6]/70 hover:text-white hover:bg-[#4E1727]/80'
                        )}
                      >
                        <OrgLogo orgCode={div.code} orgName={div.name} size="xs" />
                        <span className="truncate">{div.name}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Footer */}
        <div
          className={cn(
            'p-4 border-t border-[#45131F] text-[11px] text-[#F5EFE6]/50 select-none text-center',
            'transition-all duration-200 overflow-hidden whitespace-nowrap',
            isExpanded ? 'opacity-100' : 'opacity-0',
          )}
        >
          JACOH Corp. v1.0 • Multi-Org Admin
        </div>
      </aside>
    </>
  );
}
