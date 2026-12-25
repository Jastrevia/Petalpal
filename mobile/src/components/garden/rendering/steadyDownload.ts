// The Garden's pictures on a weak connection (web). A browser gives up on a download when the connection drops, and a
// picture that failed stayed missing until the page was reloaded: on 2026-12-25 one drop left all seven islands out for
// good. A download that breaks, stops moving or meets a busy server is tried again here, at once when the network returns.
const TRIES = 20, LONGEST_WAIT_MS = 15_000;
// No new bytes for this long: the connection is dead even if nobody has said so. Long, because on a slow line a picture
// can wait its turn behind the others for half a minute.
const STILL_MS = 60_000;

class Refused extends Error {}
const worthAsking = (status: number) => status >= 500 || status === 408 || status === 429;

async function once(uri: string, stillMs: number): Promise<ArrayBuffer> {
  const abort = new AbortController();
  let timer = setTimeout(() => abort.abort(), stillMs);
  const moving = () => { clearTimeout(timer); timer = setTimeout(() => abort.abort(), stillMs); };
  try {
    const answer = await fetch(uri, { signal: abort.signal });
    if (!answer.ok) throw new (worthAsking(answer.status) ? Error : Refused)(`Could not load data (${answer.status})`);
    if (!answer.body) return await answer.arrayBuffer();
    const reader = answer.body.getReader(), parts: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      moving();
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value); size += value.length;
    }
    const all = new Uint8Array(size);
    let at = 0;
    for (const part of parts) { all.set(part, at); at += part.length; }
    return all.buffer;
  } finally { clearTimeout(timer); }
}

const pause = (ms: number) => new Promise<void>(resolve => {
  const go = () => { clearTimeout(timer); globalThis.removeEventListener?.('online', go); resolve(); };
  const timer = setTimeout(go, ms);
  globalThis.addEventListener?.('online', go);
});

export async function downloadSteadily(uri: string, { tries = TRIES, firstWaitMs = 1000, stillMs = STILL_MS } = {}): Promise<ArrayBuffer> {
  for (let attempt = 1; ; attempt++) {
    try { return await once(uri, stillMs); } catch (error) {
      if (error instanceof Refused || attempt >= tries) throw error;
      // Not all at the same moment: many pictures break together.
      await pause(Math.min(LONGEST_WAIT_MS, firstWaitMs * 2 ** (attempt - 1)) * (0.75 + Math.random() * 0.5));
    }
  }
}

// Skia's own picture loads (useImage). One that cannot be had becomes empty data, which Skia reports to onError.
export function configureSteadyDownloads(factory: { fromURI(uri: string): Promise<unknown>; fromBytes(bytes: Uint8Array): unknown }) {
  factory.fromURI = function (uri) {
    return downloadSteadily(uri).catch(() => new ArrayBuffer(0)).then(data => this.fromBytes(data as unknown as Uint8Array));
  };
}
