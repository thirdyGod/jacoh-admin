import { store } from '@/lib/mock/store';
import type { DashboardKPIs } from '@/types';
import { getLowStockItems } from './inventory.service';
import { subMonths } from 'date-fns';

export async function getDashboardKPIs(): Promise<DashboardKPIs> {
  const transactions = store.getTransactions();
  const orgs = store.getOrganizations();
  const lowStock = await getLowStockItems();

  const now = new Date();
  const thisMonth = now.toISOString().slice(0, 7);
  const lastMonth = subMonths(now, 1).toISOString().slice(0, 7);

  const completedTx = transactions.filter(t => t.status === 'completed');
  const totalRevenue = completedTx.reduce((sum, t) => sum + t.total_amount, 0);

  const thisMonthTx = completedTx.filter(t => t.transaction_at.startsWith(thisMonth));
  const lastMonthTx = completedTx.filter(t => t.transaction_at.startsWith(lastMonth));

  const thisMonthRevenue = thisMonthTx.reduce((sum, t) => sum + t.total_amount, 0);
  const lastMonthRevenue = lastMonthTx.reduce((sum, t) => sum + t.total_amount, 0);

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
