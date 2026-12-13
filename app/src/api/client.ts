// fetch wrapper: bearer token, one refresh retry on 401. Refresh tokens rotate, so each reply is handed to onRotate to be saved.
// 'same-origin' is the website build (npm run build:web), which is served by the server it talks to.
const given = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000';
export const API_URL = given === 'same-origin' ? (globalThis as any).location?.origin ?? '' : given;

let access: string | null = null;
let refresh: string | null = null;
export function setTokens(a: string | null, r: string | null) { access = a; refresh = r; }
type Renewed = { access: string; refresh: string; deviceKey?: string };
let saveRefresh: (t: Renewed) => Promise<unknown> = async () => {};
export function onRotate(fn: typeof saveRefresh) { saveRefresh = fn; }

export class ApiError extends Error { constructor(public status: number, public code: string, message?: string) { super(message || code); } }

async function raw(path: string, init: RequestInit = {}) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...(init.headers as Record<string, string>) };
  if (access) headers.Authorization = 'Bearer ' + access;
  return fetch(API_URL + path, { ...init, headers });
}

async function ask(path: string, init: RequestInit = {}) {
  let res = await raw(path, init);
  if (res.status === 401 && refresh) {
    const r = await raw('/api/auth/refresh', { method: 'POST', body: JSON.stringify({ refresh }) });
    if (r.ok) { const t = await r.json(); setTokens(t.access, t.refresh); await saveRefresh(t); res = await raw(path, init); }
  }
  if (res.ok) return res;
  const body = await res.json().catch(() => ({}));
  // Some errors carry only a code, which means nothing to the person reading it.
  throw new ApiError(res.status, body.error || 'network', body.message && body.message !== body.error ? body.message : 'That did not work. Please try again.');
}
export async function api<T = any>(path: string, init: RequestInit = {}): Promise<T> { return (await ask(path, init)).json().catch(() => ({})); }
export async function apiBytes(path: string) { return new Uint8Array(await (await ask(path)).arrayBuffer()); }
