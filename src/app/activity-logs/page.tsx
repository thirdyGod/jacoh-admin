'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { AppButton } from '@/components/shared/app-button';
import { DataTable, type Column } from '@/components/shared/data-table';
import { OrgBadge } from '@/components/shared/org-badge';
import { SearchInput } from '@/components/shared/search-input';
import { FilterBar, type FilterGroup } from '@/components/shared/filter-bar';
import * as activityLogService from '@/lib/services/activity-log.service';
import * as userService from '@/lib/services/user.service';
import * as orgService from '@/lib/services/organization.service';
import type { ActivityLog, User, Organization } from '@/types';
import { formatDateTime, exportToCSV } from '@/lib/utils';
import { useAuth } from '@/lib/auth/context';
import {
  History,
  Download,
  Shield,
  Activity,
  UserCheck,
  Package,
  Settings,
  Building,
} from 'lucide-react';
import { toast } from 'sonner';

interface LogWithMeta extends ActivityLog {
  userName: string;
  userEmail: string;
  orgName: string;
  orgCode: string;
}

export default function ActivityLogsPage() {
  const { selectedOrgId } = useAuth();
  const [logs, setLogs] = useState<LogWithMeta[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrgFilter, setSelectedOrgFilter] = useState('all');
  const [selectedUserFilter, setSelectedUserFilter] = useState('all');
  const [selectedActionFilter, setSelectedActionFilter] = useState('all');

  useEffect(() => {
    if (selectedOrgId) {
      setSelectedOrgFilter(selectedOrgId);
    }
  }, [selectedOrgId]);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [allLogs, allUsers, allOrgs] = await Promise.all([
        activityLogService.getActivityLogs(),
        userService.getUsers(),
        orgService.getOrganizations(),
      ]);

      setUsers(allUsers);
      setOrgs(allOrgs);

      const mapped: LogWithMeta[] = allLogs.map((l) => {
        const u = allUsers.find((user) => user.user_id === l.user_id);
        const o = allOrgs.find((org) => org.organization_id === l.organization_id);
        return {
          ...l,
          userName: u?.full_name || 'System / Admin',
          userEmail: u?.email || 'admin@jacohcorp.ph',
          orgName: o?.org_name || 'HQ / Multi-Org',
          orgCode: o?.org_code || 'HQ',
        };
      });

      setLogs(mapped);
    } catch {
      toast.error('Failed to load audit logs.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleExportCSV = () => {
    if (logs.length === 0) return;
    const rows = logs.map((l) => ({
      Timestamp: l.created_at,
      Actor: l.userName,
      Email: l.userEmail,
      Action: l.action,
      EntityType: l.entity_type,
      Details: l.details,
      IPAddress: l.ip_address,
      Division: l.orgName,
    }));
    exportToCSV(rows, `Audit_Logs_${new Date().toISOString().slice(0, 10)}`);
    toast.success('Audit trail exported as CSV.');
  };

  const filteredLogs = useMemo(() => {
    return logs.filter((l) => {
      const matchesSearch =
        searchQuery === '' ||
        l.details.toLowerCase().includes(searchQuery.toLowerCase()) ||
        l.userName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        l.action.toLowerCase().includes(searchQuery.toLowerCase()) ||
        l.ip_address.includes(searchQuery);

      const matchesOrg =
        selectedOrgFilter === 'all' || l.organization_id === selectedOrgFilter;

      const matchesUser =
        selectedUserFilter === 'all' || l.user_id === selectedUserFilter;

      const matchesAction =
        selectedActionFilter === 'all' || l.action.toLowerCase().includes(selectedActionFilter.toLowerCase());

      return matchesSearch && matchesOrg && matchesUser && matchesAction;
    });
  }, [logs, searchQuery, selectedOrgFilter, selectedUserFilter, selectedActionFilter]);

  const filterGroups: FilterGroup[] = [
    {
      id: 'org',
      label: 'Organization',
      allLabel: 'All Organizations',
      value: selectedOrgFilter,
      onChange: setSelectedOrgFilter,
      options: orgs.map((o) => ({ label: o.org_name, value: o.organization_id })),
    },
    {
      id: 'user',
      label: 'User',
      allLabel: 'All Users',
      value: selectedUserFilter,
      onChange: setSelectedUserFilter,
      options: users.map((u) => ({ label: u.full_name, value: u.user_id })),
    },
    {
      id: 'action',
      label: 'Action Type',
      allLabel: 'All Action Types',
      value: selectedActionFilter,
      onChange: setSelectedActionFilter,
      options: [
        { label: 'Logins', value: 'login' },
        { label: 'Product Actions', value: 'product' },
        { label: 'User / Staff Actions', value: 'user' },
        { label: 'Settings Adjustments', value: 'settings' },
        { label: 'Organization Actions', value: 'organization' },
      ],
    },
  ];

  const resetFilters = () => {
    setSelectedOrgFilter('all');
    setSelectedUserFilter('all');
    setSelectedActionFilter('all');
    setSearchQuery('');
  };

  const getActionBadge = (action: string, entityType: string) => {
    const isLogin = action.includes('login');
    const isDeactivate = action.includes('deactivate') || action.includes('lock');
    const isCreate = action.includes('create');
    const isUpdate = action.includes('update') || action.includes('reset');

    return (
      <span
        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap ${
          isLogin
            ? 'bg-[#5A1A2E]/10 text-[#5A1A2E]'
            : isDeactivate
            ? 'bg-[#B3382C]/10 text-[#B3382C]'
            : isCreate
            ? 'bg-[#4F7A5A]/10 text-[#4F7A5A]'
            : 'bg-[#D4622B]/10 text-[#D4622B]'
        }`}
      >
        {isLogin ? (
          <Shield className="w-3 h-3" />
        ) : entityType === 'product' ? (
          <Package className="w-3 h-3" />
        ) : entityType === 'settings' ? (
          <Settings className="w-3 h-3" />
        ) : entityType === 'organization' ? (
          <Building className="w-3 h-3" />
        ) : (
          <UserCheck className="w-3 h-3" />
        )}
        {action.replace('_', ' ')}
      </span>
    );
  };

  const columns: Column<LogWithMeta>[] = [
    {
      key: 'created_at',
      header: 'Timestamp',
      sortable: true,
      className: 'whitespace-nowrap',
      render: (l) => (
        <span className="text-xs text-[#2B1A1F] font-mono whitespace-nowrap">{formatDateTime(l.created_at)}</span>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      sortable: true,
      className: 'whitespace-nowrap',
      render: (l) => getActionBadge(l.action, l.entity_type),
    },
    {
      key: 'userName',
      header: 'Actor / User',
      sortable: true,
      className: 'whitespace-nowrap',
      render: (l) => (
        <div>
          <p className="font-semibold text-xs text-[#2B1A1F] whitespace-nowrap">{l.userName}</p>
          <p className="text-[11px] text-[#6B5A5F] whitespace-nowrap">{l.userEmail}</p>
        </div>
      ),
    },
    {
      key: 'orgName',
      header: 'Organization',
      sortable: true,
      className: 'whitespace-nowrap',
      render: (l) =>
        l.organization_id ? (
          <OrgBadge orgCode={l.orgCode} orgName={l.orgName} />
        ) : (
          <span className="text-xs text-[#6B5A5F] font-medium whitespace-nowrap">Headquarters</span>
        ),
    },
    {
      key: 'details',
      header: 'Activity Details',
      className: 'min-w-[200px]',
      render: (l) => (
        <span className="text-xs text-[#2B1A1F] font-medium block">
          {l.details}
        </span>
      ),
    },
    {
      key: 'ip_address',
      header: 'IP Address',
      className: 'whitespace-nowrap',
      render: (l) => (
        <span className="font-mono text-[11px] text-[#6B5A5F] whitespace-nowrap">{l.ip_address}</span>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Activity Logs"
        subtitle="Immutable security audit trail and historical record of all administrative events"
        breadcrumbs={[{ label: 'System' }, { label: 'Activity Logs' }]}
        action={
          <AppButton variant="secondary" size="md" onClick={handleExportCSV}>
            <Download className="w-4 h-4 mr-1.5" />
            Export Audit Trail
          </AppButton>
        }
      />

      {/* Filter and Search Bar */}
      <div className="mb-5 bg-white p-4 rounded-xl border border-[#E6DCD0] shadow-2xs">
        <FilterBar filters={filterGroups} onReset={resetFilters}>
          <SearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search details, actor name, or IP..."
          />
        </FilterBar>
      </div>

      {/* Activity Logs Table */}
      <DataTable
        columns={columns}
        data={filteredLogs}
        keyField="log_id"
        isLoading={isLoading}
        pageSize={12}
        emptyState={{
          title: 'No activity logs found',
          description: 'No recorded system operations match your filters.',
        }}
      />
    </div>
  );
}
