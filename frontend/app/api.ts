const get = (k: string) => localStorage.getItem(k);
export function save(t: { accessToken: string; refreshToken: string }) {
  localStorage.setItem('access', t.accessToken);
  localStorage.setItem('refresh', t.refreshToken);
}
export const logout = () => { localStorage.clear(); location.reload(); };

let refreshing: Promise<boolean> | null = null;
async function refresh() {
  const r = await fetch('/api/auth/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: get('refresh') }) });
  if (r.ok) save(await r.json());
  return r.ok;
}

export async function api(path: string, method = 'GET', body?: unknown, retry = true): Promise<any> {
  const r = await fetch('/api/' + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${get('access')}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 401 && retry && !path.startsWith('auth/')) {
    refreshing ??= refresh().finally(() => (refreshing = null));
    if (await refreshing) return api(path, method, body, false);
    logout();
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error([data.message ?? 'Server bilan aloqa yo‘q'].flat().join(', '));
  return data;
}
