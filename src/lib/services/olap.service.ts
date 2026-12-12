import { store } from '@/lib/mock/store';
import type { OrgCode, PaymentMethod, TransactionStatus } from '@/types';

/**
 * OLAP Cube Engine
 * ----------------
 * Builds a fact table (grain = one transaction line item) from the live,
 * Supabase-synced store and aggregates it across arbitrary dimensions.
 */

export type OlapDimension =
  | 'organization'
  | 'category'
  | 'product'
  | 'payment_method'
  | 'status'
  | 'time';

export type OlapMeasure = 'revenue' | 'units' | 'orders' | 'aov';
export type TimeGranularity = 'year' | 'quarter' | 'month';
export type StatusPreset = 'non_cancelled' | 'completed' | 'pending' | 'cancelled' | 'all';

export interface OlapFact {
  transaction_id: string;
  organization_id: string;
  org_name: string;
  org_code: OrgCode | null;
  category_id: string;
  category_name: string;
  product_id: string;
  product_name: string;
  payment_method: PaymentMethod;
  status: TransactionStatus;
  year: string;      // 2026
  quarter: string;   // 2026-Q4
  month: string;     // 2026-12
  revenue: number;
  units: number;
}

export interface OlapFilters {
  status: StatusPreset;
  organization_id: string | 'all';
  category_id: string | 'all';
  payment_method: PaymentMethod | 'all';
  year: string | 'all';
  /** Drill-down filters (applied on top of slice/dice filters) */
  drill: {
    organization?: string;
    category?: string;
    time?: string; // year ("2026") or quarter ("2026-Q4") prefix
  };
}

export interface PivotAxisItem {
  key: string;
  label: string;
}

export interface PivotResult {
  rows: PivotAxisItem[];
  cols: PivotAxisItem[]; // single "__total__" column when no column dimension
  cells: Record<string, Record<string, number>>;
  rowTotals: Record<string, number>;
  colTotals: Record<string, number>;
  grandTotal: number;
  maxCell: number;
}

export const DIMENSION_LABELS: Record<OlapDimension, string> = {
  organization: 'Organization',
  category: 'Category',
  product: 'Product',
  payment_method: 'Payment Method',
  status: 'Order Status',
  time: 'Time Period',
};

export const MEASURE_LABELS: Record<OlapMeasure, string> = {
  revenue: 'Revenue',
  units: 'Units Sold',
  orders: 'Order Count',
  aov: 'Avg Order Value',
};

export const STATUS_PRESET_LABELS: Record<StatusPreset, string> = {
  non_cancelled: 'Non-Cancelled',
  completed: 'Completed',
  pending: 'Pending',
  cancelled: 'Cancelled',
  all: 'All',
};

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: 'Cash',
  gcash: 'GCash',
  card: 'Card',
  bank_transfer: 'Bank Transfer',
  other: 'Other',
};

