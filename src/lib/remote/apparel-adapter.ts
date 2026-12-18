import type { PaymentMethod, TransactionStatus } from '@/types';
import { ROLE_ORG_MANAGER_ID, ROLE_STAFF_ID } from '@/lib/mock/data';
import type { RemoteOrgConfig } from './config';
import { emptyRemoteData, type RemoteOrgResult } from './strand-adapter';
import { fetchAllRows, type Row } from './supabase-rest';

const str = (v: unknown, d = ''): string =>
  typeof v === 'string' ? v : v === null || v === undefined ? d : String(v);

const num = (v: unknown, d = 0): number => {
  const n = typeof v === 'number' ? v : parseFloat(String(v));
  return Number.isFinite(n) ? n : d;
};

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function mapPayment(v: unknown): PaymentMethod {
  const s = str(v).toLowerCase().replace(/\s+/g, '');
  if (s.includes('gcash')) return 'gcash';
  if (s.includes('paymongo') || s.includes('card')) return 'card';
  if (s.includes('bank')) return 'bank_transfer';
  if (s === 'cash' || s === 'cash_on_delivery' || s === 'cod') return 'cash';
  return 'other';
}

function mapOrderStatus(v: unknown): TransactionStatus {
  const s = str(v).toLowerCase();
  if (s === 'completed') return 'completed';
  if (s === 'cancelled' || s === 'canceled') return 'cancelled';
  if (s === 'refunded') return 'refunded';
  return 'pending';
}

