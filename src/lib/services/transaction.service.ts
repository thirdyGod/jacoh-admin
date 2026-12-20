import { store } from '@/lib/mock/store';
import type { Transaction, TransactionWithDetails, TransactionItem } from '@/types';

export async function getTransactions(): Promise<Transaction[]> {
  return store.getTransactions();
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export async function getTransactionById(id: string): Promise<TransactionWithDetails | undefined> {
  const decodedId = safeDecode(id);
  const t = store.getTransactions().find(
    t => t.transaction_id === id || t.transaction_id === decodedId,
  );
  if (!t) return undefined;

  const items = store.getTransactionItems().filter(i => i.transaction_id === t.transaction_id);
  const orgs = store.getOrganizations();
  const customers = store.getCustomers();
  const users = store.getUsers();

  const org = orgs.find(o => o.organization_id === t.organization_id);
  const customer = t.customer_id ? customers.find(c => c.customer_id === t.customer_id) : null;
  const handler = t.handled_by ? users.find(u => u.user_id === t.handled_by) : null;

  return {
    ...t,
    customer_name: customer?.full_name ?? null,
    handled_by_name: handler?.full_name ?? null,
    org_name: org?.org_name ?? 'Unknown',
    items,
  };
}

export async function getTransactionsWithDetails(): Promise<TransactionWithDetails[]> {
  const transactions = store.getTransactions();
  const items = store.getTransactionItems();
  const orgs = store.getOrganizations();
  const customers = store.getCustomers();
  const users = store.getUsers();

  return transactions.map(t => {
    const org = orgs.find(o => o.organization_id === t.organization_id);
    const customer = t.customer_id ? customers.find(c => c.customer_id === t.customer_id) : null;
    const handler = t.handled_by ? users.find(u => u.user_id === t.handled_by) : null;
    const txItems = items.filter(i => i.transaction_id === t.transaction_id);

    return {
      ...t,
      customer_name: customer?.full_name ?? null,
      handled_by_name: handler?.full_name ?? null,
      org_name: org?.org_name ?? 'Unknown',
      items: txItems,
    };
  });
}

export async function getTransactionItems(transactionId: string): Promise<TransactionItem[]> {
  return store.getTransactionItems().filter(i => i.transaction_id === transactionId);
}
