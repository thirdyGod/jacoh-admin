'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { PageHeader } from '@/components/shared/page-header';
import { AppButton } from '@/components/shared/app-button';
import { KPICard } from '@/components/shared/kpi-card';
import { OrgBadge } from '@/components/shared/org-badge';
import { StatusBadge } from '@/components/shared/status-badge';
import * as dashboardService from '@/lib/services/dashboard.service';
import * as reportService from '@/lib/services/report.service';
import * as activityLogService from '@/lib/services/activity-log.service';
import * as inventoryService from '@/lib/services/inventory.service';
import * as orgService from '@/lib/services/organization.service';
import type {
  DashboardKPIs,
  ConsolidatedReportData,
  ActivityLog,
  InventoryWithProduct,
  Organization,
} from '@/types';
import {
  formatCurrency,
  formatRelativeTime,
  ORG_COLORS,
} from '@/lib/utils';
import {
  DollarSign,
  Receipt,
  Building2,
  AlertTriangle,
  ArrowRight,
  TrendingUp,
  BarChart3,
  Clock,
  Layers,
  ChevronRight,
  Package,
  Activity,
  ArrowUpRight,
  CheckCircle2,
  Grid3x3,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { toast } from 'sonner';

export default function DashboardPage() {
  const [kpis, setKpis] = useState<DashboardKPIs | null>(null);
  const [consolidatedReport, setConsolidatedReport] = useState<ConsolidatedReportData | null>(null);
  const [recentLogs, setRecentLogs] = useState<ActivityLog[]>([]);
  const [lowStockAlerts, setLowStockAlerts] = useState<InventoryWithProduct[]>([]);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [revenuePeriod, setRevenuePeriod] = useState<'monthly' | 'annual'>('monthly');
  const [isLoading, setIsLoading] = useState(true);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [kpiData, reportData, logs, lowStock, orgList] = await Promise.all([
        dashboardService.getDashboardKPIs(),
        reportService.getConsolidatedReport(),
        activityLogService.getRecentActivityLogs(6),
        inventoryService.getLowStockItems(),
        orgService.getOrganizations(),
      ]);

      setKpis(kpiData);
      setConsolidatedReport(reportData);
      setRecentLogs(logs);
      setLowStockAlerts(lowStock.slice(0, 5));
      setOrgs(orgList);
    } catch {
      toast.error('Failed to load dashboard metrics');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (isLoading || !kpis) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 bg-white/70 rounded-xl w-1/3" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-32 bg-white rounded-2xl border border-[#E6DCD0]" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 h-80 bg-white rounded-2xl border border-[#E6DCD0]" />
          <div className="lg:col-span-4 h-80 bg-white rounded-2xl border border-[#E6DCD0]" />
        </div>
      </div>
    );
  }

  // Calculate total revenue for division percentages
  const totalRev = consolidatedReport?.org_revenues.reduce((sum, item) => sum + item.revenue, 0) || 1;

  return (
    <div className="space-y-7">
      <PageHeader
        title="Executive Overview"
        subtitle="Centralized management console for JACOH Corporation and affiliated divisions"
        breadcrumbs={[{ label: 'Dashboard' }]}
        action={
          <div className="flex items-center gap-2">
            <Link href="/reports/olap">
              <AppButton variant="secondary" size="md" className="shadow-xs font-semibold">
                <Grid3x3 className="w-4 h-4 mr-1.5" />
                OLAP Explorer
              </AppButton>
            </Link>
            <Link href="/reports/consolidated">
              <AppButton variant="primary" size="md" className="shadow-xs font-semibold">
                <BarChart3 className="w-4 h-4 mr-1.5" />
                View Full Reports
              </AppButton>
            </Link>
          </div>
        }
      />

      {/* KPI Cards Grid with Brand Accents */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4.5">
        <KPICard
          title="Total Gross Revenue"
          value={formatCurrency(kpis.total_revenue)}
          icon={<DollarSign className="w-5 h-5" />}
          trendPct={kpis.revenue_change_pct}
          trendLabel="vs last month"
          accentColor="#5A1A2E"
        />
        <KPICard
          title="Settled Transactions"
          value={kpis.total_transactions}
          icon={<Receipt className="w-5 h-5" />}
          trendPct={kpis.transaction_change_pct}
          trendLabel="vs last month"
          accentColor="#D4622B"
        />
        <KPICard
          title="Active Organizations"
          value={`${kpis.active_organizations} / 3`}
          icon={<Building2 className="w-5 h-5" />}
          subtitle="Operating brand divisions"
          accentColor="#2D6A4F"
        />
        <KPICard
          title="Low Stock Items"
          value={kpis.low_stock_items}
          icon={<AlertTriangle className="w-5 h-5" />}
          subtitle="Triggering reorder thresholds"
          accentColor="#C98A1B"
        />
      </div>

      {/* Division Quick Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {consolidatedReport?.org_revenues.map((item) => {
          const sharePct = ((item.revenue / totalRev) * 100).toFixed(1);
          return (
            <Link
              key={item.org_code}
              href={`/organizations`}
              className="bg-white rounded-2xl border border-[#E6DCD0] p-4.5 shadow-2xs hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-3 h-3 rounded-full"
                      style={{
                        backgroundColor: item.color,
                        boxShadow: `0 0 8px ${item.color}88`,
                      }}
                    />
                    <h4 className="text-sm font-bold text-[#2B1A1F] group-hover:text-[#5A1A2E] transition-colors">
                      {item.org_name}
                    </h4>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-[#6B5A5F] group-hover:text-[#D4622B] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                </div>
                <div className="mt-3 flex items-baseline justify-between">
                  <span className="text-lg font-extrabold text-[#5A1A2E]">
                    {formatCurrency(item.revenue)}
                  </span>
                  <span className="text-xs font-semibold text-[#6B5A5F] bg-[#FBF8F3] px-2 py-0.5 rounded-full border border-[#E6DCD0]/60">
                    {sharePct}% share
                  </span>
                </div>
              </div>

              {/* Mini progress bar */}
              <div className="mt-3 w-full bg-[#F5EFE6] rounded-full h-1.5 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${sharePct}%`,
                    backgroundColor: item.color,
                  }}
                />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Main Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Consolidated Sales Trajectory Area Chart (8 cols) */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-[#E6DCD0] p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <h3 className="text-base font-bold text-[#5A1A2E] flex items-center gap-2">
                  <TrendingUp className="w-4.5 h-4.5 text-[#D4622B]" />
                  {revenuePeriod === 'monthly'
                    ? 'Consolidated Monthly Revenue Trajectory'
                    : 'Consolidated Annual Revenue Trajectory'}
                </h3>
                <p className="text-xs text-[#6B5A5F] mt-0.5">
                  {revenuePeriod === 'monthly'
                    ? 'Aggregate sales settlement trends across the past 6 calendar months'
                    : 'Yearly aggregate sales settlement trends across the past 5 calendar years'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="inline-flex items-center rounded-lg bg-[#F5EFE6] p-0.5 border border-[#E6DCD0]">
                  <button
                    type="button"
                    onClick={() => setRevenuePeriod('monthly')}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      revenuePeriod === 'monthly'
                        ? 'bg-[#5A1A2E] text-white shadow-2xs'
                        : 'text-[#6B5A5F] hover:text-[#5A1A2E]'
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    onClick={() => setRevenuePeriod('annual')}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      revenuePeriod === 'annual'
                        ? 'bg-[#5A1A2E] text-white shadow-2xs'
                        : 'text-[#6B5A5F] hover:text-[#5A1A2E]'
                    }`}
                  >
                    Annual
                  </button>
                </div>
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#FBF8F3] text-[#5A1A2E] border border-[#E6DCD0] shadow-2xs">
                  PHP (₱)
                </span>
              </div>
            </div>

            <div className="h-72 w-full">
              {consolidatedReport && (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={
                      revenuePeriod === 'monthly'
                        ? consolidatedReport.monthly_sales.map((m) => ({
                            label: m.month,
                            total: m.total,
                          }))
                        : consolidatedReport.annual_sales.map((a) => ({
                            label: a.year,
                            total: a.total,
                          }))
                    }
                    margin={{ top: 12, right: 12, left: 10, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="totalRevenueGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#5A1A2E" stopOpacity={0.4} />
                        <stop offset="50%" stopColor="#D4622B" stopOpacity={0.15} />
                        <stop offset="95%" stopColor="#5A1A2E" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="4 4" stroke="#E6DCD0" opacity={0.6} vertical={false} />
                    <XAxis
                      dataKey="label"
                      stroke="#6B5A5F"
                      fontSize={11}
                      tickLine={false}
                      axisLine={{ stroke: '#E6DCD0' }}
                    />
                    <YAxis
                      stroke="#6B5A5F"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(val) => `₱${(val / 1000).toFixed(0)}k`}
                    />
                    <Tooltip
                      formatter={(val: any) => [formatCurrency(Number(val) || 0), 'Consolidated Revenue']}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E6DCD0',
                        borderRadius: '12px',
                        boxShadow: '0 10px 25px -5px rgba(90, 26, 46, 0.15)',
                        fontSize: '12px',
                        fontWeight: '600',
                        color: '#2B1A1F',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="total"
                      stroke="#5A1A2E"
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#totalRevenueGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-[#E6DCD0]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#6B5A5F]">
            <span>Aggregate of Strand & Co., JACOH Step, and JACOH Apparel transactions</span>
            <Link
              href="/reports/consolidated"
              className="text-[#D4622B] font-semibold hover:underline inline-flex items-center gap-1 group"
            >
              Detailed comparative analysis
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>
        </div>

        {/* Revenue By Organization Bar Chart (4 cols) */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-[#E6DCD0] p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-[#5A1A2E] flex items-center gap-2">
                  <Layers className="w-4.5 h-4.5 text-[#D4622B]" />
                  Revenue by Org
                </h3>
                <p className="text-xs text-[#6B5A5F] mt-0.5">Division contribution breakdown</p>
              </div>
            </div>

            <div className="h-60 w-full">
              {consolidatedReport && (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={consolidatedReport.org_revenues}
                    margin={{ top: 12, right: 10, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="4 4" stroke="#E6DCD0" opacity={0.6} vertical={false} />
                    <XAxis
                      dataKey="org_code"
                      stroke="#6B5A5F"
                      fontSize={11}
                      tickLine={false}
                      axisLine={{ stroke: '#E6DCD0' }}
                    />
                    <YAxis
                      stroke="#6B5A5F"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(val) => `₱${(val / 1000).toFixed(0)}k`}
                    />
                    <Tooltip
                      formatter={(val: any) => [formatCurrency(Number(val) || 0), 'Revenue']}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E6DCD0',
                        borderRadius: '12px',
                        boxShadow: '0 10px 25px -5px rgba(90, 26, 46, 0.15)',
                        fontSize: '12px',
                        fontWeight: '600',
                      }}
                    />
                    <Bar dataKey="revenue" radius={[8, 8, 0, 0]}>
                      {consolidatedReport.org_revenues.map((entry) => (
                        <Cell key={entry.org_code} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-[#E6DCD0]/60 space-y-2 text-xs">
            {consolidatedReport?.org_revenues.map((item) => (
              <div key={item.org_code} className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[#2B1A1F] font-semibold">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.org_name}
                </span>
                <span className="font-extrabold text-[#5A1A2E]">{formatCurrency(item.revenue)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Two Column Section: Recent Activity Timeline & Low-Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Activity Timeline (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E6DCD0] p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-[#E6DCD0]/60 mb-4">
              <div>
                <h3 className="text-base font-bold text-[#5A1A2E] flex items-center gap-2">
                  <Clock className="w-4.5 h-4.5 text-[#D4622B]" />
                  Recent System Activity Feed
                </h3>
                <p className="text-xs text-[#6B5A5F] mt-0.5">Real-time administrative operations and audit events</p>
              </div>
              <Link href="/activity-logs" className="text-xs font-bold text-[#D4622B] hover:underline">
                View All
              </Link>
            </div>

            {/* Timeline view */}
            <div className="relative pl-3 space-y-4 before:absolute before:left-5 before:top-2 before:bottom-2 before:w-0.5 before:bg-[#E6DCD0]">
              {recentLogs.map((log) => (
                <div key={log.log_id} className="relative flex items-start gap-3.5 text-xs">
                  {/* Timeline bead */}
                  <div className="relative z-10 w-4.5 h-4.5 rounded-full bg-white border-2 border-[#D4622B] flex items-center justify-center shrink-0 mt-0.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-[#5A1A2E]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-[#2B1A1F] leading-snug">{log.details}</p>
                    <div className="flex items-center gap-2 text-[11px] text-[#6B5A5F] mt-0.5">
                      <span className="capitalize font-bold text-[#5A1A2E]">
                        {log.action.replace('_', ' ')}
                      </span>
                      <span>•</span>
                      <span>{log.ip_address}</span>
                      <span>•</span>
                      <span>{formatRelativeTime(log.created_at)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[#E6DCD0]/60 mt-4">
            <Link href="/activity-logs">
              <AppButton variant="ghost" size="sm" className="w-full text-xs font-bold text-[#5A1A2E] hover:bg-[#FBF8F3]">
                Open Full Activity Audit Trail →
              </AppButton>
            </Link>
          </div>
        </div>

        {/* Low-Stock Critical Alerts List (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E6DCD0] p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-[#E6DCD0]/60 mb-4">
              <div>
                <h3 className="text-base font-bold text-[#5A1A2E] flex items-center gap-2">
                  <AlertTriangle className="w-4.5 h-4.5 text-[#C98A1B]" />
                  Low-Stock Action Items
                </h3>
                <p className="text-xs text-[#6B5A5F] mt-0.5">Warehouses requiring replenishment</p>
              </div>
              <Link href="/inventory" className="text-xs font-bold text-[#D4622B] hover:underline">
                Inventory
              </Link>
            </div>

            <div className="divide-y divide-[#E6DCD0]/60">
              {lowStockAlerts.map((item) => {
                const isDepleted = item.quantity === 0;
                const ratio = Math.min(100, Math.round((item.quantity / Math.max(1, item.reorder_level)) * 100));

                return (
                  <div key={item.inventory_id} className="py-3.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-bold text-[#2B1A1F] truncate">{item.product_name}</p>
                        <p className="text-[11px] text-[#6B5A5F]">
                          {item.variant_label || 'Standard'} • <span className="font-semibold text-[#5A1A2E]">{item.org_name}</span>
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span
                          className={`font-mono font-extrabold text-xs px-2 py-0.5 rounded-full ${
                            isDepleted
                              ? 'text-[#B3382C] bg-[#B3382C]/10 border border-[#B3382C]/20'
                              : 'text-[#C98A1B] bg-[#C98A1B]/10 border border-[#C98A1B]/20'
                          }`}
                        >
                          {isDepleted ? 'Depleted (0)' : `${item.quantity} left`}
                        </span>
                      </div>
                    </div>

                    {/* Stock level progress bar */}
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-[#F5EFE6] rounded-full h-1.5 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.max(5, ratio)}%`,
                            backgroundColor: isDepleted ? '#B3382C' : '#C98A1B',
                          }}
                        />
                      </div>
                      <span className="text-[10px] text-[#6B5A5F] shrink-0 font-medium">
                        Reorder ≤ {item.reorder_level}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-[#E6DCD0]/60 mt-4">
            <Link href="/inventory">
              <AppButton variant="secondary" size="sm" className="w-full text-xs font-bold">
                Inspect All Inventory Records →
              </AppButton>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
