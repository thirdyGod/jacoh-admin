import { store } from '@/lib/mock/store';
import type { OrgReportData, ConsolidatedReportData, InventoryWithProduct } from '@/types';
import { ORG_COLORS, CONSOLIDATED_COLOR } from '@/lib/utils';
import { getInventoryWithProducts } from './inventory.service';
import { format, subMonths } from 'date-fns';

export async function getOrgReport(orgId: string): Promise<OrgReportData | null> {
  const orgs = store.getOrganizations();
  const org = orgs.find(o => o.organization_id === orgId);
  if (!org) return null;

  const transactions = store.getTransactions().filter(
    t => t.organization_id === orgId && t.status === 'completed'
  );
  const items = store.getTransactionItems();
  const products = store.getProducts().filter(p => p.organization_id === orgId);

  const totalRevenue = transactions.reduce((sum, t) => sum + t.total_amount, 0);

  // Top products
  const productSales: Record<string, { name: string; sold: number; revenue: number }> = {};
  for (const tx of transactions) {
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

  // Sales over time (last 6 months)
  const salesOverTime = [];
  for (let i = 5; i >= 0; i--) {
    const date = subMonths(new Date(), i);
    const monthStr = format(date, 'yyyy-MM');
    const monthLabel = format(date, 'MMM yyyy');
    const monthRevenue = transactions
      .filter(t => t.transaction_at.startsWith(monthStr))
      .reduce((sum, t) => sum + t.total_amount, 0);
    salesOverTime.push({ month: monthLabel, revenue: monthRevenue });
  }

  // Annual sales (last 5 calendar years)
  const currentYear = new Date().getFullYear();
  const annualSales = [];
  for (let y = currentYear - 4; y <= currentYear; y++) {
    const yearStr = String(y);
    const yearTx = transactions.filter(t => t.transaction_at.startsWith(yearStr));
    const yearRevenue = yearTx.reduce((sum, t) => sum + t.total_amount, 0);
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
    transaction_count: transactions.length,
    top_products: topProducts,
    sales_over_time: salesOverTime,
    annual_sales: annualSales,
    low_stock_items: lowStock,
  };
}

export async function getConsolidatedReport(): Promise<ConsolidatedReportData> {
  const orgs = store.getOrganizations();
  const transactions = store.getTransactions().filter(t => t.status === 'completed');
  const items = store.getTransactionItems();
  const products = store.getProducts();

  const totalRevenue = transactions.reduce((sum, t) => sum + t.total_amount, 0);

  // Revenue by org
  const orgRevenues = orgs.map(org => {
    const orgTx = transactions.filter(t => t.organization_id === org.organization_id);
    const revenue = orgTx.reduce((sum, t) => sum + t.total_amount, 0);
    return {
      org_name: org.org_name,
      org_code: org.org_code,
      revenue,
      color: ORG_COLORS[org.org_code] || CONSOLIDATED_COLOR,
    };
  });

  // Monthly sales (last 6 months)
  const monthlySales = [];
  for (let i = 5; i >= 0; i--) {
    const date = subMonths(new Date(), i);
    const monthStr = format(date, 'yyyy-MM');
    const monthLabel = format(date, 'MMM yyyy');

    const getOrgMonthRevenue = (orgCode: string) => {
      const org = orgs.find(o => o.org_code === orgCode);
      if (!org) return 0;
      return transactions
        .filter(t => t.organization_id === org.organization_id && t.transaction_at.startsWith(monthStr))
        .reduce((sum, t) => sum + t.total_amount, 0);
    };

    const hair = getOrgMonthRevenue('HAIR');
    const shoe = getOrgMonthRevenue('SHOE');
    const clothing = getOrgMonthRevenue('CLOTHING');

    monthlySales.push({
      month: monthLabel,
      hair_revenue: hair,
      shoe_revenue: shoe,
      clothing_revenue: clothing,
      total: hair + shoe + clothing,
    });
  }

  // Annual sales (last 5 calendar years)
  const currentYear = new Date().getFullYear();
  const annualSales = [];
  for (let y = currentYear - 4; y <= currentYear; y++) {
    const yearStr = String(y);
    const getOrgYearRevenue = (orgCode: string) => {
      const org = orgs.find(o => o.org_code === orgCode);
      if (!org) return 0;
      return transactions
        .filter(t => t.organization_id === org.organization_id && t.transaction_at.startsWith(yearStr))
        .reduce((sum, t) => sum + t.total_amount, 0);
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
  for (const tx of transactions) {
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
    revenue_share: revenueShare,
    top_products: topProducts,
  };
}
