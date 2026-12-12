import { NextResponse, type NextRequest } from 'next/server';
import { ADMIN_COOKIE, isValidSessionToken } from '@/lib/remote/auth-cookie';
import { getRemoteOrgs } from '@/lib/remote/config';
import { emptyRemoteData, fetchStrandSchema } from '@/lib/remote/strand-adapter';

export async function GET(request: NextRequest) {
  if (!isValidSessionToken(request.cookies.get(ADMIN_COOKIE)?.value)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const data = emptyRemoteData();
  const errors: { org_code: string; message: string }[] = [];
  const connected: string[] = [];
  const now = new Date().toISOString();

  await Promise.all(
    getRemoteOrgs().map(async cfg => {
      const isConfigured = Boolean(cfg.url && cfg.key);
      let ok = false;

      if (isConfigured) {
        try {
          const { data: orgData, warnings } = await fetchStrandSchema(cfg);
          data.users.push(...orgData.users);
          data.customers.push(...orgData.customers);
          data.categories.push(...orgData.categories);
          data.products.push(...orgData.products);
          data.productVariants.push(...orgData.productVariants);
          data.inventory.push(...orgData.inventory);
          data.transactions.push(...orgData.transactions);
          data.transactionItems.push(...orgData.transactionItems);
          connected.push(cfg.org_code);
          ok = true;
          if (warnings.length > 0) {
            errors.push({
              org_code: cfg.org_code,
              message: `Partial access (${warnings.length} table(s) blocked — needs service_role/secret key or SELECT grant).`,
            });
          }
        } catch (err) {
          errors.push({
            org_code: cfg.org_code,
            message: err instanceof Error ? err.message : 'Unknown error',
          });
        }
      }

      data.organizations.push({
        organization_id: cfg.organization_id,
        org_code: cfg.org_code,
        org_name: cfg.org_name,
        description: cfg.description,
        contact_email: cfg.contact_email,
        contact_phone: cfg.contact_phone,
        address: cfg.address,
        website_url: cfg.website_url,
        status: ok ? 'active' : 'inactive',
        created_at: now,
        updated_at: now,
      });
    }),
  );

  const order = ['HAIR', 'SHOE', 'CLOTHING'];
  data.organizations.sort((a, b) => order.indexOf(a.org_code) - order.indexOf(b.org_code));

  return NextResponse.json({ ...data, connected, errors, fetched_at: now });
}
