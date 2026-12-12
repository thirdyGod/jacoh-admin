import { store } from '@/lib/mock/store';
import type { InventoryWithProduct } from '@/types';

export async function getInventoryWithProducts(): Promise<InventoryWithProduct[]> {
  const inventory = store.getInventory();
  const products = store.getProducts();
  const variants = store.getProductVariants();
  const orgs = store.getOrganizations();

  return inventory.map(inv => {
    const product = products.find(p => p.product_id === inv.product_id);
    const variant = inv.variant_id ? variants.find(v => v.variant_id === inv.variant_id) : null;
    const org = orgs.find(o => o.organization_id === inv.organization_id);

    let variantLabel: string | null = null;
    if (variant) {
      const parts: string[] = [];
      if (variant.size) parts.push(variant.size);
      if (variant.color) parts.push(variant.color);
      variantLabel = parts.join(' / ') || null;
    }

    return {
      ...inv,
      product_name: product?.name ?? 'Unknown Product',
      variant_label: variantLabel,
      org_name: org?.org_name ?? 'Unknown',
    };
  });
}

export async function getLowStockItems(): Promise<InventoryWithProduct[]> {
  const all = await getInventoryWithProducts();
  return all.filter(i => i.quantity <= i.reorder_level);
}

export async function getOutOfStockItems(): Promise<InventoryWithProduct[]> {
  const all = await getInventoryWithProducts();
  return all.filter(i => i.quantity === 0);
}
