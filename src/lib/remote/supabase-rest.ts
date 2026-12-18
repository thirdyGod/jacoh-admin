// Minimal read-only Supabase (PostgREST) client used on the server.

export type Row = Record<string, unknown>;

const PAGE_SIZE = 1000;

export async function fetchAllRows(
  url: string,
  key: string,
  table: string,
  select = '*',
): Promise<Row[]> {
  const base = url.replace(/\/+$/, '');
  const rows: Row[] = [];
  let from = 0;

  for (;;) {
    const to = from + PAGE_SIZE - 1;
    const headers: Record<string, string> = {
      apikey: key,
      Range: `${from}-${to}`,
      'Range-Unit': 'items',
    };
    if (!key.startsWith('sb_')) {
      headers.Authorization = `Bearer ${key}`;
    }

    const res = await fetch(`${base}/rest/v1/${table}?select=${encodeURIComponent(select)}`, {
      headers,
      cache: 'no-store',
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`${table}: HTTP ${res.status} ${text.slice(0, 200)}`);
    }

    const page = (await res.json()) as Row[];
    rows.push(...page);
    if (page.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  return rows;
}

export async function deleteById(
  url: string,
  key: string,
  table: string,
  idColumn: string,
  idValue: string,
): Promise<Row[]> {
  const base = url.replace(/\/+$/, '');
  const headers: Record<string, string> = {
    apikey: key,
    Prefer: 'return=representation',
  };
  if (!key.startsWith('sb_')) {
    headers.Authorization = `Bearer ${key}`;
  }

  const res = await fetch(
    `${base}/rest/v1/${table}?${encodeURIComponent(idColumn)}=eq.${encodeURIComponent(idValue)}`,
    {
      method: 'DELETE',
      headers,
      cache: 'no-store',
    },
  );

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`${table} delete: HTTP ${res.status} ${text.slice(0, 200)}`);
  }

  return (await res.json()) as Row[];
}

export async function updateById(
  url: string,
  key: string,
  table: string,
  idColumn: string,
  idValue: string,
  patch: Row,
): Promise<Row[]> {
  const base = url.replace(/\/+$/, '');
  const headers: Record<string, string> = {
    apikey: key,
    'Content-Type': 'application/json',
    Prefer: 'return=representation',
  };
  if (!key.startsWith('sb_')) {
    headers.Authorization = `Bearer ${key}`;
  }

  const res = await fetch(
    `${base}/rest/v1/${table}?${encodeURIComponent(idColumn)}=eq.${encodeURIComponent(idValue)}`,
    {
      method: 'PATCH',
      headers,
      body: JSON.stringify(patch),
      cache: 'no-store',
    },
  );

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`${table} update: HTTP ${res.status} ${text.slice(0, 200)}`);
  }

  return (await res.json()) as Row[];
}