// ---------- adapter: "apparel" schema (JACOH Apparel) ----------
export async function fetchApparelSchema(cfg: RemoteOrgConfig): Promise<RemoteOrgResult> {
  const url = cfg.url as string;
  const key = cfg.key as string;
  const orgId = cfg.organization_id;
  const p = (id: unknown) => `${cfg.org_code}:${str(id)}`;
  const warnings: string[] = [];

  const safeFetch = async (table: string, select = '*'): Promise<Row[]> => {
    try {
      return await fetchAllRows(url, key, table, select);
    } catch (err) {
      warnings.push(err instanceof Error ? err.message : `${table}: fetch failed`);
      return [];
    }
  };

  const [
    productRows,
    variantRows,
    customerRows,
    orderRows,
    orderItemRows,
    walkInRows,
    walkInItemRows,
    userRows,
  ] = await Promise.all([
    fetchAllRows(url, key, 'products'),
    safeFetch('product_variants'),
    safeFetch('customers'),
    safeFetch('orders'),
    safeFetch('order_items'),
    safeFetch('walk_in_sales'),
    safeFetch('walk_in_sale_items'),
    // Never select password_hash from public.users
    safeFetch('users', 'id,email,full_name,account_type,active,phone,created_at'),
  ]);

  const out = emptyRemoteData();

  // Categories (derived from products.category)
  const categoryIds = new Map<string, string>();
  for (const r of productRows) {
    const name = str(r.category, 'Uncategorized');
    if (!categoryIds.has(name)) {
      const id = `${orgId}:cat:${slug(name) || 'uncategorized'}`;
      categoryIds.set(name, id);
      out.categories.push({ category_id: id, organization_id: orgId, category_name: name });
    }
  }

  // Products
  const productStock = new Map<string, number>();
  for (const r of productRows) {
    const productId = p(r.id);
    const createdAt = str(r.created_at, new Date(0).toISOString());
    const updatedAt = str(r.updated_at, createdAt);
    const isActive = num(r.active, 1) !== 0;

    out.products.push({
      product_id: productId,
      organization_id: orgId,
      category_id: categoryIds.get(str(r.category, 'Uncategorized')) as string,
      sku: str(r.sku) || str(r.id),
      name: str(r.name),
      brand: cfg.org_name,
      description: str(r.description),
      price: num(r.price),
      cost: num(r.cost_price),
      image_url: str(r.image),
      status: isActive ? 'active' : 'inactive',
      created_at: createdAt,
      updated_at: updatedAt,
    });
    productStock.set(productId, num(r.stock));
  }

  // Product variants + variant-level inventory
  const productsWithVariants = new Set<string>();
  for (const v of variantRows) {
    const productId = p(v.product_id);
    const variantId = p(v.id);
    productsWithVariants.add(productId);

    out.productVariants.push({
      variant_id: variantId,
      product_id: productId,
      size: str(v.size),
      color: str(v.color),
      sku_suffix: str(v.sku),
    });

    out.inventory.push({
      inventory_id: `${variantId}:inv`,
      organization_id: orgId,
      product_id: productId,
      variant_id: variantId,
      quantity: num(v.stock),
      reorder_level: 10,
      updated_at: str(v.updated_at || v.created_at, new Date().toISOString()),
    });
  }

  // Fallback inventory from products.stock for products without variant rows
  for (const prod of out.products) {
    if (productsWithVariants.has(prod.product_id)) continue;
    out.inventory.push({
      inventory_id: `${prod.product_id}:inv`,
      organization_id: orgId,
      product_id: prod.product_id,
      variant_id: null,
      quantity: productStock.get(prod.product_id) ?? 0,
      reorder_level: 10,
      updated_at: prod.updated_at,
    });
  }

  // Customers
  for (const r of customerRows) {
    const address = [str(r.address), str(r.city), str(r.postal_code)].filter(Boolean).join(', ');
    out.customers.push({
      customer_id: p(r.id),
      organization_id: orgId,
      full_name: str(r.full_name) || str(r.email, 'Walk-in Customer'),
      email: str(r.email),
      phone: str(r.phone),
      address,
      created_at: str(r.created_at, new Date(0).toISOString()),
    });
  }

  // Online orders -> transactions
  for (const r of orderRows) {
    const txId = `${cfg.org_code}:ord:${str(r.id)}`;
    out.transactions.push({
      transaction_id: txId,
      organization_id: orgId,
      customer_id: r.customer_id !== null && r.customer_id !== undefined ? p(r.customer_id) : null,
      handled_by: null,
      reference_no: str(r.client_reference) || str(r.id),
      total_amount: num(r.total),
      payment_method: mapPayment(r.payment_method),
      status: mapOrderStatus(r.status),
      transaction_at: str(r.created_at, new Date(0).toISOString()),
    });
  }

  // Online order_items -> transactionItems
  for (const it of orderItemRows) {
    const qty = num(it.quantity, 1);
    const unitPrice = num(it.unit_price);
    out.transactionItems.push({
      item_id: `${cfg.org_code}:oi:${str(it.id)}`,
      transaction_id: `${cfg.org_code}:ord:${str(it.order_id)}`,
      product_id: p(it.product_id),
      variant_id: it.variant_id ? p(it.variant_id) : null,
      quantity: qty,
      unit_price: unitPrice,
      subtotal: qty * unitPrice,
    });
  }

  // Walk-in POS sales -> transactions (always completed)
  for (const r of walkInRows) {
    const txId = `${cfg.org_code}:pos:${str(r.id)}`;
    out.transactions.push({
      transaction_id: txId,
      organization_id: orgId,
      customer_id: r.customer_id !== null && r.customer_id !== undefined ? p(r.customer_id) : null,
      handled_by: r.recorded_by !== null && r.recorded_by !== undefined ? p(r.recorded_by) : null,
      reference_no: str(r.id),
      total_amount: num(r.total),
      payment_method: mapPayment(r.payment_method),
      status: 'completed',
      transaction_at: str(r.created_at, new Date(0).toISOString()),
    });
  }

  // Walk-in sale items -> transactionItems
  for (const it of walkInItemRows) {
    const qty = num(it.quantity, 1);
    const unitPrice = num(it.unit_price);
    out.transactionItems.push({
      item_id: `${cfg.org_code}:wi:${str(it.id)}`,
      transaction_id: `${cfg.org_code}:pos:${str(it.sale_id)}`,
      product_id: p(it.product_id),
      variant_id: it.variant_id ? p(it.variant_id) : null,
      quantity: qty,
      unit_price: unitPrice,
      subtotal: num(it.line_total, qty * unitPrice),
    });
  }

  // Staff users (owner / seller only — exclude regular customer accounts)
  for (const r of userRows) {
    const acct = str(r.account_type).toLowerCase();
    if (acct !== 'owner' && acct !== 'seller') continue;
    const isActive = num(r.active, 1) !== 0;

    out.users.push({
      user_id: p(r.id),
      organization_id: orgId,
      role_id: acct === 'owner' ? ROLE_ORG_MANAGER_ID : ROLE_STAFF_ID,
      full_name: str(r.full_name) || str(r.email),
      email: str(r.email),
      password_hash: '',
      phone: str(r.phone),
      status: isActive ? 'active' : 'inactive',
      failed_attempts: 0,
      last_login_at: null,
      created_at: str(r.created_at, new Date(0).toISOString()),
    });
  }

  return { data: out, warnings };
}
