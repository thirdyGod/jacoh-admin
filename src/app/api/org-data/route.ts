import { NextResponse, type NextRequest } from 'next/server';
import { mkdir, readFile, writeFile } from 'fs/promises';
import path from 'path';
import { ADMIN_COOKIE, isValidSessionToken } from '@/lib/remote/auth-cookie';
import { getRemoteOrgs } from '@/lib/remote/config';
import { emptyRemoteData, fetchStrandSchema } from '@/lib/remote/strand-adapter';
import { fetchStepSchema } from '@/lib/remote/step-adapter';
import { fetchApparelSchema } from '@/lib/remote/apparel-adapter';

export const maxDuration = 60;

const SNAPSHOT_DIR = path.join(process.cwd(), 'data');
const SNAPSHOT_PATH = path.join(SNAPSHOT_DIR, 'latest-snapshot.json');

export async function GET(request: NextRequest) {
  if (!isValidSessionToken(request.cookies.get(ADMIN_COOKIE)?.value)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const data = emptyRemoteData();
  const errors: { org_code: string; message: string }[] = [];
  const connected: string[] = [];
  const now = new Date().toISOString();
  const remoteOrgs = getRemoteOrgs();
  let configuredCount = 0;

  await Promise.all(
    remoteOrgs.map(async cfg => {
      const isConfigured = Boolean(cfg.url && cfg.key);
      if (isConfigured) configuredCount++;
      let ok = false;

      if (isConfigured) {
        try {
          const { data: orgData, warnings } =
            cfg.schema === 'step'
              ? await fetchStepSchema(cfg)
              : cfg.schema === 'apparel'
                ? await fetchApparelSchema(cfg)
                : await fetchStrandSchema(cfg);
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

  const payload = { ...data, connected, errors, fetched_at: now, from_snapshot: false };

  // Save a fresh local snapshot whenever live divisions connect (silently skipped on read-only hosts like Vercel)
  if (connected.length > 0) {
    try {
      await mkdir(SNAPSHOT_DIR, { recursive: true });
      await writeFile(SNAPSHOT_PATH, JSON.stringify(payload, null, 2), 'utf-8');
    } catch {
      // Ignore filesystem write errors in read-only serverless environments
    }
    return NextResponse.json(payload);
  }

  // Offline fallback: if configured divisions couldn't be reached, serve the last saved local snapshot
  if (configuredCount > 0) {
    try {
      const raw = await readFile(SNAPSHOT_PATH, 'utf-8');
      const cached = JSON.parse(raw) as Record<string, unknown>;
      return NextResponse.json({
        ...cached,
        from_snapshot: true,
        errors: [],
      });
    } catch {
      // No snapshot available yet; fall through to live error payload
    }
  }

  return NextResponse.json(payload);
}
