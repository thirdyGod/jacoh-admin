import { store } from '@/lib/mock/store';
import type { Product, ProductVariant, ProductFormInput, Category } from '@/types';
import { generateId } from '@/lib/utils';
import { logActivity, getSession } from './auth.service';

export async function getProducts(): Promise<Product[]> {
  return store.getProducts();
}

export async function getProductById(id: string): Promise<Product | undefined> {
  return store.getProducts().find(p => p.product_id === id);
}

export async function getProductsByOrg(orgId: string): Promise<Product[]> {
  return store.getProducts().filter(p => p.organization_id === orgId);
}

export async function getCategories(): Promise<Category[]> {
  return store.getCategories();
}

export async function getCategoriesByOrg(orgId: string): Promise<Category[]> {
  return store.getCategories().filter(c => c.organization_id === orgId);
}

export async function getProductVariants(productId: string): Promise<ProductVariant[]> {
  return store.getProductVariants().filter(v => v.product_id === productId);
}

export async function getAllProductVariants(): Promise<ProductVariant[]> {
  return store.getProductVariants();
}

export async function createProduct(input: ProductFormInput): Promise<Product> {
  const products = store.getProducts();
  const now = new Date().toISOString();
  const productId = generateId();

  const newProduct: Product = {
    product_id: productId,
    organization_id: input.organization_id,
    category_id: input.category_id,
    sku: input.sku,
    name: input.name,
    brand: input.brand,
    description: input.description,
    price: input.price,
    cost: input.cost,
    image_url: input.image_url,
    status: 'active',
    created_at: now,
    updated_at: now,
  };

  products.push(newProduct);
  store.setProducts(products);

  // Create variants
  if (input.variants.length > 0) {
    const variants = store.getProductVariants();
    const inventory = store.getInventory();

    for (const v of input.variants) {
      const variantId = generateId();
      variants.push({
        variant_id: variantId,
        product_id: productId,
        size: v.size,
        color: v.color,
        sku_suffix: v.sku_suffix,
      });

      // Create inventory for each variant
      inventory.push({
        inventory_id: generateId(),
        organization_id: input.organization_id,
        product_id: productId,
        variant_id: variantId,
        quantity: 50,
        reorder_level: 10,
        updated_at: now,
      });
    }

    store.setProductVariants(variants);
    store.setInventory(inventory);
  } else {
    // Create inventory for product without variants
    const inventory = store.getInventory();
    inventory.push({
      inventory_id: generateId(),
      organization_id: input.organization_id,
      product_id: productId,
      variant_id: null,
      quantity: 50,
      reorder_level: 10,
      updated_at: now,
    });
    store.setInventory(inventory);
  }

  const session = getSession();
  if (session) {
    await logActivity(session.user_id, input.organization_id, 'create_product', 'product', productId, `Created product ${input.name}`);
  }

  return newProduct;
}

export async function updateProduct(id: string, input: Partial<ProductFormInput>): Promise<Product | undefined> {
  const products = store.getProducts();
  const idx = products.findIndex(p => p.product_id === id);
  if (idx === -1) return undefined;

  const { variants, ...productFields } = input;

  // If this product belongs to a connected Supabase org (format ORG_CODE:rawId), update remotely first
  if (id.includes(':')) {
    const categories = store.getCategories();
    const catId = productFields.category_id ?? products[idx].category_id;
    const categoryName = categories.find(c => c.category_id === catId)?.category_name;

    const res = await fetch(`/api/org-data/products/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: productFields.name,
        sku: productFields.sku,
        description: productFields.description,
        price: productFields.price,
        cost: productFields.cost,
        category_id: catId,
        category_name: categoryName,
        variants,
      }),
    });

    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(body.error || `Failed to update remote product (HTTP ${res.status})`);
    }
  }

  products[idx] = { ...products[idx], ...productFields, updated_at: new Date().toISOString() };
  store.setProducts(products);

  // Update variants if provided
  if (variants) {
    const allVariants = store.getProductVariants();
    const otherVariants = allVariants.filter(v => v.product_id !== id);
    const newVariants = variants.map(v => ({
      variant_id: generateId(),
      product_id: id,
      size: v.size,
      color: v.color,
      sku_suffix: v.sku_suffix,
    }));
    store.setProductVariants([...otherVariants, ...newVariants]);
  }

  const session = getSession();
  if (session) {
    await logActivity(session.user_id, products[idx].organization_id, 'update_product', 'product', id, `Updated product ${products[idx].name}`);
  }

  return products[idx];
}

export async function deactivateProduct(id: string): Promise<void> {
  const products = store.getProducts();
  const idx = products.findIndex(p => p.product_id === id);
  if (idx === -1) return;

  if (id.includes(':')) {
    const res = await fetch(`/api/org-data/products/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'inactive' }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(body.error || `Failed to deactivate remote product (HTTP ${res.status})`);
    }
  }

  products[idx] = { ...products[idx], status: 'inactive', updated_at: new Date().toISOString() };
  store.setProducts(products);

  const session = getSession();
  if (session) {
    await logActivity(session.user_id, products[idx].organization_id, 'deactivate_product', 'product', id, `Deactivated product ${products[idx].name}`);
  }
}

export async function reactivateProduct(id: string): Promise<void> {
  const products = store.getProducts();
  const idx = products.findIndex(p => p.product_id === id);
  if (idx === -1) return;

  if (id.includes(':')) {
    const res = await fetch(`/api/org-data/products/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'active' }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(body.error || `Failed to reactivate remote product (HTTP ${res.status})`);
    }
  }

  products[idx] = { ...products[idx], status: 'active', updated_at: new Date().toISOString() };
  store.setProducts(products);

  const session = getSession();
  if (session) {
    await logActivity(session.user_id, products[idx].organization_id, 'reactivate_product', 'product', id, `Reactivated product ${products[idx].name}`);
  }
}

export async function deleteProduct(id: string): Promise<void> {
  const products = store.getProducts();
  const target = products.find(p => p.product_id === id);

  // If this product belongs to a connected Supabase org (format ORG_CODE:rawId), delete remotely first
  if (id.includes(':')) {
    const res = await fetch(`/api/org-data/products/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(body.error || `Failed to delete remote product (HTTP ${res.status})`);
    }
  }

  // Remove from local store (product + its variants + its inventory)
  store.setProducts(products.filter(p => p.product_id !== id));
  store.setProductVariants(store.getProductVariants().filter(v => v.product_id !== id));
  store.setInventory(store.getInventory().filter(inv => inv.product_id !== id));

  const session = getSession();
  if (session && target) {
    await logActivity(
      session.user_id,
      target.organization_id,
      'delete_product',
      'product',
      id,
      `Permanently deleted product ${target.name} (${target.sku})`
    );
  }
}
