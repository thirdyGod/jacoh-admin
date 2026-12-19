'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { DataTable, type Column } from '@/components/shared/data-table';
import { OrgBadge } from '@/components/shared/org-badge';
import { SearchInput } from '@/components/shared/search-input';
import { FilterBar, type FilterGroup } from '@/components/shared/filter-bar';
import { KPICard } from '@/components/shared/kpi-card';
import * as inventoryService from '@/lib/services/inventory.service';
import * as orgService from '@/lib/services/organization.service';
import type { InventoryWithProduct, Organization } from '@/types';
import { formatDate } from '@/lib/utils';
import { useAuth } from '@/lib/auth/context';
import {
  Boxes,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  PackageCheck,
} from 'lucide-react';
import { toast } from 'sonner';

export default function InventoryPage() {
  const { selectedOrgId } = useAuth();
  const [inventory, setInventory] = useState<InventoryWithProduct[]>([]);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrgFilter, setSelectedOrgFilter] = useState('all');
  const [selectedStockFilter, setSelectedStockFilter] = useState('all');

  useEffect(() => {
    if (selectedOrgId) {
      setSelectedOrgFilter(selectedOrgId);
    }
  }, [selectedOrgId]);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [invList, orgList] = await Promise.all([
        inventoryService.getInventoryWithProducts(),
        orgService.getOrganizations(),
      ]);
      setInventory(invList);
      setOrgs(orgList);
    } catch {
      toast.error('Failed to load inventory levels');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredInventory = useMemo(() => {
    return inventory.filter((item) => {
      const matchesSearch =
        searchQuery === '' ||
        item.product_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.variant_label && item.variant_label.toLowerCase().includes(searchQuery.toLowerCase())) ||
        item.org_name.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesOrg =
        selectedOrgFilter === 'all' || item.organization_id === selectedOrgFilter;

      let matchesStock = true;
      if (selectedStockFilter === 'out_of_stock') {
        matchesStock = item.quantity === 0;
      } else if (selectedStockFilter === 'low_stock') {
        matchesStock = item.quantity > 0 && item.quantity <= item.reorder_level;
      } else if (selectedStockFilter === 'in_stock') {
        matchesStock = item.quantity > item.reorder_level;
      }

      return matchesSearch && matchesOrg && matchesStock;
    });
  }, [inventory, searchQuery, selectedOrgFilter, selectedStockFilter]);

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
      id: 'stock',
      label: 'Stock Status',
      allLabel: 'All Stock Statuses',
      value: selectedStockFilter,
      onChange: setSelectedStockFilter,
      options: [
        { label: 'Healthy (In Stock)', value: 'in_stock' },
        { label: 'Low Stock Alert', value: 'low_stock' },
        { label: 'Out of Stock', value: 'out_of_stock' },
      ],
    },
  ];

  const resetFilters = () => {
    setSelectedOrgFilter('all');
    setSelectedStockFilter('all');
    setSearchQuery('');
  };

  // Metrics
  const totalStocked = inventory.reduce((sum, i) => sum + i.quantity, 0);
  const lowStockCount = inventory.filter((i) => i.quantity > 0 && i.quantity <= i.reorder_level).length;
  const outOfStockCount = inventory.filter((i) => i.quantity === 0).length;

  const columns: Column<InventoryWithProduct>[] = [
    {
      key: 'product_name',
      header: 'Product Catalog Item',
      sortable: true,
      className: 'min-w-[190px]',
      render: (i) => (
        <div>
          <p className="font-semibold text-xs sm:text-sm text-[#2B1A1F]">{i.product_name}</p>
          <p className="text-[11px] text-[#6B5A5F]">
            Variant: <span className="font-medium text-[#D4622B]">{i.variant_label || 'Standard'}</span>
          </p>
        </div>
      ),
    },
    {
      key: 'org_name',
      header: 'Organization Division',
      sortable: true,
      className: 'whitespace-nowrap',
      render: (i) => {
        const org = orgs.find((o) => o.organization_id === i.organization_id);
        return <OrgBadge orgCode={org?.org_code || 'HAIR'} orgName={i.org_name} />;
      },
    },
    {
      key: 'quantity',
      header: 'Stock Level',
      sortable: true,
      className: 'whitespace-nowrap',
      render: (i) => {
        const isOutOfStock = i.quantity === 0;
        const isLow = i.quantity <= i.reorder_level;

        return (
          <div className="flex items-center gap-2">
            <span
              className={`font-mono text-xs sm:text-sm font-bold ${
                isOutOfStock
                  ? 'text-[#B3382C]'
                  : isLow
                  ? 'text-[#C98A1B]'
                  : 'text-[#4F7A5A]'
              }`}
            >
              {i.quantity} units
            </span>
            {isOutOfStock ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#B3382C]/10 text-[#B3382C] border border-[#B3382C]/20">
                <XCircle className="w-3 h-3" />
                Out of Stock
              </span>
            ) : isLow ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#C98A1B]/10 text-[#C98A1B] border border-[#C98A1B]/20">
                <AlertTriangle className="w-3 h-3" />
                Low Stock
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#4F7A5A]/10 text-[#4F7A5A]">
                <CheckCircle2 className="w-3 h-3" />
                Healthy
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'reorder_level',
      header: 'Reorder Threshold',
      sortable: true,
      render: (i) => (
        <span className="text-xs text-[#6B5A5F] font-mono">
          ≤ {i.reorder_level} units
        </span>
      ),
    },
    {
      key: 'updated_at',
      header: 'Last Restocked / Synced',
      sortable: true,
      render: (i) => (
        <span className="text-[11px] text-[#6B5A5F]">{formatDate(i.updated_at)}</span>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Inventory & Resources"
        subtitle="Centralized stock monitoring and warehouse reorder warnings across all operational organizations"
        breadcrumbs={[{ label: 'Operations' }, { label: 'Inventory' }]}
      />

      {/* KPI Cards Summary (Clickable to Quick-Filter) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <KPICard
          title="Total Stock On Hand"
          value={`${totalStocked.toLocaleString()} units`}
          icon={<PackageCheck className="w-5 h-5" />}
          subtitle={`Across ${inventory.length} variant allocations`}
          accentColor="#5A1A2E"
          actionHint="Show All"
          isActive={selectedStockFilter === 'all'}
          onClick={() => setSelectedStockFilter('all')}
        />
        <KPICard
          title="Low Stock Alerts"
          value={lowStockCount}
          icon={<AlertTriangle className="w-5 h-5" />}
          subtitle="Inventory quantity ≤ reorder threshold"
          accentColor="#C98A1B"
          actionHint="Filter"
          isActive={selectedStockFilter === 'low_stock'}
          onClick={() =>
            setSelectedStockFilter((prev) => (prev === 'low_stock' ? 'all' : 'low_stock'))
          }
        />
        <KPICard
          title="Depleted Out of Stock"
          value={outOfStockCount}
          icon={<XCircle className="w-5 h-5" />}
          subtitle="Requires immediate warehouse replenishment"
          accentColor="#B3382C"
          actionHint="Filter"
          isActive={selectedStockFilter === 'out_of_stock'}
          onClick={() =>
            setSelectedStockFilter((prev) => (prev === 'out_of_stock' ? 'all' : 'out_of_stock'))
          }
        />
      </div>

      {/* Filter and Search Bar */}
      <div className="mb-5 bg-white p-4 rounded-xl border border-[#E6DCD0] shadow-2xs">
        <FilterBar filters={filterGroups} onReset={resetFilters}>
          <SearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search catalog items, variants, or divisions..."
          />
        </FilterBar>
      </div>

      {/* Inventory DataTable */}
      <DataTable
        columns={columns}
        data={filteredInventory}
        keyField="inventory_id"
        isLoading={isLoading}
        pageSize={12}
        emptyState={{
          title: 'No inventory rows found',
          description: 'No inventory allocations match your search or filter settings.',
        }}
      />

      {/* Operational Notice */}
      <div className="mt-4 p-4 rounded-xl bg-white border border-[#E6DCD0] flex items-center justify-between text-xs text-[#6B5A5F]">
        <span>
          <strong>Notice:</strong> Inventory quantities are managed autonomously by the individual organizations through their localized POS and warehouse systems.
        </span>
        <span className="font-semibold text-[#5A1A2E]">Read-Only Oversight</span>
      </div>
    </div>
  );
}
