import { store } from '@/lib/mock/store';
import type {
  CompanyPerformanceScorecard,
  DashboardKPIs,
  ExecutiveDashboardInsights,
  OrgCode,
  PaymentMixItem,
  TopCustomerDetail,
  TopProductDetail,
} from '@/types';
import { getLowStockItems } from './inventory.service';
import { netRevenueOf } from './report.service';
import { subMonths } from 'date-fns';

export async function getDashboardKPIs(): Promise<DashboardKPIs> {
  const transactions = store.getTransactions();
  const orgs = store.getOrganizations();
  const lowStock = await getLowStockItems();

  const now = new Date();
  const thisMonth = now.toISOString().slice(0, 7);
  const lastMonth = subMonths(now, 1).toISOString().slice(0, 7);

  const revenueTx = transactions.filter(t => t.status === 'completed' || t.status === 'refunded');
  const totalRevenue = revenueTx.reduce((sum, t) => sum + netRevenueOf(t), 0);

  const thisMonthTx = revenueTx.filter(t => t.transaction_at.startsWith(thisMonth));
  const lastMonthTx = revenueTx.filter(t => t.transaction_at.startsWith(lastMonth));

  const thisMonthRevenue = thisMonthTx.reduce((sum, t) => sum + netRevenueOf(t), 0);
  const lastMonthRevenue = lastMonthTx.reduce((sum, t) => sum + netRevenueOf(t), 0);

  const revenueChangePct = lastMonthRevenue > 0
    ? ((thisMonthRevenue - lastMonthRevenue) / lastMonthRevenue) * 100
    : 0;

  const transactionChangePct = lastMonthTx.length > 0
    ? ((thisMonthTx.length - lastMonthTx.length) / lastMonthTx.length) * 100
    : 0;

  return {
    total_revenue: totalRevenue,
    total_transactions: transactions.length,
    active_organizations: orgs.filter(o => o.status === 'active').length,
    low_stock_items: lowStock.length,
    revenue_change_pct: Math.round(revenueChangePct * 10) / 10,
    transaction_change_pct: Math.round(transactionChangePct * 10) / 10,
  };
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function computeScorecard(params: {
  organization_id: string | null;
  org_code: OrgCode | 'ALL';
  org_name: string;
  totalConsolidatedRevenue: number;
  transactions: ReturnType<typeof store.getTransactions>;
  items: ReturnType<typeof store.getTransactionItems>;
  products: ReturnType<typeof store.getProducts>;
  inventory: ReturnType<typeof store.getInventory>;
}): CompanyPerformanceScorecard {
  const {
    organization_id,
    org_code,
    org_name,
    totalConsolidatedRevenue,
    transactions,
    items,
    products,
    inventory,
  } = params;

  const productMap = new Map(products.map((p) => [p.product_id, p]));
  const revenueTx = transactions.filter((t) => t.status === 'completed' || t.status === 'refunded');
  const completedTx = transactions.filter((t) => t.status === 'completed');
  const refundedTx = transactions.filter((t) => t.status === 'refunded');
  const cancelledTx = transactions.filter((t) => t.status === 'cancelled');

  const netRevenue = revenueTx.reduce((sum, t) => sum + netRevenueOf(t), 0);

  // Estimate COGS from completed transaction items using product.cost
  const completedTxIds = new Set(completedTx.map((t) => t.transaction_id));
  let totalCogs = 0;
  for (const item of items) {
    if (!completedTxIds.has(item.transaction_id)) continue;
    const prod = productMap.get(item.product_id);
    if (prod) {
      totalCogs += prod.cost * item.quantity;
    }
  }

  const grossProfit = netRevenue - totalCogs;
  const grossMarginPct = netRevenue > 0 ? round1((grossProfit / netRevenue) * 100) : 0;
  const marketSharePct =
    totalConsolidatedRevenue > 0 ? round1((netRevenue / totalConsolidatedRevenue) * 100) : 0;

  const totalOrders = transactions.length;
  const completionRatePct = totalOrders > 0 ? round1((completedTx.length / totalOrders) * 100) : 0;
  const refundRatePct = totalOrders > 0 ? round1((refundedTx.length / totalOrders) * 100) : 0;
  const aov = revenueTx.length > 0 ? netRevenue / revenueTx.length : 0;

  const lowStockCount = inventory.filter((inv) => inv.quantity <= inv.reorder_level).length;
  const stockHealthPct =
    inventory.length > 0
      ? round1(((inventory.length - lowStockCount) / inventory.length) * 100)
      : 100;

  // Repeat customer rate among customers with >=1 completed/refunded order
  const customerOrderCounts = new Map<string, number>();
  for (const tx of revenueTx) {
    if (!tx.customer_id) continue;
    customerOrderCounts.set(tx.customer_id, (customerOrderCounts.get(tx.customer_id) ?? 0) + 1);
  }
  const uniqueCustomers = customerOrderCounts.size;
  const repeatCustomers = [...customerOrderCounts.values()].filter((c) => c >= 2).length;
  const repeatCustomerRatePct =
    uniqueCustomers > 0 ? round1((repeatCustomers / uniqueCustomers) * 100) : 0;

  // Weighted 0-100 Health Score:
  // 30% Margin (target 45%+), 30% Order Completion Rate, 25% Stock Health, 15% Repeat Customer Rate (target 50%+)
  const marginScore = Math.max(0, Math.min(100, (grossMarginPct / 45) * 100));
  const retentionScore = Math.max(0, Math.min(100, repeatCustomerRatePct * 2));
  const rawScore =
    totalOrders === 0
      ? 0
      : marginScore * 0.3 +
        completionRatePct * 0.3 +
        stockHealthPct * 0.25 +
        retentionScore * 0.15;

  const healthScore = Math.round(rawScore);
  const grade: CompanyPerformanceScorecard['grade'] =
    healthScore >= 80 ? 'Excellent' : healthScore >= 60 ? 'Healthy' : 'Needs Attention';

  return {
    organization_id,
    org_code,
    org_name,
    health_score: healthScore,
    grade,
    net_revenue: netRevenue,
    gross_profit: grossProfit,
    gross_margin_pct: grossMarginPct,
    market_share_pct: marketSharePct,
    total_orders: totalOrders,
    completed_orders: completedTx.length,
    refunded_orders: refundedTx.length,
    cancelled_orders: cancelledTx.length,
    completion_rate_pct: completionRatePct,
    refund_rate_pct: refundRatePct,
    aov,
    stock_health_pct: stockHealthPct,
    low_stock_count: lowStockCount,
    repeat_customer_rate_pct: repeatCustomerRatePct,
  };
}

export async function getExecutiveDashboardInsights(): Promise<ExecutiveDashboardInsights> {
  const orgs = store.getOrganizations();
  const transactions = store.getTransactions();
  const items = store.getTransactionItems();
  const products = store.getProducts();
  const categories = store.getCategories();
  const customers = store.getCustomers();
  const inventory = store.getInventory();

  const orgMap = new Map(orgs.map((o) => [o.organization_id, o]));
  const categoryMap = new Map(categories.map((c) => [c.category_id, c.category_name]));
  const productMap = new Map(products.map((p) => [p.product_id, p]));
  const customerMap = new Map(customers.map((c) => [c.customer_id, c]));

  // Total stock left per product
  const stockByProduct = new Map<string, number>();
  for (const inv of inventory) {
    stockByProduct.set(inv.product_id, (stockByProduct.get(inv.product_id) ?? 0) + inv.quantity);
  }

  const allRevenueTx = transactions.filter((t) => t.status === 'completed' || t.status === 'refunded');
  const totalConsolidatedRevenue = allRevenueTx.reduce((sum, t) => sum + netRevenueOf(t), 0);

  const overallScorecard = computeScorecard({
    organization_id: null,
    org_code: 'ALL',
    org_name: 'JACOH Corporation (Consolidated)',
    totalConsolidatedRevenue,
    transactions,
    items,
    products,
    inventory,
  });

  const companyScorecards = orgs.map((org) =>
    computeScorecard({
      organization_id: org.organization_id,
      org_code: org.org_code,
      org_name: org.org_name,
      totalConsolidatedRevenue,
      transactions: transactions.filter((t) => t.organization_id === org.organization_id),
      items,
      products: products.filter((p) => p.organization_id === org.organization_id),
      inventory: inventory.filter((i) => i.organization_id === org.organization_id),
    })
  );

  // Aggregate Top Products per org + ALL
  const completedTxMap = new Map(
    transactions.filter((t) => t.status === 'completed').map((t) => [t.transaction_id, t])
  );
  const productAgg = new Map<string, { units: number; revenue: number; cost: number }>();

  for (const item of items) {
    if (!completedTxMap.has(item.transaction_id)) continue;
    const prod = productMap.get(item.product_id);
    if (!prod) continue;
    const prev = productAgg.get(prod.product_id) ?? { units: 0, revenue: 0, cost: 0 };
    prev.units += item.quantity;
    prev.revenue += item.subtotal;
    prev.cost += prod.cost * item.quantity;
    productAgg.set(prod.product_id, prev);
  }

  const allTopProducts: TopProductDetail[] = [];
  for (const [productId, stats] of productAgg.entries()) {
    const prod = productMap.get(productId);
    if (!prod) continue;
    const org = orgMap.get(prod.organization_id);
    const profit = stats.revenue - stats.cost;
    const marginPct = stats.revenue > 0 ? round1((profit / stats.revenue) * 100) : 0;
    allTopProducts.push({
      product_id: prod.product_id,
      name: prod.name,
      sku: prod.sku,
      category_name: categoryMap.get(prod.category_id) ?? 'General',
      organization_id: prod.organization_id,
      org_name: org?.org_name ?? 'Unknown',
      org_code: org?.org_code ?? 'HAIR',
      units_sold: stats.units,
      revenue: stats.revenue,
      cost: stats.cost,
      profit,
      margin_pct: marginPct,
      stock_left: stockByProduct.get(prod.product_id) ?? 0,
    });
  }
  allTopProducts.sort((a, b) => b.revenue - a.revenue);

  const topProductsByOrg: Record<string, TopProductDetail[]> = {
    ALL: allTopProducts.slice(0, 5),
  };
  for (const org of orgs) {
    topProductsByOrg[org.organization_id] = allTopProducts
      .filter((p) => p.organization_id === org.organization_id)
      .slice(0, 5);
  }

  // Aggregate Top Customers per org + ALL
  const customerAgg = new Map<
    string,
    { orders: number; spent: number; lastOrderAt: string }
  >();
  for (const tx of allRevenueTx) {
    if (!tx.customer_id) continue;
    const prev = customerAgg.get(tx.customer_id) ?? {
      orders: 0,
      spent: 0,
      lastOrderAt: tx.transaction_at,
    };
    prev.orders += 1;
    prev.spent += netRevenueOf(tx);
    if (tx.transaction_at > prev.lastOrderAt) {
      prev.lastOrderAt = tx.transaction_at;
    }
    customerAgg.set(tx.customer_id, prev);
  }

  const allTopCustomers: TopCustomerDetail[] = [];
  for (const [customerId, stats] of customerAgg.entries()) {
    const cust = customerMap.get(customerId);
    if (!cust) continue;
    const org = orgMap.get(cust.organization_id);
    allTopCustomers.push({
      customer_id: cust.customer_id,
      full_name: cust.full_name,
      email: cust.email,
      phone: cust.phone,
      organization_id: cust.organization_id,
      org_name: org?.org_name ?? 'Unknown',
      org_code: org?.org_code ?? 'HAIR',
      order_count: stats.orders,
      total_spent: stats.spent,
      aov: stats.orders > 0 ? stats.spent / stats.orders : 0,
      last_order_at: stats.lastOrderAt,
    });
  }
  allTopCustomers.sort((a, b) => b.total_spent - a.total_spent);

  const topCustomersByOrg: Record<string, TopCustomerDetail[]> = {
    ALL: allTopCustomers.slice(0, 5),
  };
  for (const org of orgs) {
    topCustomersByOrg[org.organization_id] = allTopCustomers
      .filter((c) => c.organization_id === org.organization_id)
      .slice(0, 5);
  }

  // Payment Method Mix
  const paymentAgg = new Map<string, { count: number; amount: number }>();
  for (const tx of allRevenueTx) {
    const method = tx.payment_method || 'other';
    const prev = paymentAgg.get(method) ?? { count: 0, amount: 0 };
    prev.count += 1;
    prev.amount += netRevenueOf(tx);
    paymentAgg.set(method, prev);
  }
  const paymentMix: PaymentMixItem[] = [...paymentAgg.entries()]
    .map(([method, stats]) => ({
      method: method.replace('_', ' ').toUpperCase(),
      count: stats.count,
      amount: stats.amount,
      pct: totalConsolidatedRevenue > 0 ? round1((stats.amount / totalConsolidatedRevenue) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  return {
    overall_scorecard: overallScorecard,
    company_scorecards: companyScorecards,
    top_products_by_org: topProductsByOrg,
    top_customers_by_org: topCustomersByOrg,
    payment_mix: paymentMix,
  };
}
