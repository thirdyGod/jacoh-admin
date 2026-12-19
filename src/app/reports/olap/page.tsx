'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { ReportNavTabs } from '@/components/shared/report-nav-tabs';
import { AppButton } from '@/components/shared/app-button';
import { OrgLogo } from '@/components/shared/org-logo';
import { KPICard } from '@/components/shared/kpi-card';
import * as orgService from '@/lib/services/organization.service';
import * as productService from '@/lib/services/product.service';
import {
  buildFacts,
  applyFilters,
  buildPivot,
  summarize,
  formatMeasure,
  paymentLabel,
  DIMENSION_LABELS,
  MEASURE_LABELS,
  STATUS_PRESET_LABELS,
  type OlapDimension,
  type OlapFact,
  type OlapFilters,
  type OlapMeasure,
  type StatusPreset,
  type TimeGranularity,
} from '@/lib/services/olap.service';
import type { Category, Organization, PaymentMethod } from '@/types';
import { exportToCSV, CHART_COLORS } from '@/lib/utils';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import {
  Boxes,
  DollarSign,
  Download,
  Receipt,
  ShoppingBag,
  ArrowLeftRight,
  ChevronRight,
  CornerLeftUp,
  Layers3,
  Filter,
  RotateCcw,
  Grid3x3,
} from 'lucide-react';
import { toast } from 'sonner';

type DrillStep = {
  type: 'organization' | 'category' | 'time';
  key: string;
  label: string;
  prevRowDim: OlapDimension;
  prevGranularity: TimeGranularity;
};

const SERIES_COLORS = [...CHART_COLORS, '#4F7A5A', '#C98A1B', '#6B5A5F', '#B3382C'];
const MAX_CHART_ROWS = 12;
const MAX_CHART_SERIES = 8;
const PAYMENT_METHODS: PaymentMethod[] = ['cash', 'gcash', 'card', 'bank_transfer', 'other'];

const selectClass =
  'w-full bg-white border border-[#E6DCD0] rounded-lg px-3 py-2 text-xs font-semibold text-[#2B1A1F] focus:outline-none focus:ring-2 focus:ring-[#D4622B]/30 focus:border-[#D4622B] cursor-pointer';

function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="inline-flex flex-wrap items-center rounded-lg bg-[#F5EFE6] p-0.5 border border-[#E6DCD0]">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
            value === o.value ? 'bg-[#5A1A2E] text-white shadow-2xs' : 'text-[#6B5A5F] hover:text-[#5A1A2E]'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#6B5A5F] mb-1">
      {children}
    </span>
  );
}

