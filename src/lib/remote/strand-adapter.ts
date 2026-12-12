import type {
  Organization, User, Customer, Category, Product, ProductVariant,
  Inventory, Transaction, TransactionItem, PaymentMethod, TransactionStatus,
} from '@/types';
import { ROLE_ORG_MANAGER_ID, ROLE_STAFF_ID } from '@/lib/mock/data';
import type { RemoteOrgConfig } from './config';
import { fetchAllRows, type Row } from './supabase-rest';

export interface RemoteOrgData {
  organizations: Organization[];
  users: User[];
  customers: Customer[];
  categories: Category[];
  products: Product[];
  productVariants: ProductVariant[];
  inventory: Inventory[];
  transactions: Transaction[];
  transactionItems: TransactionItem[];
}

export function emptyRemoteData(): RemoteOrgData {
  return {
    organizations: [], users: [], customers: [], categories: [], products: [],
    productVariants: [], inventory: [], transactions: [], transactionItems: [],
  };
}

// ---------- value helpers ----------
const str = (v: unknown, d = ''): string =>
  typeof v === 'string' ? v : v === null || v === undefined ? d : String(v);

const num = (v: unknown, d = 0): number => {
  const n = typeof v === 'number' ? v : parseFloat(String(v));
  return Number.isFinite(n) ? n : d;
};

const pick = (o: Row, keys: string[]): unknown => {
  for (const k of keys) {
    if (o[k] !== undefined && o[k] !== null && o[k] !== '') return o[k];
  }
  return undefined;
};

const asArray = (v: unknown): Row[] => {
  if (Array.isArray(v)) return v.filter((x): x is Row => typeof x === 'object' && x !== null);
  if (typeof v === 'string') {
    try { return asArray(JSON.parse(v)); } catch { return []; }
  }
  return [];
};

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function firstImage(images: unknown): string {
  const list = Array.isArray(images) ? images : asArray(images);
  const first = list[0] as unknown;
  if (typeof first === 'string') return first;
  if (first && typeof first === 'object') return str(pick(first as Row, ['url', 'src', 'path']));
  return '';
}

function mapPayment(v: unknown): PaymentMethod {
  const s = str(v).toLowerCase().replace(/\s+/g, '');
  if (s.includes('gcash')) return 'gcash';
  if (s.includes('card')) return 'card';
  if (s.includes('bank')) return 'bank_transfer';
  if (s === 'cash' || s === 'cod' || s.includes('cashondelivery')) return 'cash';
  return 'other';
}

// Strand order statuses: pending | processing | shipped | delivered | cancelled
function mapOrderStatus(v: unknown): TransactionStatus {
  const s = str(v).toLowerCase();
  if (s === 'delivered' || s === 'completed') return 'completed';
  if (s === 'cancelled' || s === 'canceled') return 'cancelled';
  if (s === 'refunded') return 'refunded';
  return 'pending';
}

export interface RemoteOrgResult {
  data: RemoteOrgData;
  warnings: string[];
}

