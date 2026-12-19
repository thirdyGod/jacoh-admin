'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { ReportNavTabs } from '@/components/shared/report-nav-tabs';
import { AppButton } from '@/components/shared/app-button';
import { OrgBadge } from '@/components/shared/org-badge';
import { OrgLogo } from '@/components/shared/org-logo';
import { KPICard } from '@/components/shared/kpi-card';
import { DataTable, type Column } from '@/components/shared/data-table';
import * as reportService from '@/lib/services/report.service';
import type { ConsolidatedReportData, ConsolidatedTopProductData } from '@/types';
import { formatCurrency, exportToCSV, ORG_COLORS, CONSOLIDATED_COLOR } from '@/lib/utils';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import {
  DollarSign,
  Download,
  Calendar,
  Layers,
  Award,
} from 'lucide-react';
import { toast } from 'sonner';

export default function ConsolidatedReportPage() {
  const [reportData, setReportData] = useState<ConsolidatedReportData | null>(null);
  const [reportPeriod, setReportPeriod] = useState<'monthly' | 'annual'>('monthly');
  const [selectedYear, setSelectedYear] = useState<string>('');
  const [dateRange, setDateRange] = useState<'all' | 'last6' | 'last3'>('all');
  const [isLoading, setIsLoading] = useState(true);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await reportService.getConsolidatedReport(selectedYear || undefined);
      setReportData(data);
      if (!selectedYear) setSelectedYear(data.selected_year);
    } catch {
      toast.error('Failed to load consolidated company reports.');
    } finally {
      setIsLoading(false);
    }
  }, [selectedYear]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleExportCSV = () => {
    if (!reportData) return;
    const rows = reportData.top_products.map((p) => ({
      ProductName: p.product_name,
      Organization: p.org_name,
      TotalUnitsSold: p.total_sold,
      TotalRevenue: p.revenue,
    }));
    exportToCSV(rows, `JACOH_Consolidated_Report_${new Date().toISOString().slice(0, 10)}`);
    toast.success('Consolidated performance report exported as CSV.');
  };

  // Filter monthly sales based on selected date range
  const filteredMonthlySales = React.useMemo(() => {
    if (!reportData) return [];
    if (dateRange === 'last3') {
      return reportData.monthly_sales.slice(-3);
    }
    if (dateRange === 'last6') {
      return reportData.monthly_sales.slice(-6);
    }
    return reportData.monthly_sales;
  }, [reportData, dateRange]);

  const topProductColumns: Column<ConsolidatedTopProductData>[] = [
    {
      key: 'product_name',
      header: 'Product Item',
      sortable: true,
      render: (p) => (
        <span className="font-semibold text-xs sm:text-sm text-[#2B1A1F]">{p.product_name}</span>
      ),
    },
    {
      key: 'org_name',
      header: 'Organization Division',
      sortable: true,
      render: (p) => {
        let code = 'HAIR';
        if (p.org_name.toLowerCase().includes('step') || p.org_name.toLowerCase().includes('footwear') || p.org_name.toLowerCase().includes('shoe')) code = 'SHOE';
        if (p.org_name.toLowerCase().includes('apparel') || p.org_name.toLowerCase().includes('clothing')) code = 'CLOTHING';
        return <OrgBadge orgCode={code} orgName={p.org_name} />;
      },
    },
    {
      key: 'total_sold',
      header: 'Total Units Sold',
      sortable: true,
      align: 'center',
      render: (p) => (
        <span className="font-bold text-xs text-[#5A1A2E]">{p.total_sold} units</span>
      ),
    },
    {
      key: 'revenue',
      header: 'Consolidated Revenue',
      sortable: true,
      align: 'right',
      render: (p) => (
        <span className="font-bold text-xs sm:text-sm text-[#4F7A5A]">
          {formatCurrency(p.revenue)}
        </span>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Consolidated Enterprise Reports"
        subtitle="Aggregate performance analytics, multi-organization comparative models, and company-wide market shares"
        breadcrumbs={[{ label: 'Reports' }, { label: 'Consolidated' }]}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {/* Period Toggle */}
            <div className="inline-flex items-center rounded-lg bg-white p-0.5 border border-[#E6DCD0] shadow-2xs">
              <button
                type="button"
                onClick={() => setReportPeriod('monthly')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  reportPeriod === 'monthly'
                    ? 'bg-[#5A1A2E] text-white'
                    : 'text-[#6B5A5F] hover:text-[#5A1A2E]'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setReportPeriod('annual')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  reportPeriod === 'annual'
                    ? 'bg-[#5A1A2E] text-white'
                    : 'text-[#6B5A5F] hover:text-[#5A1A2E]'
                }`}
              >
                Annual
              </button>
            </div>

            {/* Year & Date Range Selectors (Monthly only) */}
            {reportPeriod === 'monthly' && reportData && (
              <>
                <div className="flex items-center gap-2 bg-white border border-[#E6DCD0] rounded-lg px-3 py-1.5 shadow-2xs">
                  <Calendar className="w-3.5 h-3.5 text-[#5A1A2E]" />
                  <select
                    value={reportData.selected_year}
                    onChange={(e) => setSelectedYear(e.target.value)}
                    className="bg-transparent text-xs font-bold text-[#5A1A2E] focus:outline-none cursor-pointer"
                    aria-label="Select year"
                  >
                    {reportData.available_years.map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-2 bg-white border border-[#E6DCD0] rounded-lg px-3 py-1.5 shadow-2xs">
                  <select
                    value={dateRange}
                    onChange={(e) => setDateRange(e.target.value as 'all' | 'last6' | 'last3')}
                    className="bg-transparent text-xs font-semibold text-[#2B1A1F] focus:outline-none cursor-pointer"
                  >
                    <option value="all">Full 12 Months</option>
                    <option value="last6">Jul – Dec</option>
                    <option value="last3">Q4 (Oct – Dec)</option>
                  </select>
                </div>
              </>
            )}

            <AppButton variant="secondary" size="md" onClick={handleExportCSV}>
              <Download className="w-4 h-4 mr-1.5" />
              Export CSV
            </AppButton>
          </div>
        }
      />

      <ReportNavTabs />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
        <KPICard
          title="Company Gross Revenue"
          value={reportData ? formatCurrency(reportData.total_revenue) : '₱0.00'}
          icon={<DollarSign className="w-5 h-5" />}
          subtitle="All 3 organizations consolidated"
        />
        {reportData?.org_revenues.map((org) => (
          <KPICard
            key={org.org_code}
            title={`${org.org_name}`}
            value={formatCurrency(org.revenue)}
            icon={<OrgLogo orgCode={org.org_code} orgName={org.org_name} size="md" />}
            subtitle={`${
              reportData.total_revenue > 0
                ? ((org.revenue / reportData.total_revenue) * 100).toFixed(1)
                : 0
            }% contribution to total`}
          />
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8">
        {/* Chart 1: Revenue Comparison Bar Chart (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-[#E6DCD0] p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-[#5A1A2E]">Division Revenue Comparison</h3>
                <p className="text-xs text-[#6B5A5F]">Total revenue per operating entity</p>
              </div>
            </div>

            <div className="h-64 w-full">
              {reportData && (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={reportData.org_revenues} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E6DCD0" vertical={false} />
                    <XAxis dataKey="org_code" stroke="#6B5A5F" fontSize={11} tickLine={false} />
                    <YAxis
                      stroke="#6B5A5F"
                      fontSize={11}
                      tickLine={false}
                      tickFormatter={(val) => `₱${(val / 1000).toFixed(0)}k`}
                    />
                    <Tooltip
                      formatter={(val: any) => [formatCurrency(Number(val) || 0), 'Revenue']}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E6DCD0',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="revenue" radius={[6, 6, 0, 0]}>
                      {reportData.org_revenues.map((entry) => (
                        <Cell key={entry.org_code} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="flex items-center justify-center gap-4 text-xs text-[#6B5A5F] pt-3 border-t border-[#E6DCD0]/60">
            <span className="flex items-center gap-1.5">
              <OrgLogo orgCode="HAIR" orgName="Strand & Co." size="xs" /> Strand & Co.
            </span>
            <span className="flex items-center gap-1.5">
              <OrgLogo orgCode="SHOE" orgName="JACOH Step" size="xs" /> JACOH Step
            </span>
            <span className="flex items-center gap-1.5">
              <OrgLogo orgCode="CLOTHING" orgName="JACOH Apparel" size="xs" /> JACOH Apparel
            </span>
          </div>
        </div>

        {/* Chart 2: Revenue Share Donut Chart (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-[#E6DCD0] p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-[#5A1A2E]">Revenue Market Share Breakdown</h3>
                <p className="text-xs text-[#6B5A5F]">Percentage distribution of corporate sales</p>
              </div>
            </div>

            <div className="h-64 w-full flex items-center justify-center">
              {reportData && (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={reportData.revenue_share}
                      dataKey="percentage"
                      nameKey="org_name"
                      cx="50%"
                      cy="50%"
                      innerRadius={65}
                      outerRadius={95}
                      paddingAngle={4}
                    >
                      {reportData.revenue_share.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} stroke="#FFFFFF" strokeWidth={2} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: any) => [`${Number(val).toFixed(1)}%`, 'Share']}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E6DCD0',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Legend
                      verticalAlign="bottom"
                      height={36}
                      formatter={(value) => <span className="text-xs text-[#2B1A1F] font-medium">{value}</span>}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Full Width Monthly/Annual Sales Multi-Line Chart */}
      <div className="bg-white rounded-xl border border-[#E6DCD0] p-6 shadow-xs mb-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-[#5A1A2E]">
              {reportPeriod === 'monthly'
                ? 'Monthly Sales Trajectory (By Division & Total)'
                : 'Annual Sales Trajectory (By Division & Total)'}
            </h3>
            <p className="text-xs text-[#6B5A5F]">
              {reportPeriod === 'monthly'
                ? 'Individual entity trajectories plus consolidated company aggregate'
                : 'Year-over-year performance per division plus consolidated company aggregate (past 5 years)'}
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="flex items-center gap-1 font-semibold text-[#8C6B5D]">
              <span className="w-3 h-0.5 bg-[#8C6B5D] border border-dashed" /> Total
            </span>
          </div>
        </div>

        <div className="h-80 w-full">
          {reportData && (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={
                  reportPeriod === 'monthly'
                    ? filteredMonthlySales.map((m) => ({
                        label: m.month,
                        hair_revenue: m.hair_revenue,
                        shoe_revenue: m.shoe_revenue,
                        clothing_revenue: m.clothing_revenue,
                        total: m.total,
                      }))
                    : reportData.annual_sales.map((a) => ({
                        label: a.year,
                        hair_revenue: a.hair_revenue,
                        shoe_revenue: a.shoe_revenue,
                        clothing_revenue: a.clothing_revenue,
                        total: a.total,
                      }))
                }
                margin={{ top: 10, right: 20, left: 10, bottom: 0 }}
              >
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
                  formatter={(val: any, name: any) => {
                    const labelMap: Record<string, string> = {
                      hair_revenue: 'Strand & Co.',
                      shoe_revenue: 'JACOH Step',
                      clothing_revenue: 'JACOH Apparel',
                      total: 'Consolidated Total',
                    };
                    return [formatCurrency(Number(val) || 0), labelMap[name] || name];
                  }}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E6DCD0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend
                  formatter={(value) => {
                    const labelMap: Record<string, string> = {
                      hair_revenue: 'Strand & Co.',
                      shoe_revenue: 'JACOH Step',
                      clothing_revenue: 'JACOH Apparel',
                      total: 'Total Company Sales',
                    };
                    return <span className="text-xs text-[#2B1A1F] font-semibold">{labelMap[value] || value}</span>;
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="hair_revenue"
                  stroke={ORG_COLORS.HAIR}
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: ORG_COLORS.HAIR }}
                />
                <Line
                  type="monotone"
                  dataKey="shoe_revenue"
                  stroke={ORG_COLORS.SHOE}
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: ORG_COLORS.SHOE }}
                />
                <Line
                  type="monotone"
                  dataKey="clothing_revenue"
                  stroke={ORG_COLORS.CLOTHING}
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: ORG_COLORS.CLOTHING }}
                />
                <Line
                  type="monotone"
                  dataKey="total"
                  stroke={CONSOLIDATED_COLOR}
                  strokeWidth={3}
                  strokeDasharray="4 4"
                  dot={{ r: 4, fill: CONSOLIDATED_COLOR }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Company-Wide Top Products Table */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-bold text-[#5A1A2E] flex items-center gap-1.5">
              <Award className="w-4 h-4 text-[#D4622B]" />
              Company-Wide Top 10 Performing Products
            </h3>
            <p className="text-xs text-[#6B5A5F]">Highest generating SKUs across all three organizations</p>
          </div>
        </div>

        <DataTable
          columns={topProductColumns}
          data={reportData?.top_products ?? []}
          keyField="product_name"
          isLoading={isLoading}
          pageSize={10}
          emptyState={{
            title: 'No sales records',
            description: 'No product sales data available to rank.',
          }}
        />
      </div>
    </div>
  );
}
