'use client';

import React, { useState, useCallback, useEffect, useRef } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { store } from '@/lib/mock/store';
import { Sidebar } from './sidebar';
import { Topbar } from './topbar';
import { PageTransition } from './page-transition';
import { IdleTimeoutModal } from './idle-timeout-modal';
import { OrgLogo } from '@/components/shared/org-logo';
import { useAuth } from '@/lib/auth/context';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { X, BarChart3, Building2 } from 'lucide-react';

const SCOPE_META: Record<string, { name: string; code: string }> = {
  'org-hair': { name: 'Strand & Co.', code: 'HAIR' },
  'org-shoe': { name: 'JACOH Step', code: 'SHOE' },
  'org-clothing': { name: 'JACOH Apparel', code: 'CLOTHING' },
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { session, isLoading, logout, selectedOrgId, setSelectedOrgId } = useAuth();
  const logoutRef = useRef(logout);
  useEffect(() => {
    logoutRef.current = logout;
  }, [logout]);
  const pathname = usePathname();
  const [syncedFor, setSyncedFor] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncVersion, setSyncVersion] = useState(0);
  const sessionKey = session ? `${session.user_id}:${session.logged_in_at}` : null;

  const fetchLiveOrgData = useCallback(async (manual = false) => {
    setIsSyncing(true);
    try {
      const res = await fetch('/api/org-data', { cache: 'no-store' });
      if (res.status === 401) {
        await logoutRef.current();
        return;
      }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        store.hydrateRemote(data);
        setSyncVersion((v) => v + 1);
        if (data.from_snapshot) {
          toast.info('Offline mode: loaded local snapshot', {
            description: data.fetched_at
              ? `Last synced ${new Date(data.fetched_at).toLocaleString()}`
              : 'Showing cached division data.',
          });
        } else if (manual) {
          const count = Array.isArray(data.connected) ? data.connected.length : 0;
          toast.success(`Synced live data from ${count} division${count === 1 ? '' : 's'}`);
        }
        for (const e of (data.errors ?? []) as { org_code: string; message: string }[]) {
          toast.error(`Could not load ${e.org_code} data`, { description: e.message });
        }
      } catch (err) {
        toast.error('Could not load organization data', {
          description: err instanceof Error ? err.message : undefined,
        });
      } finally {
        setIsSyncing(false);
      }
    },
    [],
  );

  // Pull live data from every connected division's Supabase project on login.
  useEffect(() => {
    if (!sessionKey) return;
    let cancelled = false;
    (async () => {
      await fetchLiveOrgData(false);
      if (!cancelled) setSyncedFor(sessionKey);
    })();
    return () => {
      cancelled = true;
    };
  }, [sessionKey, fetchLiveOrgData]);

  const handleCollapsedChange = useCallback((collapsed: boolean) => {
    setSidebarCollapsed(collapsed);
  }, []);

  // If on login page, don't show shell
  if (pathname === '/login') {
    return <>{children}</>;
  }

  // During auth check, show clean loading state
  if (isLoading || !session || syncedFor !== sessionKey) {
    return (
      <div className="min-h-screen bg-[#F5EFE6] flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-3 border-[#5A1A2E] border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-semibold text-[#5A1A2E] tracking-wider uppercase">
            JACOH Corp. Admin
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5EFE6] flex">
      {/* Sidebar */}
      <Sidebar
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        onCollapsedChange={handleCollapsedChange}
        syncVersion={syncVersion}
      />

      {/* Main Content Area — padding synced with sidebar width */}
      <div
        className={cn(
          'flex-1 flex flex-col min-w-0 transition-all duration-200 ease-in-out',
          sidebarCollapsed ? 'lg:pl-16' : 'lg:pl-64',
        )}
      >
        <Topbar
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onSyncNow={() => fetchLiveOrgData(true)}
          isSyncing={isSyncing}
          syncVersion={syncVersion}
        />

        {/* Active Division Scope Banner */}
        {selectedOrgId && SCOPE_META[selectedOrgId] && (
          <div className="bg-[#5A1A2E] text-white px-4 sm:px-6 lg:px-8 py-2 border-b border-[#45131F] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <OrgLogo
                orgCode={SCOPE_META[selectedOrgId].code}
                orgName={SCOPE_META[selectedOrgId].name}
                size="sm"
                className="ring-1 ring-white/25"
              />
              <span className="text-[#F6DCCB] font-medium">Filtered Scope:</span>
              <span className="font-bold text-white truncate">
                {SCOPE_META[selectedOrgId].name} ({SCOPE_META[selectedOrgId].code})
              </span>
            </div>
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <Link
                href={`/organizations/${selectedOrgId}`}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#F6DCCB] hover:text-white transition-colors"
              >
                <Building2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Division Profile</span>
              </Link>
              <Link
                href={`/reports/organization?org=${selectedOrgId}`}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#F6DCCB] hover:text-white transition-colors"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Org Report</span>
              </Link>
              <button
                type="button"
                onClick={() => setSelectedOrgId(null)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold transition-colors cursor-pointer"
              >
                <X className="w-3 h-3" />
                All Divisions
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 w-full max-w-[1536px] mx-auto min-w-0">
          <PageTransition key={syncVersion}>{children}</PageTransition>
        </main>
      </div>

      <IdleTimeoutModal onLogout={logout} />
    </div>
  );
}
