// GET /api/free-models — OpenRouter free-model tracker + Gitlawb. Port of functions/openrouter-free-models.ts
import { Hono } from 'hono';
import { readFileSync, existsSync } from 'fs';
import { homedir } from 'os';
import { join } from 'path';
import { getAgenticRecords, matchAgenticIndex } from './agentic-index.mjs';

function ctxDisplay(ctx) {
  if (ctx >= 1_000_000) return `${(ctx / 1_000_000).toFixed(1)}M`;
  return `${Math.round(ctx / 1000)}k`;
}

const app = new Hono();

app.get('/', async (c) => {
  try {
    const trackerPath = join(homedir(), '.hermes', 'openrouter-free-models.json');
    const agenticRecords = await getAgenticRecords();
    const scoreFor = (id) => matchAgenticIndex(id, agenticRecords);
    let models = [];

    if (existsSync(trackerPath)) {
      const raw = readFileSync(trackerPath, 'utf-8');
      const data = JSON.parse(raw);

      for (const m of data.models || []) {
        const parts = m.id.split('/');
        const provider = parts[0] || '';
        models.push({
          id: m.id,
          provider,
          name: parts.slice(1).join('/') || m.id,
          context: m.ctx,
          contextDisplay: ctxDisplay(m.ctx),
          reasoning: m.reasoning ?? false,
          tools: true,
          latency: m.latency ?? null,
          firstSeen: m.first_seen ?? '',
          expiredAt: null,
          agenticIndex: scoreFor(m.id),
        });
      }

      for (const m of data.expired || []) {
        const parts = m.id.split('/');
        const provider = parts[0] || '';
        models.push({
          id: m.id,
          provider,
          name: parts.slice(1).join('/') || m.id,
          context: m.ctx,
          contextDisplay: ctxDisplay(m.ctx),
          reasoning: m.reasoning ?? false,
          tools: true,
          latency: null,
          firstSeen: m.first_seen ?? '',
          expiredAt: m.expired_at ?? '',
          agenticIndex: scoreFor(m.id),
        });
      }
    }

    // Gitlawb Models
    const gitlawbModels = [
      { id: 'nvidia/nemotron-3-ultra-550b-a55b:free', name: 'Nemotron 3 Ultra', context: 1000000, contextDisplay: '1.0M', reasoning: true, tools: true },
      { id: 'tencent/hy3', name: 'Tencent HY3', context: 262144, contextDisplay: '262k', reasoning: false, tools: true },
    ];

    for (const m of gitlawbModels) {
      models.push({
        id: m.id,
        provider: 'Gitlawb OpenGateway',
        name: m.name,
        context: m.context,
        contextDisplay: m.contextDisplay,
        reasoning: m.reasoning,
        tools: m.tools,
        latency: null,
        firstSeen: '',
        expiredAt: null,
        agenticIndex: scoreFor(m.id),
      });
    }

    // Dedupe by id: the static Gitlawb entry can repeat a tracked model
    // (e.g. nemotron-3-ultra); keep the first (tracker) occurrence.
    const seen = new Set();
    models = models.filter((m) => {
      if (!m.expiredAt && seen.has(m.id)) return false;
      if (!m.expiredAt) seen.add(m.id);
      return true;
    });

    models.sort((a, b) => {
      if (a.expiredAt && !b.expiredAt) return 1;
      if (!a.expiredAt && b.expiredAt) return -1;
      // Rank by Agentic Index (best -> worst); unknown scores sink to the
      // bottom of the active list, context length breaks ties.
      const ai = a.expiredAt || b.expiredAt ? 0 : 1;
      const as = a.agenticIndex ?? -1;
      const bs = b.agenticIndex ?? -1;
      if (ai && as !== bs) return bs - as;
      return ai ? b.context - a.context : 0;
    });

    return c.json({ models });
  } catch (error) {
    console.error('Error fetching OpenRouter free models:', error);
    return c.json({ models: [], error: String(error) });
  }
});

export default app;