// ---------- adapter: "strand" schema ----------
export async function fetchStrandSchema(cfg: RemoteOrgConfig): Promise<RemoteOrgResult> {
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

  const [productRows, inventoryRows, customerRows, orderRows, staffRows] = await Promise.all([
    fetchAllRows(url, key, 'products'),
    safeFetch('inventory'),
    safeFetch('customers'),
    safeFetch('orders'),
    safeFetch('admin_users'),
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

  // Products + variants
  const productStock = new Map<string, number>();
  for (const r of productRows) {
    const productId = p(r.id);
    const createdAt = str(r.created_at, new Date(0).toISOString());
    out.products.push({
      product_id: productId,
      organization_id: orgId,
      category_id: categoryIds.get(str(r.category, 'Uncategorized')) as string,
      sku: str(r.sku),
      name: str(r.name),
      brand: cfg.org_name,
      description: str(r.description),
      price: num(r.price),
      cost: 0,
      image_url: firstImage(r.images),
      status: str(r.status).toLowerCase() === 'inactive' ? 'inactive' : 'active',
      created_at: createdAt,
      updated_at: createdAt,
    });
    productStock.set(productId, num(r.stock));

    asArray(r.variants).forEach((v, i) => {
      const rawId = str(pick(v, ['id', 'variant_id', 'sku']), String(i));
      out.productVariants.push({
        variant_id: `${productId}:v:${rawId}`,
        product_id: productId,
        size: str(pick(v, ['size', 'name', 'label', 'value', 'weight'])),
        color: str(pick(v, ['color', 'colour', 'shade', 'scent'])),
        sku_suffix: str(pick(v, ['sku_suffix', 'sku'])),
      });
    });
  }

  // Inventory (authoritative table; fall back to products.stock)
  const withInventory = new Set<string>();
  for (const r of inventoryRows) {
    const productId = p(r.product_id);
    withInventory.add(productId);
    out.inventory.push({
      inventory_id: `${productId}:inv`,
      organization_id: orgId,
      product_id: productId,
      variant_id: null,
      quantity: num(r.current_stock),
      reorder_level: num(r.reorder_level, 10),
      updated_at: str(r.last_restocked, new Date().toISOString()),
    });
  }
  for (const prod of out.products) {
    if (withInventory.has(prod.product_id)) continue;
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
      full_name: str(r.name),
      email: str(r.email),
      phone: str(r.phone),
      address,
      created_at: str(r.created_at, new Date(0).toISOString()),
    });
  }

  // Orders -> transactions + items (items stored as jsonb on the order)
  for (const r of orderRows) {
    const txId = p(r.id);
    out.transactions.push({
      transaction_id: txId,
      organization_id: orgId,
      customer_id: r.customer_id ? p(r.customer_id) : null,
      handled_by: null,
      reference_no: str(r.gcash_ref) || str(r.id),
      total_amount: num(r.total),
      payment_method: mapPayment(r.payment_method),
      status: mapOrderStatus(r.status),
      transaction_at: str(r.created_at, new Date(0).toISOString()),
    });

    asArray(r.items).forEach((it, i) => {
      const rawProduct = pick(it, ['product_id', 'productId', 'id']);
      const productRef = rawProduct && typeof rawProduct === 'object'
        ? pick(rawProduct as Row, ['id'])
        : rawProduct;
      const productId = p(productRef);
      const rawVariant = pick(it, ['variant_id', 'variantId', 'variant']);
      const variantRef = rawVariant && typeof rawVariant === 'object'
        ? pick(rawVariant as Row, ['id', 'sku', 'name'])
        : rawVariant;
      const quantity = num(pick(it, ['quantity', 'qty']), 1);
      const unitPrice = num(pick(it, ['unit_price', 'unitPrice', 'price']));
      out.transactionItems.push({
        item_id: `${txId}:i:${i}`,
        transaction_id: txId,
        product_id: productId,
        variant_id: variantRef !== undefined ? `${productId}:v:${str(variantRef)}` : null,
        quantity,
        unit_price: unitPrice,
        subtotal: num(pick(it, ['subtotal', 'line_total', 'total']), quantity * unitPrice),
      });
    });
  }

  // Staff (admin_users) -> users
  for (const r of staffRows) {
    const role = str(r.role).toLowerCase();
    const lastLogin = str(r.last_login) || null;
    out.users.push({
      user_id: p(r.id),
      organization_id: orgId,
      role_id: role === 'staff' ? ROLE_STAFF_ID : ROLE_ORG_MANAGER_ID,
      full_name: str(r.name),
      email: str(r.email),
      password_hash: '',
      phone: '',
      status: 'active',
      failed_attempts: 0,
      last_login_at: lastLogin,
      created_at: lastLogin ?? new Date(0).toISOString(),
    });
  }

  return { data: out, warnings };
}
