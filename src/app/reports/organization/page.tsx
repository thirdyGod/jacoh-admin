'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import { PageHeader } from '@/components/shared/page-header';
import { ReportNavTabs } from '@/components/shared/report-nav-tabs';
import { AppButton } from '@/components/shared/app-button';
import { OrgBadge } from '@/components/shared/org-badge';
import { OrgLogo } from '@/components/shared/org-logo';
import { KPICard } from '@/components/shared/kpi-card';
import { DataTable, type Column } from '@/components/shared/data-table';
import * as reportService from '@/lib/services/report.service';
import * as orgService from '@/lib/services/organization.service';
import type { OrgReportData, Organization, TopProductData, InventoryWithProduct } from '@/types';
import { formatCurrency, exportToCSV, ORG_COLORS } from '@/lib/utils';
import { useAuth } from '@/lib/auth/context';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
} from 'recharts';
import {
  BarChart3,
  DollarSign,
  Receipt,
  Download,
  AlertTriangle,
  Award,
} from 'lucide-react';
import { toast } from 'sonner';

export default function OrganizationReportPage() {
  const searchParams = useSearchParams();
  const { selectedOrgId } = useAuth();

  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [selectedOrg, setSelectedOrg] = useState<string>('');
  const [reportPeriod, setReportPeriod] = useState<'monthly' | 'annual'>('monthly');
  const [selectedYear, setSelectedYear] = useState<string>('');
  const [reportData, setReportData] = useState<OrgReportData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Initialize orgs list
  useEffect(() => {
    async function initOrgs() {
      const list = await orgService.getOrganizations();
      setOrgs(list);
      // Priority: query param -> auth selectedOrgId -> first org
      const paramOrg = searchParams.get('org');
      if (paramOrg && list.some((o) => o.organization_id === paramOrg)) {
        setSelectedOrg(paramOrg);
      } else if (selectedOrgId && list.some((o) => o.organization_id === selectedOrgId)) {
        setSelectedOrg(selectedOrgId);
      } else if (list.length > 0) {
        setSelectedOrg(list[0].organization_id);
      }
    }
    initOrgs();
  }, [searchParams, selectedOrgId]);

  const loadReport = useCallback(async () => {
    if (!selectedOrg) return;
    setIsLoading(true);
    try {
      const data = await reportService.getOrgReport(selectedOrg, selectedYear || undefined);
      setReportData(data);
      if (data && !selectedYear) {
        setSelectedYear(data.selected_year);
      }
    } catch {
      toast.error('Failed to load organization financial report.');
    } finally {
      setIsLoading(false);
    }
  }, [selectedOrg, selectedYear]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const currentOrg = orgs.find((o) => o.organization_id === selectedOrg);
  const orgColor = currentOrg ? ORG_COLORS[currentOrg.org_code] || '#5A1A2E' : '#5A1A2E';

  const handleExportCSV = () => {
    if (!reportData) return;
    const exportRows = reportData.top_products.map((p) => ({
      Organization: reportData.organization.org_name,
      ProductName: p.product_name,
      TotalUnitsSold: p.total_sold,
      TotalRevenue: p.revenue,
    }));
    exportToCSV(exportRows, `${reportData.organization.org_code}_Report_${new Date().toISOString().slice(0, 10)}`);
    toast.success('Report data exported to CSV');
  };

  const topProductColumns: Column<TopProductData>[] = [
    {
      key: 'product_name',
      header: 'Product',
      render: (p) => (
        <span className="font-semibold text-xs sm:text-sm text-[#2B1A1F]">{p.product_name}</span>
      ),
    },
    {
      key: 'total_sold',
      header: 'Units Sold',
      sortable: true,
      align: 'center',
      render: (p) => (
        <span className="font-bold text-xs text-[#5A1A2E]">{p.total_sold} units</span>
      ),
    },
    {
      key: 'revenue',
      header: 'Revenue Generated',
      sortable: true,
      align: 'right',
      render: (p) => (
        <span className="font-bold text-xs sm:text-sm text-[#4F7A5A]">
          {formatCurrency(p.revenue)}
        </span>
      ),
    },
  ];

  const lowStockColumns: Column<InventoryWithProduct>[] = [
    {
      key: 'product_name',
      header: 'Product Item',
      render: (i) => (
        <div>
          <p className="font-semibold text-xs text-[#2B1A1F]">{i.product_name}</p>
          <p className="text-[11px] text-[#6B5A5F]">Variant: {i.variant_label || 'Standard'}</p>
        </div>
      ),
    },
    {
      key: 'quantity',
      header: 'Stock Left',
      sortable: true,
      render: (i) => (
        <span className="font-mono text-xs font-bold text-[#B3382C]">{i.quantity} units</span>
      ),
    },
    {
      key: 'reorder_level',
      header: 'Reorder Level',
      sortable: true,
      render: (i) => <span className="text-xs text-[#6B5A5F]">≤ {i.reorder_level}</span>,
    },
  ];

  const avgOrderValue =
    reportData && reportData.completed_count > 0
      ? reportData.total_revenue / reportData.completed_count
      : 0;

  return (
    <div>
      <PageHeader
        title={currentOrg ? `${currentOrg.org_name} Report` : 'Organization Report'}
        subtitle="Performance analytics, historical revenue curves, top SKUs, and inventory risks"
        breadcrumbs={[{ label: 'Reports' }, { label: 'Organization' }]}
        action={
          <div className="flex items-center gap-2">
            {/* Org Selector */}
            <div className="flex items-center gap-2 bg-white border border-[#E6DCD0] rounded-lg px-3 py-1.5 shadow-2xs">
              <span className="text-xs text-[#6B5A5F] font-semibold">Division:</span>
              <select
                value={selectedOrg}
                onChange={(e) => setSelectedOrg(e.target.value)}
                className="bg-transparent text-xs font-bold text-[#5A1A2E] focus:outline-none cursor-pointer"
              >
                {orgs.map((o) => (
                  <option key={o.organization_id} value={o.organization_id}>
                    {o.org_name} ({o.org_code})
                  </option>
                ))}
              </select>
            </div>

            <AppButton variant="secondary" size="md" onClick={handleExportCSV}>
              <Download className="w-4 h-4 mr-1.5" />
              Export CSV
            </AppButton>
          </div>
        }
      />

      <ReportNavTabs />

      {/* Org Header Identification Banner */}
      {currentOrg && (
        <div
          className="mb-6 p-4 rounded-xl border flex items-center justify-between shadow-2xs"
          style={{
            borderColor: `${orgColor}40`,
            backgroundColor: `${orgColor}0D`,
          }}
        >
          <div className="flex items-center gap-3">
            <OrgLogo
              orgCode={currentOrg.org_code}
              orgName={currentOrg.org_name}
              size="lg"
              className="shadow-xs"
            />
            <div>
              <h2 className="font-bold text-sm text-[#2B1A1F]">{currentOrg.org_name}</h2>
              <p className="text-xs text-[#6B5A5F]">{currentOrg.description}</p>
            </div>
          </div>
          <OrgBadge orgCode={currentOrg.org_code} orgName={currentOrg.org_name} size="md" />
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <KPICard
          title="Division Net Revenue"
          value={reportData ? formatCurrency(reportData.total_revenue) : '₱0.00'}
          icon={<DollarSign className="w-5 h-5" />}
          subtitle={
            reportData && reportData.approved_refunds > 0
              ? `Gross ${formatCurrency(reportData.gross_revenue)} − Refunds ${formatCurrency(reportData.approved_refunds)}`
              : 'All completed settlements'
          }
        />
        <KPICard
          title="Total Transactions"
          value={reportData ? reportData.transaction_count.toLocaleString() : '0'}
          icon={<Receipt className="w-5 h-5" />}
          subtitle={
            reportData
              ? `${reportData.completed_count.toLocaleString()} Completed · ${reportData.refunded_count} Refunded · ${reportData.pending_count} Pending · ${reportData.cancelled_count} Cancelled`
              : 'Processed orders to date'
          }
        />
        <KPICard
          title="Average Order Value"
          value={formatCurrency(avgOrderValue)}
          icon={<BarChart3 className="w-5 h-5" />}
          subtitle="Per completed receipt"
        />
      </div>

      {/* Sales Over Time Chart */}
      <div className="bg-white rounded-xl border border-[#E6DCD0] p-6 shadow-xs mb-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-bold text-[#5A1A2E] flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#D4622B]" />
              {reportPeriod === 'monthly'
                ? `Monthly Revenue (${reportData?.selected_year ?? ''})`
                : 'Annual Revenue Summary'}
            </h3>
            <p className="text-xs text-[#6B5A5F]">
              {reportPeriod === 'monthly'
                ? 'Full 12-month revenue settlement trajectory (Jan – Dec)'
                : 'Year-over-year revenue settlement trajectory'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {reportPeriod === 'monthly' && reportData && reportData.available_years.length > 0 && (
              <select
                value={reportData.selected_year}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="bg-white border border-[#E6DCD0] rounded-lg px-2.5 py-1 text-xs font-bold text-[#5A1A2E] focus:outline-none cursor-pointer"
                aria-label="Select report year"
              >
                {reportData.available_years.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            )}
            <div className="inline-flex items-center rounded-lg bg-[#F5EFE6] p-0.5 border border-[#E6DCD0]">
              <button
                type="button"
                onClick={() => setReportPeriod('monthly')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  reportPeriod === 'monthly'
                    ? 'bg-[#5A1A2E] text-white shadow-2xs'
                    : 'text-[#6B5A5F] hover:text-[#5A1A2E]'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setReportPeriod('annual')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  reportPeriod === 'annual'
                    ? 'bg-[#5A1A2E] text-white shadow-2xs'
                    : 'text-[#6B5A5F] hover:text-[#5A1A2E]'
                }`}
              >
                Annual
              </button>
            </div>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-[#FBF8F3] text-[#2B1A1F] border border-[#E6DCD0]">
              PHP (₱) Currency
            </span>
          </div>
        </div>

        <div className="h-72 w-full">
          {reportData &&
          (reportPeriod === 'monthly'
            ? reportData.sales_over_time.length > 0
            : reportData.annual_sales.length > 0) ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={
                  reportPeriod === 'monthly'
                    ? reportData.sales_over_time.map((m) => ({ label: m.month, revenue: m.revenue }))
                    : reportData.annual_sales.map((a) => ({ label: a.year, revenue: a.revenue }))
                }
                margin={{ top: 10, right: 10, left: 10, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="orgGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={orgColor} stopOpacity={0.4} />
                    <stop offset="95%" stopColor={orgColor} stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6DCD0" vertical={false} />
                <XAxis
                  dataKey="label"
                  stroke="#6B5A5F"
                  fontSize={11}
                  tickLine={false}
                />
                <YAxis
                  stroke="#6B5A5F"
                  fontSize={11}
                  tickLine={false}
                  tickFormatter={(val) => `₱${(val / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  formatter={(value: any) => [formatCurrency(Number(value) || 0), 'Revenue']}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E6DCD0',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#2B1A1F',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke={orgColor}
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#orgGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-[#6B5A5F]">
              No sales recorded for this period.
            </div>
          )}
        </div>
      </div>

      {/* Two Column Layout: Top Products & Low Stock Risks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top 5 Products */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-[#5A1A2E] flex items-center gap-1.5">
              <Award className="w-4 h-4 text-[#D4622B]" />
              Top Products by Revenue
            </h3>
            <span className="text-xs text-[#6B5A5F]">Ranked 1 to 5</span>
          </div>
          <DataTable
            columns={topProductColumns}
            data={reportData?.top_products ?? []}
            keyField="product_name"
            isLoading={isLoading}
            pageSize={5}
            emptyState={{
              title: 'No sales data',
              description: 'No product sales recorded yet.',
            }}
          />
        </div>

        {/* Low Stock Risks */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-[#5A1A2E] flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-[#C98A1B]" />
              Low Stock Warnings ({reportData?.low_stock_items.length ?? 0})
            </h3>
            <span className="text-xs text-[#B3382C] font-semibold">Immediate reorder</span>
          </div>
          <DataTable
            columns={lowStockColumns}
            data={reportData?.low_stock_items ?? []}
            keyField="inventory_id"
            isLoading={isLoading}
            pageSize={5}
            emptyState={{
              title: 'Stock levels healthy',
              description: 'All inventory quantities are above the reorder threshold.',
            }}
          />
        </div>
      </div>
    </div>
  );
}