export default function OlapExplorerPage() {
  const [facts, setFacts] = useState<OlapFact[]>([]);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Slice & dice
  const [status, setStatus] = useState<StatusPreset>('non_cancelled');
  const [orgFilter, setOrgFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [paymentFilter, setPaymentFilter] = useState<PaymentMethod | 'all'>('all');
  const [yearFilter, setYearFilter] = useState<string>('all');

  // Pivot configuration
  const [rowDim, setRowDim] = useState<OlapDimension>('organization');
  const [colDim, setColDim] = useState<OlapDimension | 'none'>('time');
  const [measure, setMeasure] = useState<OlapMeasure>('revenue');
  const [granularity, setGranularity] = useState<TimeGranularity>('month');

  // Drill-down path
  const [drillPath, setDrillPath] = useState<DrillStep[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [orgList, catList] = await Promise.all([
          orgService.getOrganizations(),
          productService.getCategories(),
        ]);
        if (cancelled) return;
        setOrgs(orgList);
        setCategories(catList);
        setFacts(buildFacts());
      } catch {
        if (!cancelled) toast.error('Failed to build the OLAP cube.');
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const years = useMemo(
    () => [...new Set(facts.map((f) => f.year))].sort((a, b) => b.localeCompare(a)),
    [facts],
  );

  const visibleCategories = useMemo(
    () => (orgFilter === 'all' ? categories : categories.filter((c) => c.organization_id === orgFilter)),
    [categories, orgFilter],
  );

  const filters: OlapFilters = useMemo(() => {
    const drill: OlapFilters['drill'] = {};
    for (const step of drillPath) drill[step.type] = step.key;
    return {
      status,
      organization_id: orgFilter,
      category_id: categoryFilter,
      payment_method: paymentFilter,
      year: yearFilter,
      drill,
    };
  }, [status, orgFilter, categoryFilter, paymentFilter, yearFilter, drillPath]);

  const filteredFacts = useMemo(() => applyFilters(facts, filters), [facts, filters]);
  const summary = useMemo(() => summarize(filteredFacts), [filteredFacts]);
  const effectiveColDim = colDim === 'none' || colDim === rowDim ? null : colDim;
  const pivot = useMemo(
    () => buildPivot(filteredFacts, rowDim, effectiveColDim, measure, granularity),
    [filteredFacts, rowDim, effectiveColDim, measure, granularity],
  );

  // ---------- Drill-down / Roll-up ----------
  const canDrillRow = (dim: OlapDimension) =>
    dim === 'organization' || dim === 'category' || (dim === 'time' && granularity !== 'month');

  const drillInto = (key: string, label: string) => {
    const step: DrillStep | null =
      rowDim === 'organization'
        ? { type: 'organization', key, label, prevRowDim: rowDim, prevGranularity: granularity }
        : rowDim === 'category'
          ? { type: 'category', key, label, prevRowDim: rowDim, prevGranularity: granularity }
          : rowDim === 'time' && granularity !== 'month'
            ? { type: 'time', key, label, prevRowDim: rowDim, prevGranularity: granularity }
            : null;
    if (!step) return;

    setDrillPath((prev) => [...prev.filter((s) => s.type !== step.type), step]);
    if (rowDim === 'organization') setRowDim('category');
    else if (rowDim === 'category') setRowDim('product');
    else setGranularity(granularity === 'year' ? 'quarter' : 'month');
  };

  const rollUpTo = (index: number) => {
    // index = number of steps to keep
    if (index >= drillPath.length) return;
    const target = drillPath[index];
    setRowDim(target.prevRowDim);
    setGranularity(target.prevGranularity);
    setDrillPath(drillPath.slice(0, index));
  };

  const resetAll = () => {
    setStatus('non_cancelled');
    setOrgFilter('all');
    setCategoryFilter('all');
    setPaymentFilter('all');
    setYearFilter('all');
    setRowDim('organization');
    setColDim('time');
    setMeasure('revenue');
    setGranularity('month');
    setDrillPath([]);
  };

  const swapAxes = () => {
    if (colDim === 'none') {
      toast.info('Pick a column dimension first to pivot the axes.');
      return;
    }
    const prevRow = rowDim;
    setRowDim(colDim);
    setColDim(prevRow);
  };

  // ---------- Chart data ----------
  const chartSeries = effectiveColDim ? pivot.cols.slice(0, MAX_CHART_SERIES) : pivot.cols;
  const chartData = pivot.rows.slice(0, MAX_CHART_ROWS).map((r) => {
    const point: Record<string, string | number> = { label: r.label };
    for (const c of chartSeries) point[c.key] = pivot.cells[r.key]?.[c.key] ?? 0;
    return point;
  });
  const stackBars = measure !== 'aov' && effectiveColDim !== null;

  // ---------- Export ----------
  const handleExport = () => {
    if (pivot.rows.length === 0) {
      toast.error('Nothing to export for the current slice.');
      return;
    }
    const rows = pivot.rows.map((r) => {
      const row: Record<string, unknown> = { [DIMENSION_LABELS[rowDim]]: r.label };
      for (const c of pivot.cols) row[effectiveColDim ? c.label : MEASURE_LABELS[measure]] = pivot.cells[r.key][c.key];
      if (effectiveColDim) row['Row Total'] = pivot.rowTotals[r.key];
      return row;
    });
    const totalRow: Record<string, unknown> = { [DIMENSION_LABELS[rowDim]]: 'GRAND TOTAL' };
    for (const c of pivot.cols) totalRow[effectiveColDim ? c.label : MEASURE_LABELS[measure]] = pivot.colTotals[c.key];
    if (effectiveColDim) totalRow['Row Total'] = pivot.grandTotal;
    rows.push(totalRow);
    exportToCSV(rows, `JACOH_OLAP_${MEASURE_LABELS[measure].replace(/\s+/g, '')}_${new Date().toISOString().slice(0, 10)}`);
    toast.success('Pivot table exported to CSV.');
  };

  const dimensionOptions = (Object.keys(DIMENSION_LABELS) as OlapDimension[]).map((d) => ({
    value: d,
    label: DIMENSION_LABELS[d],
  }));

  const heat = (value: number) => {
    const t = pivot.maxCell > 0 ? value / pivot.maxCell : 0;
    if (value <= 0) return { background: 'transparent', color: '#B5A6A0' };
    return {
      background: `rgba(212, 98, 43, ${(0.07 + t * 0.6).toFixed(3)})`,
      color: t > 0.6 ? '#FFFFFF' : '#2B1A1F',
    };
  };

  const activeSliceCount =
    (status !== 'non_cancelled' ? 1 : 0) +
    (orgFilter !== 'all' ? 1 : 0) +
    (categoryFilter !== 'all' ? 1 : 0) +
    (paymentFilter !== 'all' ? 1 : 0) +
    (yearFilter !== 'all' ? 1 : 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="OLAP Explorer"
        subtitle="Multi-dimensional analysis across every connected division — slice, dice, drill down, roll up and pivot"
        breadcrumbs={[{ label: 'Reports' }, { label: 'OLAP Explorer' }]}
        action={
          <div className="flex items-center gap-2">
            <AppButton variant="ghost" size="md" onClick={resetAll}>
              <RotateCcw className="w-4 h-4 mr-1.5" />
              Reset
            </AppButton>
            <AppButton variant="secondary" size="md" onClick={handleExport}>
              <Download className="w-4 h-4 mr-1.5" />
              Export Pivot CSV
            </AppButton>
          </div>
        }
      />

      <ReportNavTabs className="mb-0" />

      {/* KPI summary of the current cube slice */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard title="Revenue" value={formatMeasure(summary.revenue, 'revenue')} icon={<DollarSign className="w-5 h-5" />} subtitle="Current slice" accentColor="#5A1A2E" />
        <KPICard title="Orders" value={formatMeasure(summary.orders, 'orders')} icon={<Receipt className="w-5 h-5" />} subtitle="Distinct transactions" accentColor="#D4622B" />
        <KPICard title="Units Sold" value={formatMeasure(summary.units, 'units')} icon={<ShoppingBag className="w-5 h-5" />} subtitle="Line-item quantity" accentColor="#A8556B" />
        <KPICard title="Avg Order Value" value={formatMeasure(summary.aov, 'aov')} icon={<Boxes className="w-5 h-5" />} subtitle="Revenue ÷ orders" accentColor="#4F7A5A" />
      </div>

      {/* Slice & Dice */}
      <div className="bg-white rounded-2xl border border-[#E6DCD0] p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-[#5A1A2E] flex items-center gap-2">
            <Filter className="w-4 h-4 text-[#D4622B]" />
            Slice &amp; Dice
            {activeSliceCount > 0 && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#D4622B] text-white">
                {activeSliceCount} active
              </span>
            )}
          </h3>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#6B5A5F]">Order status</span>
            <Segmented
              value={status}
              onChange={setStatus}
              options={(Object.keys(STATUS_PRESET_LABELS) as StatusPreset[]).map((s) => ({
                value: s,
                label: STATUS_PRESET_LABELS[s],
              }))}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label>
            <FieldLabel>Organization</FieldLabel>
            <select
              className={selectClass}
              value={orgFilter}
              onChange={(e) => {
                setOrgFilter(e.target.value);
                setCategoryFilter('all');
              }}
            >
              <option value="all">All Organizations</option>
              {orgs.map((o) => (
                <option key={o.organization_id} value={o.organization_id}>{o.org_name}</option>
              ))}
            </select>
          </label>
          <label>
            <FieldLabel>Category</FieldLabel>
            <select className={selectClass} value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="all">All Categories</option>
              {visibleCategories.map((c) => (
                <option key={c.category_id} value={c.category_id}>{c.category_name}</option>
              ))}
            </select>
          </label>
          <label>
            <FieldLabel>Payment Method</FieldLabel>
            <select
              className={selectClass}
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value as PaymentMethod | 'all')}
            >
              <option value="all">All Methods</option>
              {PAYMENT_METHODS.map((p) => (
                <option key={p} value={p}>{paymentLabel(p)}</option>
              ))}
            </select>
          </label>
          <label>
            <FieldLabel>Year</FieldLabel>
            <select className={selectClass} value={yearFilter} onChange={(e) => setYearFilter(e.target.value)}>
              <option value="all">All Years</option>
              {years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Pivot configuration */}
      <div className="bg-white rounded-2xl border border-[#E6DCD0] p-5 shadow-2xs">
        <h3 className="text-sm font-bold text-[#5A1A2E] flex items-center gap-2 mb-4">
          <Grid3x3 className="w-4 h-4 text-[#D4622B]" />
          Pivot Configuration
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr_1fr_auto] gap-3 items-end">
          <label>
            <FieldLabel>Rows</FieldLabel>
            <select
              className={selectClass}
              value={rowDim}
              onChange={(e) => {
                setRowDim(e.target.value as OlapDimension);
                setDrillPath([]);
              }}
            >
              {dimensionOptions.map((d) => (
                <option key={d.value} value={d.value}>{d.label}</option>
              ))}
            </select>
          </label>
          <AppButton variant="secondary" size="md" onClick={swapAxes} title="Swap rows and columns">
            <ArrowLeftRight className="w-4 h-4 mr-1.5" />
            Pivot
          </AppButton>
          <label>
            <FieldLabel>Columns</FieldLabel>
            <select
              className={selectClass}
              value={colDim}
              onChange={(e) => setColDim(e.target.value as OlapDimension | 'none')}
            >
              <option value="none">None (single measure)</option>
              {dimensionOptions
                .filter((d) => d.value !== rowDim)
                .map((d) => (
                  <option key={d.value} value={d.value}>{d.label}</option>
                ))}
            </select>
          </label>
          <label>
            <FieldLabel>Measure</FieldLabel>
            <select className={selectClass} value={measure} onChange={(e) => setMeasure(e.target.value as OlapMeasure)}>
              {(Object.keys(MEASURE_LABELS) as OlapMeasure[]).map((m) => (
                <option key={m} value={m}>{MEASURE_LABELS[m]}</option>
              ))}
            </select>
          </label>
          <div>
            <FieldLabel>Time Granularity</FieldLabel>
            <Segmented
              value={granularity}
              onChange={setGranularity}
              options={[
                { value: 'year', label: 'Year' },
                { value: 'quarter', label: 'Quarter' },
                { value: 'month', label: 'Month' },
              ]}
            />
          </div>
        </div>

        {/* Drill path breadcrumbs */}
        <div className="mt-4 pt-4 border-t border-[#E6DCD0]/70 flex flex-wrap items-center gap-1.5 text-xs">
          <Layers3 className="w-3.5 h-3.5 text-[#D4622B] mr-1" />
          <span className="font-bold uppercase tracking-wider text-[10px] text-[#6B5A5F] mr-1">Drill path</span>
          <button
            type="button"
            onClick={() => rollUpTo(0)}
            className={`px-2 py-0.5 rounded-md font-semibold cursor-pointer ${
              drillPath.length === 0 ? 'bg-[#5A1A2E] text-white' : 'text-[#5A1A2E] hover:bg-[#F5EFE6]'
            }`}
          >
            All Data
          </button>
          {drillPath.map((step, i) => (
            <React.Fragment key={`${step.type}-${step.key}`}>
              <ChevronRight className="w-3.5 h-3.5 text-[#B5A6A0]" />
              <button
                type="button"
                onClick={() => rollUpTo(i + 1)}
                className={`px-2 py-0.5 rounded-md font-semibold cursor-pointer ${
                  i === drillPath.length - 1 ? 'bg-[#5A1A2E] text-white' : 'text-[#5A1A2E] hover:bg-[#F5EFE6]'
                }`}
              >
                <span className="opacity-70 font-medium">{DIMENSION_LABELS[step.type]}:</span> {step.label}
              </button>
            </React.Fragment>
          ))}
          {drillPath.length > 0 && (
            <button
              type="button"
              onClick={() => rollUpTo(drillPath.length - 1)}
              className="ml-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold text-[#D4622B] hover:bg-[#F6DCCB]/50 cursor-pointer"
            >
              <CornerLeftUp className="w-3.5 h-3.5" />
              Roll up
            </button>
          )}
          {drillPath.length === 0 && canDrillRow(rowDim) && (
            <span className="ml-auto text-[11px] text-[#6B5A5F]">Tip: click a row to drill down</span>
          )}
        </div>
      </div>

      {/* Chart */}
      <div className="bg-white rounded-2xl border border-[#E6DCD0] p-6 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-bold text-[#5A1A2E]">
              {MEASURE_LABELS[measure]} by {DIMENSION_LABELS[rowDim]}
              {effectiveColDim ? ` × ${DIMENSION_LABELS[effectiveColDim]}` : ''}
            </h3>
            <p className="text-xs text-[#6B5A5F]">
              {pivot.rows.length > MAX_CHART_ROWS || pivot.cols.length > MAX_CHART_SERIES
                ? `Showing top ${Math.min(pivot.rows.length, MAX_CHART_ROWS)} rows${
                    effectiveColDim ? ` and ${Math.min(pivot.cols.length, MAX_CHART_SERIES)} series` : ''
                  } — full detail in the pivot table below`
                : 'Visualization synced with the pivot table below'}
            </p>
          </div>
        </div>
        <div className="h-80 w-full">
          {isLoading ? (
            <div className="h-full bg-[#FBF8F3] rounded-xl animate-pulse" />
          ) : chartData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-[#6B5A5F]">
              No data in the current slice.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6DCD0" vertical={false} />
                <XAxis dataKey="label" stroke="#6B5A5F" fontSize={11} tickLine={false} interval={0} tick={{ fontSize: 10 }} />
                <YAxis
                  stroke="#6B5A5F"
                  fontSize={11}
                  tickLine={false}
                  tickFormatter={(v) =>
                    measure === 'revenue' || measure === 'aov' ? `₱${(Number(v) / 1000).toFixed(0)}k` : String(v)
                  }
                />
                <Tooltip
                  formatter={(v, name) => {
                    const col = chartSeries.find((c) => c.key === name);
                    return [formatMeasure(Number(v) || 0, measure), col?.label ?? String(name)];
                  }}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E6DCD0',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                {effectiveColDim && (
                  <Legend
                    formatter={(value) => (
                      <span className="text-xs text-[#2B1A1F] font-semibold">
                        {chartSeries.find((c) => c.key === value)?.label ?? value}
                      </span>
                    )}
                  />
                )}
                {chartSeries.map((c, i) => (
                  <Bar
                    key={c.key}
                    dataKey={c.key}
                    stackId={stackBars ? 'stack' : undefined}
                    fill={SERIES_COLORS[i % SERIES_COLORS.length]}
                    radius={stackBars ? undefined : [6, 6, 0, 0]}
                    onClick={(_, idx) => {
                      const row = pivot.rows[idx];
                      if (row && canDrillRow(rowDim)) drillInto(row.key, row.label);
                    }}
                    className={canDrillRow(rowDim) ? 'cursor-pointer' : undefined}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Pivot table with heatmap */}
      <div className="bg-white rounded-2xl border border-[#E6DCD0] shadow-2xs overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E6DCD0] flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#5A1A2E] flex items-center gap-2">
            <Grid3x3 className="w-4 h-4 text-[#D4622B]" />
            Pivot Table
          </h3>
          <div className="flex items-center gap-2 text-[11px] text-[#6B5A5F]">
            <span>Low</span>
            <div
              className="w-24 h-2 rounded-full"
              style={{ background: 'linear-gradient(90deg, rgba(212,98,43,0.07), rgba(212,98,43,0.67))' }}
            />
            <span>High</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="h-48 m-5 bg-[#FBF8F3] rounded-xl animate-pulse" />
          ) : pivot.rows.length === 0 ? (
            <div className="py-14 text-center text-xs text-[#6B5A5F]">
              No transactions match the current slice. Try widening the filters or resetting.
            </div>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#FBF8F3] text-[#5A1A2E]">
                  <th className="sticky left-0 z-10 bg-[#FBF8F3] text-left font-bold px-4 py-3 whitespace-nowrap border-r border-[#E6DCD0]">
                    {DIMENSION_LABELS[rowDim]}
                    {effectiveColDim && (
                      <span className="text-[#6B5A5F] font-medium"> \ {DIMENSION_LABELS[effectiveColDim]}</span>
                    )}
                  </th>
                  {pivot.cols.map((c) => (
                    <th key={c.key} className="text-right font-bold px-4 py-3 whitespace-nowrap">
                      {effectiveColDim === 'organization' ? (
                        <span className="inline-flex items-center justify-end gap-1.5">
                          <OrgLogo orgName={c.label} size="xs" />
                          {c.label}
                        </span>
                      ) : effectiveColDim ? (
                        c.label
                      ) : (
                        MEASURE_LABELS[measure]
                      )}
                    </th>
                  ))}
                  {effectiveColDim && (
                    <th className="text-right font-extrabold px-4 py-3 whitespace-nowrap bg-[#F5EFE6] border-l border-[#E6DCD0]">
                      Total
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {pivot.rows.map((r) => {
                  const drillable = canDrillRow(rowDim);
                  return (
                    <tr key={r.key} className="border-t border-[#E6DCD0]/70 hover:bg-[#FBF8F3]/60">
                      <td className="sticky left-0 z-10 bg-white px-4 py-2.5 whitespace-nowrap border-r border-[#E6DCD0] font-semibold text-[#2B1A1F]">
                        {drillable ? (
                          <button
                            type="button"
                            onClick={() => drillInto(r.key, r.label)}
                            className="inline-flex items-center gap-1.5 text-[#5A1A2E] hover:text-[#D4622B] hover:underline cursor-pointer"
                            title="Drill down"
                          >
                            {rowDim === 'organization' && <OrgLogo orgName={r.label} size="xs" />}
                            {r.label}
                            <ChevronRight className="w-3 h-3" />
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1.5">
                            {rowDim === 'organization' && <OrgLogo orgName={r.label} size="xs" />}
                            {r.label}
                          </span>
                        )}
                      </td>
                      {pivot.cols.map((c) => {
                        const v = pivot.cells[r.key]?.[c.key] ?? 0;
                        return (
                          <td
                            key={c.key}
                            className="text-right px-4 py-2.5 whitespace-nowrap font-mono font-semibold"
                            style={heat(v)}
                          >
                            {v > 0 ? formatMeasure(v, measure) : '—'}
                          </td>
                        );
                      })}
                      {effectiveColDim && (
                        <td className="text-right px-4 py-2.5 whitespace-nowrap font-mono font-extrabold text-[#5A1A2E] bg-[#FBF8F3] border-l border-[#E6DCD0]">
                          {formatMeasure(pivot.rowTotals[r.key], measure)}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-[#5A1A2E]/30 bg-[#F5EFE6] text-[#5A1A2E]">
                  <td className="sticky left-0 z-10 bg-[#F5EFE6] px-4 py-3 font-extrabold whitespace-nowrap border-r border-[#E6DCD0]">
                    Grand Total
                  </td>
                  {pivot.cols.map((c) => (
                    <td key={c.key} className="text-right px-4 py-3 font-mono font-extrabold whitespace-nowrap">
                      {formatMeasure(pivot.colTotals[c.key], measure)}
                    </td>
                  ))}
                  {effectiveColDim && (
                    <td className="text-right px-4 py-3 font-mono font-black whitespace-nowrap border-l border-[#E6DCD0]">
                      {formatMeasure(pivot.grandTotal, measure)}
                    </td>
                  )}
                </tr>
              </tfoot>
            </table>
          )}
        </div>
        {measure === 'aov' || measure === 'orders' ? (
          <p className="px-5 py-3 text-[11px] text-[#6B5A5F] border-t border-[#E6DCD0]/70">
            Note: {MEASURE_LABELS[measure]} totals are recomputed from distinct orders, so they may not equal the sum of
            the cells (one order can span several products or categories).
          </p>
        ) : null}
      </div>
    </div>
  );
}
