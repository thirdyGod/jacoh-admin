import { store } from '@/lib/mock/store';
import type { OrgReportData, ConsolidatedReportData, Transaction } from '@/types';
import { ORG_COLORS, CONSOLIDATED_COLOR } from '@/lib/utils';
import { getInventoryWithProducts } from './inventory.service';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function isRevenueTx(t: Transaction): boolean {
  return t.status === 'completed' || t.status === 'refunded';
}

function refundDeduction(t: Transaction): number {
  if (typeof t.refunded_amount === 'number') return t.refunded_amount;
  return t.status === 'refunded' ? t.total_amount : 0;
}

export function netRevenueOf(t: Transaction): number {
  if (!isRevenueTx(t)) return 0;
  return t.total_amount - refundDeduction(t);
}

function getAvailableYears(transactions: { transaction_at: string }[]): string[] {
  const currentYear = String(new Date().getFullYear());
  const set = new Set<string>([currentYear]);
  for (const t of transactions) {
    const y = t.transaction_at.slice(0, 4);
    if (/^\d{4}$/.test(y)) set.add(y);
  }
  return [...set].sort((a, b) => b.localeCompare(a));
}

function pickDefaultYear(transactions: { transaction_at: string }[], availableYears: string[]): string {
  // Prefer the most recent year that has sales in at least 2 distinct months (avoids sparse single-month flatlines)
  for (const y of availableYears) {
    const months = new Set(
      transactions.filter(t => t.transaction_at.startsWith(y)).map(t => t.transaction_at.slice(0, 7))
    );
    if (months.size >= 2) return y;
  }
  return availableYears[0] ?? String(new Date().getFullYear());
}

export async function getOrgReport(orgId: string, year?: string): Promise<OrgReportData | null> {
  const orgs = store.getOrganizations();
  const org = orgs.find(o => o.organization_id === orgId);
  if (!org) return null;

  const allOrgTx = store.getTransactions().filter(t => t.organization_id === orgId);
  const revenueTx = allOrgTx.filter(isRevenueTx);
  const completedTx = allOrgTx.filter(t => t.status === 'completed');
  const pendingCount = allOrgTx.filter(t => t.status === 'pending').length;
  const refundedCount = allOrgTx.filter(t => t.status === 'refunded').length;
  const cancelledCount = allOrgTx.filter(t => t.status === 'cancelled').length;
  const items = store.getTransactionItems();
  const products = store.getProducts().filter(p => p.organization_id === orgId);

  const grossRevenue = revenueTx.reduce((sum, t) => sum + t.total_amount, 0);
  const approvedRefunds = revenueTx.reduce((sum, t) => sum + refundDeduction(t), 0);
  const totalRevenue = grossRevenue - approvedRefunds;

  // Top products
  const productSales: Record<string, { name: string; sold: number; revenue: number }> = {};
  for (const tx of completedTx) {
    const txItems = items.filter(i => i.transaction_id === tx.transaction_id);
    for (const item of txItems) {
      const product = products.find(p => p.product_id === item.product_id);
      if (product) {
        if (!productSales[product.product_id]) {
          productSales[product.product_id] = { name: product.name, sold: 0, revenue: 0 };
        }
        productSales[product.product_id].sold += item.quantity;
        productSales[product.product_id].revenue += item.subtotal;
      }
    }
  }

  const topProducts = Object.values(productSales)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5)
    .map(p => ({ product_name: p.name, total_sold: p.sold, revenue: p.revenue }));

  // Available years & 12-month series for selected year
  const availableYears = getAvailableYears(revenueTx);
  const selectedYear = year && availableYears.includes(year)
    ? year
    : pickDefaultYear(revenueTx, availableYears);

  const salesOverTime = MONTH_NAMES.map((label, idx) => {
    const monthStr = `${selectedYear}-${String(idx + 1).padStart(2, '0')}`;
    const monthRevenue = revenueTx
      .filter(t => t.transaction_at.startsWith(monthStr))
      .reduce((sum, t) => sum + netRevenueOf(t), 0);
    return { month: `${label} ${selectedYear}`, revenue: monthRevenue };
  });

  // Annual sales (last 5 calendar years or earliest transaction year)
  const currentYear = new Date().getFullYear();
  const earliestYear = Math.min(currentYear - 4, ...availableYears.map(Number));
  const annualSales = [];
  for (let y = earliestYear; y <= currentYear; y++) {
    const yearStr = String(y);
    const yearTx = revenueTx.filter(t => t.transaction_at.startsWith(yearStr));
    const yearRevenue = yearTx.reduce((sum, t) => sum + netRevenueOf(t), 0);
    annualSales.push({
      year: yearStr,
      revenue: yearRevenue,
      transactions: yearTx.length,
    });
  }

  // Low stock
  const allInventory = await getInventoryWithProducts();
  const lowStock = allInventory.filter(
    i => i.organization_id === orgId && i.quantity <= i.reorder_level
  );

  return {
    organization: org,
    total_revenue: totalRevenue,
    gross_revenue: grossRevenue,
    approved_refunds: approvedRefunds,
    transaction_count: allOrgTx.length,
    completed_count: completedTx.length,
    pending_count: pendingCount,
    refunded_count: refundedCount,
    cancelled_count: cancelledCount,
    top_products: topProducts,
    sales_over_time: salesOverTime,
    annual_sales: annualSales,
    available_years: availableYears,
    selected_year: selectedYear,
    low_stock_items: lowStock,
  };
}

