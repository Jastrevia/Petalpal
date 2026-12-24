import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiBaseUrl } from './api';

// Firebase Auth talks to two Google addresses that mainland China cannot reach. Where they answer, nothing changes: the app
// talks to them itself. Where they do not, the same calls go through PetalPal's own server (lib/firebase-relay.js), which
// can reach Google. Accounts, passwords and gardens are the same ones either way, and nobody has to choose.
const HOSTS: Record<string, string> = { 'https://identitytoolkit.googleapis.com': 'identity', 'https://securetoken.googleapis.com': 'token' };
const KEY = 'petalpal.sign-in-route';
const PROBE_MS = 4_000, DIRECT_MS = 10_000, RELAY_MS = 50_000;
type Route = 'direct' | 'relay';
type Fetch = typeof fetch;
type Store = { getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<void> };

export function relayPath(url: string) {
  const host = Object.keys(HOSTS).find(item => url.startsWith(`${item}/`));
  return host ? `/auth/firebase/${HOSTS[host]}${url.slice(host.length)}` : null;
}

export function createGoogleRoute({ send, store, server }: { send: Fetch; store: Store; server: () => string }) {
  let route: Route | null = null, probing: Promise<Route> | null = null;
  const limited = async (url: string, init: RequestInit, ms: number) => {
    const control = new AbortController(), timer = setTimeout(() => control.abort(), ms);
    try { return await send(url, { ...init, signal: control.signal }); } finally { clearTimeout(timer); }
  };
  // Any answer at all, a refusal included, means Google can be reached.
  const probe = () => probing ??= limited('https://identitytoolkit.googleapis.com/v1/projects', { method: 'GET', mode: 'no-cors' }, PROBE_MS)
    .then((): Route => 'direct', (): Route => 'relay')
    .then(found => { route = found; probing = null; void store.setItem(KEY, found).catch(() => undefined); return found; });
  // Someone in China starts on last time's route at once, and a way back to Google is noticed meanwhile.
  const ready = store.getItem(KEY).catch(() => null).then(async last => {
    if (last === 'relay') { route = 'relay'; void probe(); } else await probe();
  });
  const relay = (path: string, init: RequestInit) => {
    const given = new Headers(init.headers), headers: Record<string, string> = {};
    for (const name of ['Content-Type', 'X-Firebase-Locale']) { const value = given.get(name); if (value) headers[name] = value; }
    return limited(`${server()}${path}`, { method: init.method, headers, body: init.body }, RELAY_MS);
  };
  return async (url: string, path: string, init: RequestInit): Promise<Response> => {
    await ready;
    if (route !== 'relay') {
      try { return await limited(url, init, DIRECT_MS); }
      catch (error) { if (await probe() === 'direct') throw error; }
    }
    const answer = await relay(path, init);
    // A server from before the relay existed: Google itself is the only way left.
    return answer.status === 404 ? limited(url, init, DIRECT_MS) : answer;
  };
}

let installed = false;
/** Firebase's client asks for the global fetch on every call; only calls to its two addresses are looked at. */
export function installGoogleRoute() {
  if (installed) return;
  installed = true;
  const send = globalThis.fetch.bind(globalThis) as Fetch;
  const routed = createGoogleRoute({ send, store: AsyncStorage, server: apiBaseUrl });
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const path = typeof input === 'string' && init?.method === 'POST' ? relayPath(input) : null;
    return path ? routed(input as string, path, init!) : send(input, init);
  }) as Fetch;
}
