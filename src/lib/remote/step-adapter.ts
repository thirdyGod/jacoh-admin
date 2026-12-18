import type {
  PaymentMethod,
  TransactionStatus,
  UserStatus,
} from '@/types';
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

function mapPayment(v: unknown): PaymentMethod {
  const s = str(v).toLowerCase().replace(/\s+/g, '');
  if (s.includes('gcash')) return 'gcash';
  if (s.includes('card')) return 'card';
  if (s.includes('bank') || s.includes('qrph')) return 'bank_transfer';
  if (s === 'cash' || s.includes('cashondelivery') || s === 'cod') return 'cash';
  return 'other';
}

function mapTxStatus(v: unknown): TransactionStatus {
  const s = str(v).toLowerCase();
  if (s === 'completed' || s === 'delivered') return 'completed';
  if (s === 'cancelled' || s === 'canceled') return 'cancelled';
  if (s === 'refunded') return 'refunded';
  return 'pending';
}

function mapUserStatus(v: unknown): UserStatus {
  const s = str(v).toLowerCase();
  if (s === 'inactive') return 'inactive';
  if (s === 'locked') return 'locked';
  return 'active';
}

// ---------- adapter: "step" normalized schema (JACOH Step) ----------
export async function fetchStepSchema(cfg: RemoteOrgConfig): Promise<RemoteOrgResult> {
  const url = cfg.url as string;
  const key = cfg.key as string;
  const orgId = cfg.organization_id;
  const p = (id: unknown) => `${cfg.org_code}:${str(id)}`;
  const warnings: string[] = [];

  const safeFetch = async (table: string): Promise<Row[]> => {
    try {
      return await fetchAllRows(url, key, table);
    } catch (err) {
      warnings.push(err instanceof Error ? err.message : `${table}: fetch failed`);
      return [];
    }
  };

  const [
    categoryRows,
    brandRows,
    productRows,
    imageRows,
    variantRows,
    stockViewRows,
    customerRows,
    txRows,
    txItemRows,
    refundRows,
    staffRows,
  ] = await Promise.all([
    safeFetch('categories'),
    safeFetch('brands'),
    fetchAllRows(url, key, 'products'),
    safeFetch('product_images'),
    safeFetch('product_variants'),
    safeFetch('v_variant_stock_status'),
    safeFetch('customers'),
    safeFetch('transactions'),
    safeFetch('transaction_items'),
    safeFetch('refunds'),
    safeFetch('staff_members'),
  ]);

  const out = emptyRemoteData();

  // Brands lookup
  const brandNames = new Map<string, string>();
  for (const r of brandRows) {
    brandNames.set(str(r.id), str(r.name));
  }

  // Categories
  for (const r of categoryRows) {
    out.categories.push({
      category_id: p(r.id),
      organization_id: orgId,
      category_name: str(r.name, 'Uncategorized'),
    });
  }

  // Product images (sorted by sort_order, take first per product)
  const sortedImages = [...imageRows].sort((a, b) => num(a.sort_order) - num(b.sort_order));
  const firstImageByProduct = new Map<string, string>();
  for (const img of sortedImages) {
    const prodRawId = str(img.product_id);
    if (prodRawId && !firstImageByProduct.has(prodRawId)) {
      firstImageByProduct.set(prodRawId, str(img.url));
    }
  }

  // Variants + lookup maps (for SKU fallback on product and variant_id -> product_id on transaction_items)
  const variantToProduct = new Map<string, string>();
  const firstSkuByProduct = new Map<string, string>();
  for (const v of variantRows) {
    const rawVariantId = str(v.id);
    const rawProductId = str(v.product_id);
    const productId = p(rawProductId);
    const variantId = p(rawVariantId);
    const sku = str(v.sku);

    variantToProduct.set(rawVariantId, productId);
    if (rawProductId && sku && !firstSkuByProduct.has(rawProductId)) {
      firstSkuByProduct.set(rawProductId, sku);
    }

    out.productVariants.push({
      variant_id: variantId,
      product_id: productId,
      size: str(v.size),
      color: str(v.color),
      sku_suffix: sku,
    });
  }

  // Products
  for (const r of productRows) {
    const rawId = str(r.id);
    const productId = p(rawId);
    const createdAt = str(r.created_at, new Date(0).toISOString());
    const updatedAt = str(r.updated_at, createdAt);
    out.products.push({
      product_id: productId,
      organization_id: orgId,
      category_id: r.category_id ? p(r.category_id) : `${orgId}:cat:uncategorized`,
      sku: firstSkuByProduct.get(rawId) ?? rawId.slice(0, 8).toUpperCase(),
      name: str(r.name),
      brand: brandNames.get(str(r.brand_id)) || cfg.org_name,
      description: str(r.description),
      price: num(r.price),
      cost: num(r.cost_price),
      image_url: firstImageByProduct.get(rawId) ?? '',
      status: str(r.status).toLowerCase() === 'inactive' ? 'inactive' : 'active',
      created_at: createdAt,
      updated_at: updatedAt,
    });
  }

  // Inventory from v_variant_stock_status
  const now = new Date().toISOString();
  for (const s of stockViewRows) {
    const rawVariantId = str(s.variant_id);
    const rawProductId = str(s.product_id);
    out.inventory.push({
      inventory_id: `${p(rawVariantId)}:inv`,
      organization_id: orgId,
      product_id: p(rawProductId),
      variant_id: rawVariantId ? p(rawVariantId) : null,
      quantity: num(s.on_hand),
      reorder_level: num(s.threshold, 10),
      updated_at: now,
    });
  }

  // Customers
  for (const r of customerRows) {
    const fullName = [str(r.first_name), str(r.last_name)].filter(Boolean).join(' ').trim() || str(r.email, 'Walk-in Customer');
    const address = [str(r.address), str(r.city), str(r.province)].filter(Boolean).join(', ');
    out.customers.push({
      customer_id: p(r.id),
      organization_id: orgId,
      full_name: fullName,
      email: str(r.email),
      phone: str(r.phone),
      address,
      created_at: str(r.created_at, new Date(0).toISOString()),
    });
  }

  // Approved refunds grouped by transaction_id
  const approvedRefundsByTx = new Map<string, number>();
  for (const rf of refundRows) {
    if (str(rf.status).toLowerCase() !== 'approved') continue;
    const rawTxId = str(rf.transaction_id);
    if (!rawTxId) continue;
    approvedRefundsByTx.set(rawTxId, (approvedRefundsByTx.get(rawTxId) ?? 0) + num(rf.amount));
  }

  // Transactions (include all transactions to match JACOH STEP portal totals)
  const validTxIds = new Set<string>();
  for (const r of txRows) {
    const rawId = str(r.id);
    const txId = p(rawId);
    validTxIds.add(rawId);
    const refundedAmount = approvedRefundsByTx.get(rawId) ?? 0;

    out.transactions.push({
      transaction_id: txId,
      organization_id: orgId,
      customer_id: r.customer_id ? p(r.customer_id) : null,
      handled_by: r.staff_id ? p(r.staff_id) : null,
      reference_no: str(r.record_number) || rawId,
      total_amount: num(r.total),
      payment_method: mapPayment(r.payment_method),
      status: mapTxStatus(r.status),
      refunded_amount: refundedAmount > 0 ? refundedAmount : undefined,
      transaction_at: str(r.date || r.created_at, new Date(0).toISOString()),
    });
  }

  // Transaction items
  for (const it of txItemRows) {
    const rawTxId = str(it.transaction_id);
    if (!validTxIds.has(rawTxId)) continue;
    const rawVariantId = str(it.variant_id);
    const qty = num(it.qty, 1);
    const unitPrice = num(it.unit_price);
    out.transactionItems.push({
      item_id: p(it.id),
      transaction_id: p(rawTxId),
      product_id: variantToProduct.get(rawVariantId) ?? `${cfg.org_code}:unknown`,
      variant_id: rawVariantId ? p(rawVariantId) : null,
      quantity: qty,
      unit_price: unitPrice,
      subtotal: qty * unitPrice,
    });
  }

  // Staff members -> users
  for (const r of staffRows) {
    const role = str(r.role).toLowerCase();
    out.users.push({
      user_id: p(r.id),
      organization_id: orgId,
      role_id: role.includes('owner') || role.includes('manager') || role.includes('admin')
        ? ROLE_ORG_MANAGER_ID
        : ROLE_STAFF_ID,
      full_name: str(r.name),
      email: str(r.email),
      password_hash: '',
      phone: str(r.phone),
      status: mapUserStatus(r.status),
      failed_attempts: 0,
      last_login_at: null,
      created_at: str(r.created_at, new Date(0).toISOString()),
    });
  }

  return { data: out, warnings };
}
