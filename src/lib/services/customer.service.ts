import { store } from '@/lib/mock/store';
import type { Customer, TransactionWithDetails } from '@/types';

export async function getCustomers(): Promise<Customer[]> {
  return store.getCustomers();
}

export async function getCustomerById(id: string): Promise<Customer | undefined> {
  return store.getCustomers().find(c => c.customer_id === id);
}

export async function getCustomersByOrg(orgId: string): Promise<Customer[]> {
  return store.getCustomers().filter(c => c.organization_id === orgId);
}

export async function getCustomerTransactions(customerId: string): Promise<TransactionWithDetails[]> {
  const transactions = store.getTransactions().filter(t => t.customer_id === customerId);
  const items = store.getTransactionItems();
  const orgs = store.getOrganizations();
  const users = store.getUsers();
  const customers = store.getCustomers();

  return transactions.map(t => {
    const org = orgs.find(o => o.organization_id === t.organization_id);
    const customer = customers.find(c => c.customer_id === t.customer_id);
    const handler = users.find(u => u.user_id === t.handled_by);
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
