/**
 * Shared client code for the /apply and /listamenn forms.
 *
 * Submissions go to the Google Apps Script web app attached to the
 * "Innipúkinn 2027 - Masterskjal" spreadsheet. Its URL (and the optional
 * Cloudflare Turnstile site key) are read from /api/config.php, so they can
 * be changed on the server without rebuilding the site.
 */

type Cfg = { appsScriptUrl: string; turnstileSiteKey: string };
let cfgPromise: Promise<Cfg> | null = null;

export function config(): Promise<Cfg> {
  if (!cfgPromise) {
    cfgPromise = fetch('/api/config.php', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => ({ appsScriptUrl: j.appsScriptUrl || '', turnstileSiteKey: j.turnstileSiteKey || '' }))
      .catch(() => ({ appsScriptUrl: '', turnstileSiteKey: '' }));
  }
  return cfgPromise;
}

/** POST to the Apps Script. text/plain avoids a CORS preflight, which Apps Script can't answer. */
export async function post<T = any>(action: string, payload: Record<string, unknown>): Promise<T> {
  const { appsScriptUrl } = await config();
  if (!appsScriptUrl) throw new Error('not-configured');
  const r = await fetch(appsScriptUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, ...payload }), redirect: 'follow' });
  const j = await r.json();
  if (!j.ok) throw new Error(j.error || 'failed');
  return j as T;
}

export async function get<T = any>(params: Record<string, string>): Promise<T> {
  const { appsScriptUrl } = await config();
  if (!appsScriptUrl) throw new Error('not-configured');
  const r = await fetch(`${appsScriptUrl}?${new URLSearchParams(params)}`, { redirect: 'follow' });
  return r.json();
}

/* ---------- Cloudflare Turnstile (only used if a site key is configured) ---------- */
let tsLoaded: Promise<void> | null = null;
export async function mountTurnstile(el: HTMLElement): Promise<() => string> {
  const { turnstileSiteKey } = await config();
  if (!turnstileSiteKey) return () => '';
  if (!tsLoaded) {
    tsLoaded = new Promise((res) => {
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true; s.onload = () => res(); document.head.appendChild(s);
    });
  }
  await tsLoaded;
  const w = (window as any).turnstile;
  const id = w.render(el, { sitekey: turnstileSiteKey, appearance: 'interaction-only', theme: 'dark' });
  return () => w.getResponse(id) || '';
}

/* ---------- Large uploads, straight into Google Drive ---------- */
const CHUNK = 8 * 1024 * 1024; // multiple of 256 KB, as Drive requires

function toBase64(blob: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const f = new FileReader();
    f.onload = () => res(String(f.result).split(',')[1] || '');
    f.onerror = rej;
    f.readAsDataURL(blob);
  });
}
export const fileToBase64 = toBase64;

async function putChunk(url: string, blob: Blob, start: number, total: number): Promise<{ done: boolean; id?: string }> {
  const end = start + blob.size - 1;
  const r = await fetch(url, { method: 'PUT', headers: { 'Content-Range': `bytes ${start}-${end}/${total}` }, body: blob });
  if (r.status === 308) return { done: false };
  if (r.ok) { const j = await r.json().catch(() => ({})); return { done: true, id: j.id }; }
  throw new Error(`upload-${r.status}`);
}

/**
 * Uploads one file for a booked artist. Tries the browser-to-Drive route
 * first; if the browser blocks it, sends the same chunks through the Apps
 * Script instead (slower, but works everywhere).
 */
export async function uploadFile(file: File, k: string, kind: string, onProgress: (p: number) => void): Promise<string> {
  const start = await post<{ session: string; folderUrl: string }>('startUpload', { k, kind, name: file.name, size: file.size, type: file.type || 'application/octet-stream' });
  let viaProxy = false;
  let id = '';
  for (let off = 0; off < file.size || (file.size === 0 && off === 0); off += CHUNK) {
    const blob = file.slice(off, Math.min(off + CHUNK, file.size));
    let res: { done: boolean; id?: string };
    if (!viaProxy) {
      try { res = await putChunk(start.session, blob, off, file.size); }
      catch { viaProxy = true; }
    }
    if (viaProxy) {
      res = await post('uploadChunk', { k, session: start.session, start: off, total: file.size, data: await toBase64(blob) });
    }
    onProgress(Math.min(1, (off + blob.size) / Math.max(1, file.size)));
    if (res!.done) { id = res!.id || ''; break; }
    if (file.size === 0) break;
  }
  return id;
}

export function fmtSize(n: number): string {
  if (n > 1e9) return (n / 1e9).toFixed(1) + ' GB';
  if (n > 1e6) return (n / 1e6).toFixed(1) + ' MB';
  return Math.max(1, Math.round(n / 1e3)) + ' KB';
}

/** Basic required-field check. Marks empty fields and returns the first one. */
export function checkRequired(form: HTMLFormElement, scope: ParentNode = form): HTMLElement | null {
  let first: HTMLElement | null = null;
  scope.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-required]').forEach((el) => {
    if (el.closest('[hidden]')) return;
    const bad = !el.value.trim() || (el.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value.trim()));
    el.setAttribute('aria-invalid', bad ? 'true' : 'false');
    if (bad && !first) first = el;
  });
  return first;
}