const STATUS_LABELS: Record<TransactionStatus, string> = {
  pending: 'Pending',
  completed: 'Completed',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function paymentLabel(p: PaymentMethod): string {
  return PAYMENT_LABELS[p] ?? p;
}

export function timeLabel(key: string): string {
  if (/^\d{4}-\d{2}$/.test(key)) {
    const [y, m] = key.split('-');
    return `${MONTHS[Number(m) - 1]} ${y}`;
  }
  if (/^\d{4}-Q\d$/.test(key)) {
    const [y, q] = key.split('-');
    return `${q} ${y}`;
  }
  return key;
}

// ---------- Fact table ----------

export function buildFacts(): OlapFact[] {
  const orgs = new Map(store.getOrganizations().map(o => [o.organization_id, o]));
  const products = new Map(store.getProducts().map(p => [p.product_id, p]));
  const categories = new Map(store.getCategories().map(c => [c.category_id, c]));
  const itemsByTx = new Map<string, ReturnType<typeof store.getTransactionItems>>();
  for (const item of store.getTransactionItems()) {
    const list = itemsByTx.get(item.transaction_id) ?? [];
    list.push(item);
    itemsByTx.set(item.transaction_id, list);
  }

  const facts: OlapFact[] = [];
  for (const tx of store.getTransactions()) {
    const d = new Date(tx.transaction_at);
    if (Number.isNaN(d.getTime())) continue;
    const year = String(d.getFullYear());
    const monthNum = d.getMonth() + 1;
    const month = `${year}-${String(monthNum).padStart(2, '0')}`;
    const quarter = `${year}-Q${Math.ceil(monthNum / 3)}`;
    const org = orgs.get(tx.organization_id);

    const base = {
      transaction_id: tx.transaction_id,
      organization_id: tx.organization_id,
      org_name: org?.org_name ?? 'Unknown Organization',
      org_code: org?.org_code ?? null,
      payment_method: tx.payment_method,
      status: tx.status,
      year,
      quarter,
      month,
    };

    const items = itemsByTx.get(tx.transaction_id) ?? [];
    if (items.length === 0) {
      facts.push({
        ...base,
        category_id: '__uncategorized__',
        category_name: 'Uncategorized',
        product_id: '__unknown__',
        product_name: 'Unspecified Items',
        revenue: tx.total_amount,
        units: 0,
      });
      continue;
    }

    for (const item of items) {
      const product = products.get(item.product_id);
      const category = product ? categories.get(product.category_id) : undefined;
      facts.push({
        ...base,
        category_id: category?.category_id ?? '__uncategorized__',
        category_name: category?.category_name ?? 'Uncategorized',
        product_id: item.product_id,
        product_name: product?.name ?? 'Deleted / Unknown Product',
        revenue: item.subtotal,
        units: item.quantity,
      });
    }
  }
  return facts;
}

// ---------- Slice & Dice ----------

function matchesStatus(status: TransactionStatus, preset: StatusPreset): boolean {
  switch (preset) {
    case 'non_cancelled': return status === 'completed' || status === 'pending';
    case 'completed': return status === 'completed';
    case 'pending': return status === 'pending';
    case 'cancelled': return status === 'cancelled';
    default: return true;
  }
}

export function applyFilters(facts: OlapFact[], f: OlapFilters): OlapFact[] {
  return facts.filter(x =>
    matchesStatus(x.status, f.status) &&
    (f.organization_id === 'all' || x.organization_id === f.organization_id) &&
    (f.category_id === 'all' || x.category_id === f.category_id) &&
    (f.payment_method === 'all' || x.payment_method === f.payment_method) &&
    (f.year === 'all' || x.year === f.year) &&
    (!f.drill.organization || x.organization_id === f.drill.organization) &&
    (!f.drill.category || x.category_id === f.drill.category) &&
    (!f.drill.time || x.month.startsWith(f.drill.time) || x.quarter === f.drill.time),
  );
}

// ---------- Dimension accessors ----------

export function dimensionItem(fact: OlapFact, dim: OlapDimension, g: TimeGranularity): PivotAxisItem {
  switch (dim) {
    case 'organization': return { key: fact.organization_id, label: fact.org_name };
    case 'category': return { key: fact.category_id, label: fact.category_name };
    case 'product': return { key: fact.product_id, label: fact.product_name };
    case 'payment_method': return { key: fact.payment_method, label: paymentLabel(fact.payment_method) };
    case 'status': return { key: fact.status, label: STATUS_LABELS[fact.status] ?? fact.status };
    case 'time': {
      const key = g === 'year' ? fact.year : g === 'quarter' ? fact.quarter : fact.month;
      return { key, label: timeLabel(key) };
    }
  }
}

// ---------- Aggregation ----------

interface Acc { revenue: number; units: number; orders: Set<string> }

const newAcc = (): Acc => ({ revenue: 0, units: 0, orders: new Set() });

function addTo(acc: Acc, f: OlapFact) {
  acc.revenue += f.revenue;
  acc.units += f.units;
  acc.orders.add(f.transaction_id);
}

function measureOf(acc: Acc | undefined, m: OlapMeasure): number {
  if (!acc) return 0;
  switch (m) {
    case 'revenue': return acc.revenue;
    case 'units': return acc.units;
    case 'orders': return acc.orders.size;
    case 'aov': return acc.orders.size > 0 ? acc.revenue / acc.orders.size : 0;
  }
}

export function summarize(facts: OlapFact[]) {
  const acc = newAcc();
  facts.forEach(f => addTo(acc, f));
  return {
    revenue: acc.revenue,
    units: acc.units,
    orders: acc.orders.size,
    aov: acc.orders.size > 0 ? acc.revenue / acc.orders.size : 0,
  };
}

export function buildPivot(
  facts: OlapFact[],
  rowDim: OlapDimension,
  colDim: OlapDimension | null,
  measure: OlapMeasure,
  granularity: TimeGranularity,
): PivotResult {
  const TOTAL = '__total__';
  const rowLabels = new Map<string, string>();
  const colLabels = new Map<string, string>();
  const cellAcc = new Map<string, Map<string, Acc>>();
  const rowAcc = new Map<string, Acc>();
  const colAcc = new Map<string, Acc>();
  const grand = newAcc();

  for (const f of facts) {
    const r = dimensionItem(f, rowDim, granularity);
    const c = colDim ? dimensionItem(f, colDim, granularity) : { key: TOTAL, label: MEASURE_LABELS[measure] };
    rowLabels.set(r.key, r.label);
    colLabels.set(c.key, c.label);

    let rowCells = cellAcc.get(r.key);
    if (!rowCells) { rowCells = new Map(); cellAcc.set(r.key, rowCells); }
    let cell = rowCells.get(c.key);
    if (!cell) { cell = newAcc(); rowCells.set(c.key, cell); }
    addTo(cell, f);

    let ra = rowAcc.get(r.key);
    if (!ra) { ra = newAcc(); rowAcc.set(r.key, ra); }
    addTo(ra, f);

    let ca = colAcc.get(c.key);
    if (!ca) { ca = newAcc(); colAcc.set(c.key, ca); }
    addTo(ca, f);

    addTo(grand, f);
  }

  const sortAxis = (labels: Map<string, string>, totals: Map<string, Acc>, dim: OlapDimension | null) => {
    const items = [...labels.entries()].map(([key, label]) => ({ key, label }));
    if (dim === 'time') return items.sort((a, b) => a.key.localeCompare(b.key));
    return items.sort((a, b) => measureOf(totals.get(b.key), measure) - measureOf(totals.get(a.key), measure));
  };

  const rows = sortAxis(rowLabels, rowAcc, rowDim);
  const cols = sortAxis(colLabels, colAcc, colDim);

  const cells: Record<string, Record<string, number>> = {};
  const rowTotals: Record<string, number> = {};
  const colTotals: Record<string, number> = {};
  let maxCell = 0;

  for (const r of rows) {
    cells[r.key] = {};
    for (const c of cols) {
      const v = measureOf(cellAcc.get(r.key)?.get(c.key), measure);
      cells[r.key][c.key] = v;
      if (v > maxCell) maxCell = v;
    }
    rowTotals[r.key] = measureOf(rowAcc.get(r.key), measure);
  }
  for (const c of cols) colTotals[c.key] = measureOf(colAcc.get(c.key), measure);

  return { rows, cols, cells, rowTotals, colTotals, grandTotal: measureOf(grand, measure), maxCell };
}

export function formatMeasure(value: number, measure: OlapMeasure): string {
  if (measure === 'revenue' || measure === 'aov') {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency', currency: 'PHP', maximumFractionDigits: 2,
    }).format(value);
  }
  return new Intl.NumberFormat('en-PH').format(Math.round(value));
}
