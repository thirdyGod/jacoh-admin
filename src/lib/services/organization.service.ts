import { store } from '@/lib/mock/store';
import type { Organization, OrganizationFormInput } from '@/types';
import { generateId } from '@/lib/utils';
import { logActivity, getSession } from './auth.service';

export async function getOrganizations(): Promise<Organization[]> {
  return store.getOrganizations();
}

export async function getOrganizationById(id: string): Promise<Organization | undefined> {
  return store.getOrganizations().find(o => o.organization_id === id);
}

export async function createOrganization(input: OrganizationFormInput): Promise<Organization> {
  const orgs = store.getOrganizations();
  const now = new Date().toISOString();
  const newOrg: Organization = {
    organization_id: generateId(),
    ...input,
    status: 'active',
    created_at: now,
    updated_at: now,
  };
  orgs.push(newOrg);
  store.setOrganizations(orgs);

  const session = getSession();
  if (session) {
    await logActivity(session.user_id, newOrg.organization_id, 'create_organization', 'organization', newOrg.organization_id, `Created organization ${newOrg.org_name}`);
  }

  return newOrg;
}

export async function updateOrganization(id: string, input: Partial<OrganizationFormInput>): Promise<Organization | undefined> {
  const orgs = store.getOrganizations();
  const idx = orgs.findIndex(o => o.organization_id === id);
  if (idx === -1) return undefined;

  orgs[idx] = { ...orgs[idx], ...input, updated_at: new Date().toISOString() };
  store.setOrganizations(orgs);

  const session = getSession();
  if (session) {
    await logActivity(session.user_id, id, 'update_organization', 'organization', id, `Updated organization ${orgs[idx].org_name}`);
  }

  return orgs[idx];
}

export async function deactivateOrganization(id: string): Promise<void> {
  const orgs = store.getOrganizations();
  const idx = orgs.findIndex(o => o.organization_id === id);
  if (idx === -1) return;

  orgs[idx] = { ...orgs[idx], status: 'inactive', updated_at: new Date().toISOString() };
  store.setOrganizations(orgs);

  // Also deactivate all users and products in this org
  const users = store.getUsers();
  const updatedUsers = users.map(u =>
    u.organization_id === id ? { ...u, status: 'inactive' as const } : u
  );
  store.setUsers(updatedUsers);

  const products = store.getProducts();
  const updatedProducts = products.map(p =>
    p.organization_id === id ? { ...p, status: 'inactive' as const, updated_at: new Date().toISOString() } : p
  );
  store.setProducts(updatedProducts);

  const session = getSession();
  if (session) {
    await logActivity(session.user_id, id, 'deactivate_organization', 'organization', id, `Deactivated organization ${orgs[idx].org_name}`);
  }
}

export async function reactivateOrganization(id: string): Promise<void> {
  const orgs = store.getOrganizations();
  const idx = orgs.findIndex(o => o.organization_id === id);
  if (idx === -1) return;

  orgs[idx] = { ...orgs[idx], status: 'active', updated_at: new Date().toISOString() };
  store.setOrganizations(orgs);

  const session = getSession();
  if (session) {
    await logActivity(session.user_id, id, 'reactivate_organization', 'organization', id, `Reactivated organization ${orgs[idx].org_name}`);
  }
}

export async function getOrgProductCount(orgId: string): Promise<number> {
  return store.getProducts().filter(p => p.organization_id === orgId && p.status === 'active').length;
}

export async function getOrgStaffCount(orgId: string): Promise<number> {
  return store.getUsers().filter(u => u.organization_id === orgId && u.status === 'active').length;
}

export async function getOrgRevenue(orgId: string): Promise<number> {
  return store.getTransactions()
    .filter(t => t.organization_id === orgId && t.status === 'completed')
    .reduce((sum, t) => sum + t.total_amount, 0);
}
