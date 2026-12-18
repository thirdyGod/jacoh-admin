import { NextResponse, type NextRequest } from 'next/server';
import { ADMIN_COOKIE, isValidSessionToken } from '@/lib/remote/auth-cookie';
import { getRemoteOrgs } from '@/lib/remote/config';
import { deleteById, updateById, type Row } from '@/lib/remote/supabase-rest';

const STRAND_CATEGORIES = new Set(['Shampoo', 'Conditioner', 'Oils', 'Styling', 'Tools']);

interface PatchProductBody {
  name?: string;
  sku?: string;
  description?: string;
  price?: number;
  cost?: number;
  category_id?: string;
  category_name?: string;
  status?: 'active' | 'inactive';
  variants?: { size: string; color: string; sku_suffix: string }[];
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!isValidSessionToken(request.cookies.get(ADMIN_COOKIE)?.value)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const decodedId = decodeURIComponent(id);
  const sepIdx = decodedId.indexOf(':');

  if (sepIdx <= 0) {
    return NextResponse.json(
      { error: 'Invalid remote product ID format. Expected ORG_CODE:id.' },
      { status: 400 },
    );
  }

  const orgCode = decodedId.slice(0, sepIdx);
  const rawId = decodedId.slice(sepIdx + 1);
  const cfg = getRemoteOrgs().find((o) => o.org_code === orgCode);

  if (!cfg || !cfg.url || !cfg.key) {
    return NextResponse.json(
      { error: `Division ${orgCode} is not connected to Supabase.` },
      { status: 404 },
    );
  }

  let body: PatchProductBody;
  try {
    body = (await request.json()) as PatchProductBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const patch: Row = {};
  if (typeof body.name === 'string' && body.name.trim()) patch.name = body.name.trim();
  if (typeof body.description === 'string') patch.description = body.description;
  if (typeof body.price === 'number' && Number.isFinite(body.price)) patch.price = body.price;

  if (cfg.schema === 'apparel') {
    if (typeof body.cost === 'number' && Number.isFinite(body.cost)) patch.cost_price = body.cost;
    if (typeof body.sku === 'string' && body.sku.trim()) patch.sku = body.sku.trim();
    if (typeof body.category_name === 'string' && body.category_name.trim()) {
      patch.category = body.category_name.trim();
    }
    if (body.status === 'active' || body.status === 'inactive') {
      patch.active = body.status === 'active' ? 1 : 0;
    }
    patch.updated_at = new Date().toISOString();
  } else if (cfg.schema === 'step') {
    if (body.status === 'active' || body.status === 'inactive') {
      patch.status = body.status;
    }
    if (typeof body.cost === 'number' && Number.isFinite(body.cost)) patch.cost_price = body.cost;
    if (typeof body.category_id === 'string' && body.category_id.includes(':')) {
      patch.category_id = body.category_id.slice(body.category_id.indexOf(':') + 1);
    }
    patch.updated_at = new Date().toISOString();
  } else {
    if (body.status === 'active' || body.status === 'inactive') {
      patch.status = body.status;
    }
    if (typeof body.sku === 'string' && body.sku.trim()) patch.sku = body.sku.trim();
    if (typeof body.category_name === 'string' && STRAND_CATEGORIES.has(body.category_name)) {
      patch.category = body.category_name;
    }

    if (Array.isArray(body.variants) && body.variants.length > 0) {
      const baseSku = typeof patch.sku === 'string' ? patch.sku : '';
      const unitPrice = typeof patch.price === 'number' ? patch.price : 0;
      patch.has_variants = body.variants.length > 1;
      patch.variants = body.variants.map((v, i) => {
        const label = [v.size, v.color]
          .map((s) => s.trim())
          .filter((s) => s && s !== 'Default')
          .join(' / ') || 'Standard';
        const suffix = v.sku_suffix.trim();
        const variantSku = suffix
          ? baseSku && !suffix.toUpperCase().startsWith(baseSku.toUpperCase())
            ? `${baseSku}${suffix}`
            : suffix
          : baseSku;
        return {
          id: `v${i + 1}`,
          sku: variantSku,
          label,
          price: unitPrice,
          stock: 0,
        };
      });
    }
  }

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: 'No valid fields provided to update.' }, { status: 400 });
  }

  try {
    const updatedRows = await updateById(cfg.url, cfg.key, 'products', 'id', rawId, patch);
    if (updatedRows.length === 0) {
      return NextResponse.json(
        { error: `Product ${rawId} not found in ${cfg.org_name}.` },
        { status: 404 },
      );
    }

    return NextResponse.json({
      updated: true,
      id: decodedId,
      org_code: orgCode,
      row: updatedRows[0],
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update remote product' },
      { status: 502 },
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!isValidSessionToken(request.cookies.get(ADMIN_COOKIE)?.value)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const decodedId = decodeURIComponent(id);
  const sepIdx = decodedId.indexOf(':');

  if (sepIdx <= 0) {
    return NextResponse.json(
      { error: 'Invalid remote product ID format. Expected ORG_CODE:id.' },
      { status: 400 },
    );
  }

  const orgCode = decodedId.slice(0, sepIdx);
  const rawId = decodedId.slice(sepIdx + 1);
  const cfg = getRemoteOrgs().find((o) => o.org_code === orgCode);

  if (!cfg || !cfg.url || !cfg.key) {
    return NextResponse.json(
      { error: `Division ${orgCode} is not connected to Supabase.` },
      { status: 404 },
    );
  }

  try {
    const deletedRows = await deleteById(cfg.url, cfg.key, 'products', 'id', rawId);
    if (deletedRows.length === 0) {
      return NextResponse.json(
        { error: `Product ${rawId} not found in ${cfg.org_name}.` },
        { status: 404 },
      );
    }

    return NextResponse.json({
      deleted: true,
      id: decodedId,
      org_code: orgCode,
      count: deletedRows.length,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to delete remote product' },
      { status: 502 },
    );
  }
}
