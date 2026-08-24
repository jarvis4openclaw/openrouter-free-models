// Agentic Index scores from Artificial Analysis (openrouter.ai/agentic-index displays these).
// Extraction recipe (verified working 2026-08-22): AA's Next.js RSC flight payload embeds
// full eval records incl. agenticIndex. No official public API; scrape with browser UA.
// 24h file cache at /tmp/aa-agentic-cache.json, stale-serve on failure. Never throws.
import { readFileSync, writeFileSync, existsSync } from 'fs';

const CACHE = '/tmp/aa-agentic-cache.json';
const TTL_MS = 24 * 60 * 60 * 1000;
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36';

export async function getAgenticRecords() {
  try {
    if (existsSync(CACHE)) {
      const c = JSON.parse(readFileSync(CACHE, 'utf8'));
      if (Date.now() - c.fetchedAt < TTL_MS && Array.isArray(c.records)) return c.records;
    }
  } catch { /* corrupt cache -> refetch */ }

  try {
    const res = await fetch('https://artificialanalysis.ai/models', {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(25_000),
    });
    if (!res.ok) throw new Error(`AA HTTP ${res.status}`);
    const html = await res.text();

    // Reassemble the React Server Components flight stream
    const pushes = [...html.matchAll(/self\.__next_f\.push\((\[.*?\])\)\s*<\/script>/gs)];
    let blob = '';
    for (const p of pushes) {
      try {
        const arr = JSON.parse(p[1]);
        for (const el of arr) if (typeof el === 'string') blob += el;
      } catch { /* skip malformed chunk */ }
    }

    // Exactly one flight row carries the model-eval array
    const row = blob.split('\n').find((r) => r.includes('agenticIndex'));
    if (!row) throw new Error('no agenticIndex row in flight payload');

    const parsed = JSON.parse(row.slice(row.indexOf(':') + 1));
    const records = [];
    (function walk(o) {
      if (Array.isArray(o)) o.forEach(walk);
      else if (o && typeof o === 'object') {
        if ('agenticIndex' in o) records.push({ name: o.name, agenticIndex: o.agenticIndex });
        else Object.values(o).forEach(walk);
      }
    })(parsed);

    if (!records.length) throw new Error('zero records parsed');
    try { writeFileSync(CACHE, JSON.stringify({ fetchedAt: Date.now(), records })); } catch { /* tmp unwritable */ }
    return records;
  } catch (err) {
    console.error('[agentic-index] fetch failed:', err.message);
    // stale-serve fallback
    try {
      const c = JSON.parse(readFileSync(CACHE, 'utf8'));
      if (Array.isArray(c.records)) return c.records;
    } catch { /* nothing cached */ }
    return [];
  }
}

// Match an OpenRouter-style model id ("nvidia/nemotron-3-ultra-550b-a55b:free")
// to an AA display name ("Nemotron 3 Ultra 550B A55B (Reasoning, Max)") using the
// alphabetic tokens (len>=4) of the local id segment. Every such token must appear
// in the AA name — conservative by design; weak matches stay null rather than lie.
export function matchAgenticIndex(modelId, records) {
  if (!records?.length) return null;
  const local = (String(modelId).split('/').slice(1).join('/') || String(modelId))
    .replace(/:free$/i, '');
  const toks = local.toLowerCase().split(/[^a-z]+/).filter((t) => t.length >= 4);
  if (!toks.length) return null;
  for (const r of records) {
    const name = String(r?.name || '').toLowerCase();
    if (toks.every((t) => name.includes(t))) {
      const v = Number(r.agenticIndex);
      return Number.isFinite(v) ? v : null;
    }
  }
  return null;
}
