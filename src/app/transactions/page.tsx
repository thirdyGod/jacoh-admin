'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { PageHeader } from '@/components/shared/page-header';
import { KPICard } from '@/components/shared/kpi-card';
import { DataTable, type Column } from '@/components/shared/data-table';
import { OrgBadge } from '@/components/shared/org-badge';
import { StatusBadge } from '@/components/shared/status-badge';
import { SearchInput } from '@/components/shared/search-input';
import { FilterBar, type FilterGroup } from '@/components/shared/filter-bar';
import * as transactionService from '@/lib/services/transaction.service';
import * as orgService from '@/lib/services/organization.service';
import type { TransactionWithDetails, Organization } from '@/types';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import { useAuth } from '@/lib/auth/context';
import {
  Receipt,
  Eye,
  CreditCard,
  Banknote,
  Smartphone,
  Building,
  CheckCircle2,
  Clock,
  RotateCcw,
} from 'lucide-react';
import { toast } from 'sonner';

export default function TransactionsPage() {
  const { selectedOrgId } = useAuth();
  const [transactions, setTransactions] = useState<TransactionWithDetails[]>([]);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrgFilter, setSelectedOrgFilter] = useState('all');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('all');
  const [selectedPaymentFilter, setSelectedPaymentFilter] = useState('all');

  useEffect(() => {
    if (selectedOrgId) {
      setSelectedOrgFilter(selectedOrgId);
    }
  }, [selectedOrgId]);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [txList, orgList] = await Promise.all([
        transactionService.getTransactionsWithDetails(),
        orgService.getOrganizations(),
      ]);
      setTransactions(txList);
      setOrgs(orgList);
    } catch {
      toast.error('Failed to load transaction records');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter((t) => {
      const matchesSearch =
        searchQuery === '' ||
        t.reference_no.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (t.customer_name && t.customer_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (t.handled_by_name && t.handled_by_name.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesOrg =
        selectedOrgFilter === 'all' || t.organization_id === selectedOrgFilter;

      const matchesStatus =
        selectedStatusFilter === 'all' || t.status === selectedStatusFilter;

      const matchesPayment =
        selectedPaymentFilter === 'all' || t.payment_method === selectedPaymentFilter;

      return matchesSearch && matchesOrg && matchesStatus && matchesPayment;
    });
  }, [transactions, searchQuery, selectedOrgFilter, selectedStatusFilter, selectedPaymentFilter]);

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
      id: 'status',
      label: 'Status',
      allLabel: 'All Statuses',
      value: selectedStatusFilter,
      onChange: setSelectedStatusFilter,
      options: [
        { label: 'Completed', value: 'completed' },
        { label: 'Pending', value: 'pending' },
        { label: 'Cancelled', value: 'cancelled' },
        { label: 'Refunded', value: 'refunded' },
      ],
    },
    {
      id: 'payment',
      label: 'Payment Method',
      allLabel: 'All Payment Methods',
      value: selectedPaymentFilter,
      onChange: setSelectedPaymentFilter,
      options: [
        { label: 'Cash', value: 'cash' },
        { label: 'GCash', value: 'gcash' },
        { label: 'Card', value: 'card' },
        { label: 'Bank Transfer', value: 'bank_transfer' },
        { label: 'Other', value: 'other' },
      ],
    },
  ];

  const resetFilters = () => {
    setSelectedOrgFilter('all');
    setSelectedStatusFilter('all');
    setSelectedPaymentFilter('all');
    setSearchQuery('');
  };

  const getPaymentIcon = (method: string) => {
    switch (method) {
      case 'cash':
        return <Banknote className="w-3.5 h-3.5 text-[#4F7A5A]" />;
      case 'gcash':
        return <Smartphone className="w-3.5 h-3.5 text-[#5A6F8F]" />;
      case 'card':
        return <CreditCard className="w-3.5 h-3.5 text-[#D4622B]" />;
      default:
        return <Building className="w-3.5 h-3.5 text-[#6B5A5F]" />;
    }
  };

  const columns: Column<TransactionWithDetails>[] = [
    {
      key: 'reference_no',
      header: 'Reference #',
      sortable: true,
      className: 'whitespace-nowrap',
      render: (t) => (
        <span className="font-mono text-xs font-bold text-[#5A1A2E] bg-[#5A1A2E]/5 px-2.5 py-0.5 rounded whitespace-nowrap">
          {t.reference_no}
        </span>
      ),
    },
    {
      key: 'transaction_at',
      header: 'Timestamp',
      sortable: true,
      className: 'whitespace-nowrap',
      render: (t) => (
        <span className="text-xs text-[#2B1A1F] whitespace-nowrap">{formatDateTime(t.transaction_at)}</span>
      ),
    },
    {
      key: 'org_name',
      header: 'Organization',
      sortable: true,
      className: 'whitespace-nowrap',
      render: (t) => {
        const org = orgs.find((o) => o.organization_id === t.organization_id);
        return <OrgBadge orgCode={org?.org_code || 'HAIR'} orgName={t.org_name} />;
      },
    },
    {
      key: 'customer_name',
      header: 'Customer',
      className: 'min-w-[140px]',
      render: (t) => (
        <span className="text-xs text-[#2B1A1F] font-medium">
          {t.customer_name || <span className="text-[#6B5A5F] italic">Walk-in Customer</span>}
        </span>
      ),
    },
    {
      key: 'handled_by_name',
      header: 'Handled By',
      className: 'whitespace-nowrap',
      render: (t) => (
        <span className="text-xs text-[#6B5A5F] whitespace-nowrap">{t.handled_by_name || 'System Auto'}</span>
      ),
    },
    {
      key: 'payment_method',
      header: 'Payment',
      sortable: true,
      className: 'whitespace-nowrap',
      render: (t) => (
        <span className="inline-flex items-center gap-1.5 text-xs text-[#2B1A1F] capitalize font-medium whitespace-nowrap">
          {getPaymentIcon(t.payment_method)}
          {t.payment_method.replace('_', ' ')}
        </span>
      ),
    },
    {
      key: 'total_amount',
      header: 'Total Amount',
      sortable: true,
      align: 'right',
      className: 'whitespace-nowrap',
      render: (t) => (
        <span className="font-bold text-xs sm:text-sm text-[#5A1A2E] whitespace-nowrap">
          {formatCurrency(t.total_amount)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      className: 'whitespace-nowrap',
      render: (t) => <StatusBadge status={t.status} />,
    },
    {
      key: 'actions',
      header: 'View',
      align: 'right',
      render: (t) => (
        <Link href={`/transactions/${t.transaction_id}`}>
          <button
            type="button"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#D4622B] hover:text-[#BF5422] p-1.5 rounded-lg hover:bg-[#F6DCCB]/30 transition-colors"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Review</span>
          </button>
        </Link>
      ),
    },
  ];

  const txMetrics = useMemo(() => {
    const scoped =
      selectedOrgFilter === 'all'
        ? transactions
        : transactions.filter((t) => t.organization_id === selectedOrgFilter);
    const completed = scoped.filter((t) => t.status === 'completed');
    const pending = scoped.filter((t) => t.status === 'pending');
    const refunded = scoped.filter((t) => t.status === 'refunded' || t.status === 'cancelled');
    const completedVolume = completed.reduce((sum, t) => sum + t.total_amount, 0);
    return {
      total: scoped.length,
      completedCount: completed.length,
      completedVolume,
      pendingCount: pending.length,
      refundedCount: refunded.length,
    };
  }, [transactions, selectedOrgFilter]);

  return (
    <div>
      <PageHeader
        title="Transactions"
        subtitle="Centralized audit and monitoring of enterprise product transactions across all divisions"
        breadcrumbs={[{ label: 'Operations' }, { label: 'Transactions' }]}
      />

      {/* Clickable Summary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KPICard
          title="Total Transactions"
          value={txMetrics.total.toLocaleString()}
          icon={<Receipt className="w-5 h-5" />}
          subtitle="All recorded sales orders"
          accentColor="#5A1A2E"
          actionHint="Show All"
          isActive={selectedStatusFilter === 'all'}
          onClick={() => setSelectedStatusFilter('all')}
        />
        <KPICard
          title="Completed Volume"
          value={formatCurrency(txMetrics.completedVolume)}
          icon={<CheckCircle2 className="w-5 h-5" />}
          subtitle={`${txMetrics.completedCount.toLocaleString()} settled orders`}
          accentColor="#2D6A4F"
          actionHint="Filter"
          isActive={selectedStatusFilter === 'completed'}
          onClick={() =>
            setSelectedStatusFilter((prev) => (prev === 'completed' ? 'all' : 'completed'))
          }
        />
        <KPICard
          title="Pending Orders"
          value={txMetrics.pendingCount.toLocaleString()}
          icon={<Clock className="w-5 h-5" />}
          subtitle="Awaiting settlement"
          accentColor="#C98A1B"
          actionHint="Filter"
          isActive={selectedStatusFilter === 'pending'}
          onClick={() =>
            setSelectedStatusFilter((prev) => (prev === 'pending' ? 'all' : 'pending'))
          }
        />
        <KPICard
          title="Refunded / Cancelled"
          value={txMetrics.refundedCount.toLocaleString()}
          icon={<RotateCcw className="w-5 h-5" />}
          subtitle="Reversed or voided orders"
          accentColor="#B3382C"
          actionHint="Filter"
          isActive={selectedStatusFilter === 'refunded'}
          onClick={() =>
            setSelectedStatusFilter((prev) => (prev === 'refunded' ? 'all' : 'refunded'))
          }
        />
      </div>

      {/* Filter and Search Bar */}
      <div className="mb-5 bg-white p-4 rounded-xl border border-[#E6DCD0] shadow-2xs">
        <FilterBar filters={filterGroups} onReset={resetFilters}>
          <SearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search reference #, customer, or staff..."
          />
        </FilterBar>
      </div>

      {/* Transactions DataTable */}
      <DataTable
        columns={columns}
        data={filteredTransactions}
        keyField="transaction_id"
        isLoading={isLoading}
        pageSize={12}
        emptyState={{
          title: 'No transactions found',
          description: 'No sales transactions match your current search and filter settings.',
        }}
      />
    </div>
  );
}
