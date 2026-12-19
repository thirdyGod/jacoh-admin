'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/context';
import {
  Menu,
  Bell,
  Search,
  LogOut,
  Building,
  AlertTriangle,
  Lock,
  Clock,
  ExternalLink,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { AppButton } from '@/components/shared/app-button';
import { OrgLogo } from '@/components/shared/org-logo';
import { CommandPalette } from './command-palette';
import * as inventoryService from '@/lib/services/inventory.service';
import * as userService from '@/lib/services/user.service';
import * as activityLogService from '@/lib/services/activity-log.service';
import type { InventoryWithProduct, User, ActivityLog } from '@/types';
import { formatRelativeTime } from '@/lib/utils';

interface TopbarProps {
  onOpenMobileMenu: () => void;
  onSyncNow?: () => void;
  isSyncing?: boolean;
  syncVersion?: number;
}

export function Topbar({ onOpenMobileMenu, onSyncNow, isSyncing = false, syncVersion = 0 }: TopbarProps) {
  const { session, logout, selectedOrgId, setSelectedOrgId } = useAuth();
  const router = useRouter();

  const [globalSearch, setGlobalSearch] = useState('');
  const [isSearchHovered, setIsSearchHovered] = useState(false);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [lowStockItems, setLowStockItems] = useState<InventoryWithProduct[]>([]);
  const [lockedUsers, setLockedUsers] = useState<User[]>([]);
  const [recentLogs, setRecentLogs] = useState<ActivityLog[]>([]);

  const isSearchExpanded = isSearchHovered || isSearchFocused || globalSearch.trim().length > 0;

  useEffect(() => {
    async function loadNotifications() {
      try {
        const [lowStock, allUsers, logs] = await Promise.all([
          inventoryService.getLowStockItems(),
          userService.getUsers(),
          activityLogService.getRecentActivityLogs(5),
        ]);
        setLowStockItems(lowStock);
        setLockedUsers(allUsers.filter((u) => u.status === 'locked'));
        setRecentLogs(logs);
      } catch (err) {
        console.error('Error loading topbar notifications:', err);
      }
    }
    loadNotifications();
  }, [syncVersion]);

  const totalAlertCount = lowStockItems.length + lockedUsers.length;

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!globalSearch.trim()) return;
    // Jump to products with search query
    router.push(`/products?search=${encodeURIComponent(globalSearch.trim())}`);
  };

  return (
    <header className="sticky top-0 z-30 h-16 bg-white border-b border-[#E6DCD0] px-4 sm:px-6 flex items-center justify-between gap-4 shadow-2xs">
      {/* Left: Mobile hamburger & Auto-Collapsing Hover Search */}
      <div className="flex items-center gap-2.5 flex-1 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 rounded-lg text-[#2B1A1F] hover:bg-[#FBF8F3] transition-colors shrink-0"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5 text-[#5A1A2E]" />
        </button>

        <form
          onSubmit={handleGlobalSearch}
          onMouseEnter={() => setIsSearchHovered(true)}
          onMouseLeave={() => setIsSearchHovered(false)}
          className={`relative flex items-center h-9 rounded-xl border transition-all duration-300 ease-out overflow-hidden ${
            isSearchExpanded
              ? 'w-60 sm:w-80 bg-white border-[#D4622B]/60 shadow-xs ring-2 ring-[#D4622B]/15'
              : 'w-9 bg-[#FBF8F3] border-[#E6DCD0] hover:border-[#D4622B]/50 cursor-pointer'
          }`}
        >
          <button
            type="button"
            onClick={() => setIsSearchFocused(true)}
            className="w-9 h-9 flex items-center justify-center shrink-0 text-[#5A1A2E] hover:text-[#D4622B] transition-colors cursor-pointer"
            aria-label="Expand search bar"
            title="Hover or click to search (Ctrl+K for quick jump)"
          >
            <Search className="w-4 h-4" />
          </button>

          <input
            type="text"
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            onFocus={() => setIsSearchFocused(true)}
            onBlur={() => setIsSearchFocused(false)}
            placeholder="Search products, SKU, or orders..."
            className={`bg-transparent text-xs sm:text-sm text-[#2B1A1F] placeholder:text-[#6B5A5F]/60 focus:outline-none transition-all duration-200 ${
              isSearchExpanded ? 'w-full opacity-100 pr-16' : 'w-0 opacity-0 pointer-events-none'
            }`}
          />

          {isSearchExpanded && globalSearch && (
            <button
              type="button"
              onClick={() => setGlobalSearch('')}
              className="absolute right-12 top-1/2 -translate-y-1/2 p-1 text-[#6B5A5F] hover:text-[#2B1A1F] cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {isSearchExpanded && (
            <button
              type="button"
              onClick={() => setIsCommandOpen(true)}
              className="hidden sm:inline-flex absolute right-2 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-bold text-[#6B5A5F] hover:text-[#5A1A2E] bg-[#FBF8F3] hover:bg-[#F5EFE6] border border-[#E6DCD0] rounded shadow-2xs transition-colors cursor-pointer"
              title="Open Quick Command Palette (Ctrl+K)"
            >
              Ctrl K
            </button>
          )}
        </form>
      </div>

      <CommandPalette open={isCommandOpen} onOpenChange={setIsCommandOpen} />

      {/* Right controls: Sync Live, Org filter, Notifications, User profile */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* One-Click Live Sync Button */}
        {onSyncNow && (
          <button
            type="button"
            onClick={onSyncNow}
            disabled={isSyncing}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-[#FBF8F3] border border-[#E6DCD0] text-xs font-bold text-[#5A1A2E] hover:border-[#D4622B] hover:text-[#D4622B] transition-colors disabled:opacity-60 cursor-pointer"
            title="Fetch latest live data from all connected divisions"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-[#D4622B]' : ''}`} />
            <span className="hidden sm:inline">{isSyncing ? 'Syncing…' : 'Sync Live'}</span>
          </button>
        )}

        {/* Global Organization Filter */}
        <div className="hidden lg:flex items-center gap-2 bg-[#FBF8F3] border border-[#E6DCD0] rounded-xl px-3 py-1.5 transition-colors hover:border-[#D4622B]/40">
          {selectedOrgId ? (
            <OrgLogo orgCode={selectedOrgId} size="sm" />
          ) : (
            <>
              <div className="w-2 h-2 rounded-full shrink-0 bg-[#5A1A2E]" />
              <Building className="w-3.5 h-3.5 text-[#5A1A2E]" />
            </>
          )}
          <select
            value={selectedOrgId || 'all'}
            onChange={(e) => setSelectedOrgId(e.target.value === 'all' ? null : e.target.value)}
            className="bg-transparent text-xs font-bold text-[#2B1A1F] focus:outline-none cursor-pointer pr-1"
          >
            <option value="all">All Organizations</option>
            <option value="org-hair">Strand & Co. (HAIR)</option>
            <option value="org-shoe">JACOH STEP (SHOE)</option>
            <option value="org-clothing">JACOH Apparel (CLOTHING)</option>
          </select>
        </div>

        {/* Notifications Popover */}
        <Popover>
          <PopoverTrigger
            className="relative p-2 rounded-xl text-[#6B5A5F] hover:text-[#5A1A2E] hover:bg-[#FBF8F3] transition-colors focus:outline-none focus:ring-2 focus:ring-[#D4622B] cursor-pointer"
            aria-label="View system notifications"
          >
            <Bell className="w-5 h-5" />
            {totalAlertCount > 0 && (
              <span className="absolute top-1 right-1 flex items-center justify-center min-w-4 h-4 px-1 rounded-full bg-[#D4622B] text-white text-[10px] font-bold shadow-xs animate-pulse">
                {totalAlertCount}
              </span>
            )}
          </PopoverTrigger>
          <PopoverContent align="end" className="w-80 sm:w-96 bg-white border-[#E6DCD0] p-0 shadow-lg rounded-xl">
            <div className="px-4 py-3 border-b border-[#E6DCD0] bg-[#F5EFE6] rounded-t-xl flex items-center justify-between">
              <span className="font-bold text-sm text-[#5A1A2E]">System Alerts</span>
              <span className="text-xs text-[#6B5A5F] font-medium">
                {totalAlertCount} critical notice(s)
              </span>
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-[#E6DCD0]/60 p-1">
              {/* Locked Accounts */}
              {lockedUsers.map((u) => (
                <div key={u.user_id} className="p-3 hover:bg-[#FBF8F3] transition-colors flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-full bg-[#B3382C]/10 text-[#B3382C] flex items-center justify-center shrink-0 mt-0.5">
                    <Lock className="w-3.5 h-3.5" />
                  </div>
                  <div className="flex-1 text-xs">
                    <p className="font-semibold text-[#B3382C]">Locked Staff Account</p>
                    <p className="text-[#2B1A1F]">{u.full_name} ({u.email})</p>
                    <p className="text-[10px] text-[#6B5A5F] mt-0.5">Exceeded 5 failed login attempts</p>
                  </div>
                </div>
              ))}

              {/* Low Stock Items */}
              {lowStockItems.map((inv) => (
                <div key={inv.inventory_id} className="p-3 hover:bg-[#FBF8F3] transition-colors flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-full bg-[#C98A1B]/15 text-[#C98A1B] flex items-center justify-center shrink-0 mt-0.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                  </div>
                  <div className="flex-1 text-xs">
                    <p className="font-semibold text-[#C98A1B]">
                      {inv.quantity === 0 ? 'Out of Stock' : 'Low Stock Warning'}
                    </p>
                    <p className="text-[#2B1A1F]">{inv.product_name}</p>
                    <p className="text-[10px] text-[#6B5A5F]">
                      Quantity: <span className="font-bold text-[#B3382C]">{inv.quantity}</span> (Reorder at {inv.reorder_level}) • {inv.org_name}
                    </p>
                  </div>
                </div>
              ))}

              {/* Recent Activity */}
              {recentLogs.map((log) => (
                <div key={log.log_id} className="p-3 hover:bg-[#FBF8F3] transition-colors flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-full bg-[#5A1A2E]/10 text-[#5A1A2E] flex items-center justify-center shrink-0 mt-0.5">
                    <Clock className="w-3.5 h-3.5" />
                  </div>
                  <div className="flex-1 text-xs">
                    <p className="font-medium text-[#2B1A1F]">{log.details}</p>
                    <p className="text-[10px] text-[#6B5A5F]">{formatRelativeTime(log.created_at)}</p>
                  </div>
                </div>
              ))}

              {totalAlertCount === 0 && recentLogs.length === 0 && (
                <div className="p-6 text-center text-xs text-[#6B5A5F]">
                  All systems operational. No unread notifications.
                </div>
              )}
            </div>

            <div className="p-2 border-t border-[#E6DCD0] bg-[#FBF8F3] rounded-b-xl text-center">
              <button
                type="button"
                onClick={() => router.push('/activity-logs')}
                className="text-xs font-semibold text-[#D4622B] hover:underline inline-flex items-center gap-1"
              >
                View full activity audit log <ExternalLink className="w-3 h-3" />
              </button>
            </div>
          </PopoverContent>
        </Popover>

        {/* User Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger
            className="flex items-center gap-2.5 p-1 rounded-lg hover:bg-[#FBF8F3] transition-colors focus:outline-none focus:ring-2 focus:ring-[#D4622B] cursor-pointer"
          >
            <div className="w-8 h-8 rounded-full bg-[#5A1A2E] text-white flex items-center justify-center font-bold text-xs uppercase shadow-xs">
              {session?.full_name ? session.full_name.charAt(0) : 'A'}
            </div>
            <div className="hidden md:flex flex-col text-left">
              <span className="text-xs font-bold text-[#2B1A1F] leading-tight">
                {session?.full_name || 'Juan Carlos Jacoh'}
              </span>
              <span className="text-[10px] text-[#D4622B] font-semibold leading-tight uppercase tracking-wider">
                Company Owner
              </span>
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 bg-white border-[#E6DCD0] rounded-xl shadow-md p-1">
            <div className="font-semibold text-xs text-[#5A1A2E] px-3 py-2">
              Signed in as
              <p className="text-[#2B1A1F] font-normal truncate mt-0.5">{session?.email || 'admin@jacohcorp.ph'}</p>
            </div>
            <DropdownMenuSeparator className="bg-[#E6DCD0]" />
            <DropdownMenuItem
              onClick={() => router.push('/settings')}
              className="text-xs text-[#2B1A1F] px-3 py-2 cursor-pointer hover:bg-[#FBF8F3]"
            >
              System Settings
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => router.push('/activity-logs')}
              className="text-xs text-[#2B1A1F] px-3 py-2 cursor-pointer hover:bg-[#FBF8F3]"
            >
              Audit Activity Logs
            </DropdownMenuItem>
            <DropdownMenuSeparator className="bg-[#E6DCD0]" />
            <DropdownMenuItem
              onClick={() => logout()}
              className="text-xs text-[#B3382C] font-semibold px-3 py-2 cursor-pointer hover:bg-[#B3382C]/10 flex items-center gap-2"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
