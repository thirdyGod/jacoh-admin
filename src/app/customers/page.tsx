'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { KPICard } from '@/components/shared/kpi-card';
import { OrgLogo } from '@/components/shared/org-logo';
import { DataTable, type Column } from '@/components/shared/data-table';
import { OrgBadge } from '@/components/shared/org-badge';
import { StatusBadge } from '@/components/shared/status-badge';
import { SearchInput } from '@/components/shared/search-input';
import { FilterBar, type FilterGroup } from '@/components/shared/filter-bar';
import * as customerService from '@/lib/services/customer.service';
import * as orgService from '@/lib/services/organization.service';
import type { Customer, Organization, TransactionWithDetails } from '@/types';
import { formatDate, formatDateTime, formatCurrency } from '@/lib/utils';
import { useAuth } from '@/lib/auth/context';
import {
  UserCheck,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Receipt,
  Eye,
} from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { toast } from 'sonner';

interface CustomerWithOrg extends Customer {
  orgName: string;
  orgCode: string;
}

export default function CustomersPage() {
  const { selectedOrgId } = useAuth();
  const [customers, setCustomers] = useState<CustomerWithOrg[]>([]);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrgFilter, setSelectedOrgFilter] = useState('all');

  // Customer Detail Drawer State
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerWithOrg | null>(null);
  const [customerTransactions, setCustomerTransactions] = useState<TransactionWithDetails[]>([]);
  const [isDrawerLoading, setIsDrawerLoading] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  useEffect(() => {
    if (selectedOrgId) {
      setSelectedOrgFilter(selectedOrgId);
    }
  }, [selectedOrgId]);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [custList, orgList] = await Promise.all([
        customerService.getCustomers(),
        orgService.getOrganizations(),
      ]);

      setOrgs(orgList);
      const mapped: CustomerWithOrg[] = custList.map((c) => {
        const org = orgList.find((o) => o.organization_id === c.organization_id);
        return {
          ...c,
          orgName: org?.org_name ?? 'Unknown',
          orgCode: org?.org_code ?? 'HAIR',
        };
      });
      setCustomers(mapped);
    } catch {
      toast.error('Failed to load customers');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleOpenCustomerDetail = async (cust: CustomerWithOrg) => {
    setSelectedCustomer(cust);
    setIsDrawerOpen(true);
    setIsDrawerLoading(true);
    try {
      const history = await customerService.getCustomerTransactions(cust.customer_id);
      setCustomerTransactions(history);
    } catch {
      toast.error('Failed to load customer purchase history');
    } finally {
      setIsDrawerLoading(false);
    }
  };

  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      const matchesSearch =
        searchQuery === '' ||
        c.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.phone.includes(searchQuery) ||
        c.address.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesOrg =
        selectedOrgFilter === 'all' || c.organization_id === selectedOrgFilter;

      return matchesSearch && matchesOrg;
    });
  }, [customers, searchQuery, selectedOrgFilter]);

  const filterGroups: FilterGroup[] = [
    {
      id: 'org',
      label: 'Organization',
      allLabel: 'All Organizations',
      value: selectedOrgFilter,
      onChange: setSelectedOrgFilter,
      options: orgs.map((o) => ({ label: o.org_name, value: o.organization_id })),
    },
  ];

  const resetFilters = () => {
    setSelectedOrgFilter('all');
    setSearchQuery('');
  };

  const columns: Column<CustomerWithOrg>[] = [
    {
      key: 'full_name',
      header: 'Customer Name',
      sortable: true,
      className: 'min-w-[180px]',
      render: (c) => (
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-[#5A1A2E]/10 text-[#5A1A2E] font-bold text-xs flex items-center justify-center shrink-0">
            {c.full_name.charAt(0)}
          </div>
          <div>
            <p className="font-semibold text-[#2B1A1F] text-xs sm:text-sm">{c.full_name}</p>
            <p className="text-[11px] text-[#6B5A5F]">{c.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'orgName',
      header: 'Primary Division',
      sortable: true,
      className: 'whitespace-nowrap',
      render: (c) => <OrgBadge orgCode={c.orgCode} orgName={c.orgName} />,
    },
    {
      key: 'phone',
      header: 'Contact Number',
      className: 'whitespace-nowrap',
      render: (c) => <span className="text-xs text-[#2B1A1F] whitespace-nowrap">{c.phone}</span>,
    },
    {
      key: 'address',
      header: 'Delivery Address',
      render: (c) => (
        <span className="text-xs text-[#6B5A5F] max-w-xs truncate block" title={c.address}>
          {c.address}
        </span>
      ),
    },
    {
      key: 'created_at',
      header: 'Customer Since',
      sortable: true,
      className: 'whitespace-nowrap',
      render: (c) => (
        <span className="text-[11px] text-[#6B5A5F] whitespace-nowrap">{formatDate(c.created_at)}</span>
      ),
    },
    {
      key: 'actions',
      header: 'History',
      align: 'right',
      className: 'whitespace-nowrap',
      render: (c) => (
        <button
          type="button"
          onClick={() => handleOpenCustomerDetail(c)}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#D4622B] hover:text-[#BF5422] p-1.5 rounded-lg hover:bg-[#F6DCCB]/30 transition-colors"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Details</span>
        </button>
      ),
    },
  ];

  const customerMetrics = useMemo(() => {
    const byOrg: Record<string, number> = {};
    for (const c of customers) {
      byOrg[c.organization_id] = (byOrg[c.organization_id] || 0) + 1;
    }
    return {
      total: customers.length,
      byOrg,
    };
  }, [customers]);

  return (
    <div>
      <PageHeader
        title="Customers"
        subtitle="Read-only view of registered clientele across the three organizations"
        breadcrumbs={[{ label: 'People' }, { label: 'Customers' }]}
      />

      {/* Clickable Division Customer KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KPICard
          title="Total Customers"
          value={customerMetrics.total.toLocaleString()}
          icon={<UserCheck className="w-5 h-5" />}
          subtitle="Across all 3 divisions"
          accentColor="#5A1A2E"
          actionHint="Show All"
          isActive={selectedOrgFilter === 'all'}
          onClick={() => setSelectedOrgFilter('all')}
        />
        {orgs.slice(0, 3).map((org) => {
          const count = customerMetrics.byOrg[org.organization_id] || 0;
          const pct =
            customerMetrics.total > 0
              ? ((count / customerMetrics.total) * 100).toFixed(1)
              : '0.0';
          return (
            <KPICard
              key={org.organization_id}
              title={org.org_name}
              value={count.toLocaleString()}
              icon={<OrgLogo orgCode={org.org_code} orgName={org.org_name} size="md" />}
              subtitle={`${pct}% of customer base`}
              accentColor={
                org.org_code === 'HAIR'
                  ? '#D4622B'
                  : org.org_code === 'SHOE'
                  ? '#A8556B'
                  : '#2D6A4F'
              }
              actionHint="Filter"
              isActive={selectedOrgFilter === org.organization_id}
              onClick={() =>
                setSelectedOrgFilter((prev) =>
                  prev === org.organization_id ? 'all' : org.organization_id
                )
              }
            />
          );
        })}
      </div>

      {/* Filter and Search Bar */}
      <div className="mb-5 bg-white p-4 rounded-xl border border-[#E6DCD0] shadow-2xs">
        <FilterBar filters={filterGroups} onReset={resetFilters}>
          <SearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search customers by name, email, address..."
          />
        </FilterBar>
      </div>

      {/* Customer DataTable */}
      <DataTable
        columns={columns}
        data={filteredCustomers}
        keyField="customer_id"
        isLoading={isLoading}
        pageSize={10}
        onRowClick={(c) => handleOpenCustomerDetail(c)}
        emptyState={{
          title: 'No customers found',
          description: 'No customer profiles match your search criteria.',
        }}
      />

      {/* Customer Detail Drawer */}
      <Sheet open={isDrawerOpen} onOpenChange={setIsDrawerOpen}>
        <SheetContent className="bg-white border-[#E6DCD0] sm:max-w-lg p-0 flex flex-col h-full">
          {selectedCustomer && (
            <>
              {/* Drawer Header */}
              <div className="p-6 bg-[#F5EFE6] border-b border-[#E6DCD0]">
                <SheetHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-full bg-[#5A1A2E] text-white font-bold text-sm flex items-center justify-center shadow-xs">
                        {selectedCustomer.full_name.charAt(0)}
                      </div>
                      <div>
                        <SheetTitle className="text-base font-bold text-[#5A1A2E]">
                          {selectedCustomer.full_name}
                        </SheetTitle>
                        <SheetDescription className="text-xs text-[#6B5A5F]">
                          Client ID: {selectedCustomer.customer_id.slice(0, 8)}...
                        </SheetDescription>
                      </div>
                    </div>
                    <OrgBadge
                      orgCode={selectedCustomer.orgCode}
                      orgName={selectedCustomer.orgName}
                    />
                  </div>
                </SheetHeader>

                <div className="mt-4 grid grid-cols-1 gap-2 text-xs text-[#6B5A5F]">
                  <div className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-[#5A1A2E]" />
                    <span className="text-[#2B1A1F] font-medium">{selectedCustomer.email}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-[#5A1A2E]" />
                    <span className="text-[#2B1A1F] font-medium">{selectedCustomer.phone}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-[#5A1A2E]" />
                    <span className="text-[#2B1A1F]">{selectedCustomer.address}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-[#5A1A2E]" />
                    <span>Member since {formatDate(selectedCustomer.created_at)}</span>
                  </div>
                </div>
              </div>

              {/* Transactions History List */}
              <div className="flex-1 overflow-y-auto p-6">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#5A1A2E] flex items-center gap-1.5">
                    <Receipt className="w-4 h-4 text-[#D4622B]" />
                    Purchase History ({customerTransactions.length})
                  </h4>
                  <span className="text-xs font-semibold text-[#4F7A5A]">
                    Total Spend:{' '}
                    {formatCurrency(
                      customerTransactions
                        .filter((t) => t.status === 'completed')
                        .reduce((sum, t) => sum + t.total_amount, 0)
                    )}
                  </span>
                </div>

                {isDrawerLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map((n) => (
                      <div key={n} className="h-20 bg-stone-100 rounded-xl animate-pulse" />
                    ))}
                  </div>
                ) : customerTransactions.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#6B5A5F] bg-[#FBF8F3] rounded-xl border border-[#E6DCD0]">
                    No recorded transactions for this customer.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {customerTransactions.map((tx) => (
                      <div
                        key={tx.transaction_id}
                        className="bg-[#FBF8F3] border border-[#E6DCD0] p-3.5 rounded-xl space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-[#5A1A2E]">
                            {tx.reference_no}
                          </span>
                          <StatusBadge status={tx.status} />
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-[#6B5A5F]">
                          <span>{formatDateTime(tx.transaction_at)}</span>
                          <span className="capitalize font-medium">via {tx.payment_method}</span>
                        </div>

                        <div className="pt-2 border-t border-[#E6DCD0]/60 flex items-center justify-between font-semibold">
                          <span className="text-[#6B5A5F] text-[11px]">
                            {tx.items.length} item(s) purchased
                          </span>
                          <span className="text-sm font-bold text-[#5A1A2E]">
                            {formatCurrency(tx.total_amount)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Drawer Read-Only Footer Note */}
              <div className="p-4 bg-[#FBF8F3] border-t border-[#E6DCD0] text-center text-[11px] text-[#6B5A5F]">
                Read-only administrative overview. Customer records are maintained by the respective division.
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