export async function getConsolidatedReport(year?: string): Promise<ConsolidatedReportData> {
  const orgs = store.getOrganizations();
  const revenueTx = store.getTransactions().filter(isRevenueTx);
  const completedTx = revenueTx.filter(t => t.status === 'completed');
  const items = store.getTransactionItems();
  const products = store.getProducts();

  const totalRevenue = revenueTx.reduce((sum, t) => sum + netRevenueOf(t), 0);

  // Revenue by org
  const orgRevenues = orgs.map(org => {
    const orgTx = revenueTx.filter(t => t.organization_id === org.organization_id);
    const revenue = orgTx.reduce((sum, t) => sum + netRevenueOf(t), 0);
    return {
      org_name: org.org_name,
      org_code: org.org_code,
      revenue,
      color: ORG_COLORS[org.org_code] || CONSOLIDATED_COLOR,
    };
  });

  // Available years & 12-month series for selected year
  const availableYears = getAvailableYears(revenueTx);
  const selectedYear = year && availableYears.includes(year)
    ? year
    : pickDefaultYear(revenueTx, availableYears);

  const monthlySales = MONTH_NAMES.map((label, idx) => {
    const monthStr = `${selectedYear}-${String(idx + 1).padStart(2, '0')}`;

    const getOrgMonthRevenue = (orgCode: string) => {
      const org = orgs.find(o => o.org_code === orgCode);
      if (!org) return 0;
      return revenueTx
        .filter(t => t.organization_id === org.organization_id && t.transaction_at.startsWith(monthStr))
        .reduce((sum, t) => sum + netRevenueOf(t), 0);
    };

    const hair = getOrgMonthRevenue('HAIR');
    const shoe = getOrgMonthRevenue('SHOE');
    const clothing = getOrgMonthRevenue('CLOTHING');

    return {
      month: `${label} ${selectedYear}`,
      hair_revenue: hair,
      shoe_revenue: shoe,
      clothing_revenue: clothing,
      total: hair + shoe + clothing,
    };
  });

  // Annual sales (last 5 calendar years or earliest transaction year)
  const currentYear = new Date().getFullYear();
  const earliestYear = Math.min(currentYear - 4, ...availableYears.map(Number));
  const annualSales = [];
  for (let y = earliestYear; y <= currentYear; y++) {
    const yearStr = String(y);
    const getOrgYearRevenue = (orgCode: string) => {
      const org = orgs.find(o => o.org_code === orgCode);
      if (!org) return 0;
      return revenueTx
        .filter(t => t.organization_id === org.organization_id && t.transaction_at.startsWith(yearStr))
        .reduce((sum, t) => sum + netRevenueOf(t), 0);
    };

    const hair = getOrgYearRevenue('HAIR');
    const shoe = getOrgYearRevenue('SHOE');
    const clothing = getOrgYearRevenue('CLOTHING');

    annualSales.push({
      year: yearStr,
      hair_revenue: hair,
      shoe_revenue: shoe,
      clothing_revenue: clothing,
      total: hair + shoe + clothing,
    });
  }

  // Revenue share
  const revenueShare = orgRevenues.map(o => ({
    org_name: o.org_name,
    percentage: totalRevenue > 0 ? (o.revenue / totalRevenue) * 100 : 0,
    color: o.color,
  }));

  // Top products (all orgs)
  const productSales: Record<string, { name: string; orgName: string; sold: number; revenue: number }> = {};
  for (const tx of completedTx) {
    const txItems = items.filter(i => i.transaction_id === tx.transaction_id);
    const org = orgs.find(o => o.organization_id === tx.organization_id);
    for (const item of txItems) {
      const product = products.find(p => p.product_id === item.product_id);
      if (product) {
        if (!productSales[product.product_id]) {
          productSales[product.product_id] = { name: product.name, orgName: org?.org_name ?? 'Unknown', sold: 0, revenue: 0 };
        }
        productSales[product.product_id].sold += item.quantity;
        productSales[product.product_id].revenue += item.subtotal;
      }
    }
  }

  const topProducts = Object.values(productSales)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10)
    .map(p => ({ product_name: p.name, org_name: p.orgName, total_sold: p.sold, revenue: p.revenue }));

  return {
    total_revenue: totalRevenue,
    org_revenues: orgRevenues,
    monthly_sales: monthlySales,
    annual_sales: annualSales,
    available_years: availableYears,
    selected_year: selectedYear,
    revenue_share: revenueShare,
    top_products: topProducts,
  };
}
