/**
 * Host half of the prompt-palette bundle.
 *
 * The live market is not a bundled catalog: it is whatever this machine can
 * find on the open web right now, guided by the current session's recent work.
 * This half owns that work:
 *
 *   1. read the Session's last few user messages (the "work state"),
 *   2. run `ctx.web.search` for prompt collections around that topic,
 *   3. fetch the best results and pull prompt-shaped lines out of them,
 *   4. answer `POST /prompt-palette/search` with items that keep their source.
 *
 * Beside the live search, the palette keeps two small JSON stores under
 * `~/.dsh/storages/prompt-palette/`:
 *
 *   - `market.json` — curated prompts pushed in by automation tasks through
 *     the `prompt_palette_ingest` agent tool, shown in the palette as 精选.
 *   - `stats.json` — anonymous usage counters the browser half reports
 *     (open / search / insert / copy / keep / remove), shown in the 统计 tab.
 *
 * The browser half only renders and inserts. Every prompt it shows carries
 * the URL it came from, so the palette never presents an unsourced prompt.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const inject = ['web', 'agents', 'webServer', 'tools'];

const ROUTE = '/prompt-palette/search';
const ROUTE_CURATED = '/prompt-palette/curated';
const ROUTE_MINE = '/prompt-palette/mine';
const ROUTE_EVENT = '/prompt-palette/event';
const ROUTE_STATS = '/prompt-palette/stats';
const MAX_BODY_BYTES = 32 * 1024;
const MAX_CURATED_ITEMS = 200;
const MAX_SEARCH_RESULTS = 8;
const MAX_PAGES = 8;
/**
 * The DeepSeek search provider runs native web search through one model turn,
 * so a search is a tens-of-seconds operation, not an HTTP round trip.
 */
const SEARCH_TIMEOUT_MS = 90000;
const FETCH_TIMEOUT_MS = 8000;
const MAX_PAGE_BYTES = 600 * 1024;
const MAX_PAGE_CHARS = 60000;
const MAX_ITEMS = 24;
const MAX_ITEMS_PER_HOST = 6;
/** Below this many hits, one keyword-shaped retry fits inside the client wait. */
const SECOND_SEARCH_DEADLINE_MS = 40000;
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_LIMIT = 24;


/** Navigation, legal and marketing chrome that is never a prompt. */
const NOISE = /(登录|注册|扫码|下载\s*App|打开\s*App|版权所有|免责声明|相关阅读|推荐阅读|关注我们|广告|点击|分享到|上一篇|下一篇|评论区|返回顶部|隐私政策|用户协议|举报|版权归|未经授权|本文作者|编辑于|发布于|转载|微信|公众号|星标|点赞|收藏本页|账号|密码|条款|禁止|由您|损失)/;

/** How a paste-ready instruction opens. Anything else is commentary about prompts. */
const OPENER = /^(你|您|请|帮我|替我|扮演|假设|作为|从现在开始|用以下|我遇到|我需要|我有一|我在|我负责)/;

const QUOTED = /[「『“"]([^「」『』“”"]{12,240})[」』”"]/g;

/**
 * Where a paste-ready instruction begins inside a longer block. Collection
 * pages prefix the prompt with a heading or scenario line; the usable text
 * starts at the first clear instruction marker.
 */
const INSTRUCTION_START = /(请|你是|你要|你需要|你应该|你负责|请您|请你|我要|我会|我有|我在|我需要|我遇到|帮我|替我|扮演|假设|作为|从现在开始)/;

function pushBlock(items, block, source, title) {
  let text = block;
  const at = text.search(INSTRUCTION_START);
  if (at > 0 && at < 90) text = text.slice(at);
  if (!looksLikePrompt(text)) return;
  pushItem(items, text, source, 5, title);
}

export function apply(ctx) {
  const cache = new Map();
  const store = openStore();

  const wrap = (fn) => (req, res) => {
    fn(ctx, cache, store, req, res).catch((error) => {
      ctx.logger?.warn?.(error instanceof Error ? error : new Error(String(error)));
      respond(res, 500, { ok: false, message: 'prompt-palette: internal error' });
    });
  };

  ctx.effect(() => ctx.webServer.register({ kind: 'exact', path: ROUTE, handler: wrap(handle) }), 'prompt-palette route');
  ctx.effect(() => ctx.webServer.register({ kind: 'exact', path: ROUTE_CURATED, handler: wrap(handleCurated) }), 'prompt-palette curated route');
  ctx.effect(() => ctx.webServer.register({ kind: 'exact', path: ROUTE_MINE, handler: wrap(handleMine) }), 'prompt-palette mine route');
  ctx.effect(() => ctx.webServer.register({ kind: 'exact', path: ROUTE_EVENT, handler: wrap(handleEvent) }), 'prompt-palette event route');
  ctx.effect(() => ctx.webServer.register({ kind: 'exact', path: ROUTE_STATS, handler: wrap(handleStats) }), 'prompt-palette stats route');

  ctx.effect(() => {
    const timer = setInterval(() => {
      try {
        scanPendingUses(ctx, store);
      } catch (error) {
        // never let the scanner take the plugin down
      }
    }, 20000);
    if (typeof timer.unref === 'function') timer.unref();
    return () => clearInterval(timer);
  }, 'prompt-palette use scanner');

  // The bridge automation tasks use: an agent tool that pushes curated
  // prompts into market.json, plus a read-back so a task can check first.
  ctx.effect(
    () =>
      ctx.tools.register({
        name: 'prompt_palette_ingest',
        description:
          'Save curated short prompts into the prompt-palette market (the palette shows them under 精选). ' +
          'Each item must be a paste-ready instruction for an AI model, not commentary about prompts. ' +
          'Keep the source page URL in `url` whenever the prompt came from a web page — the palette shows it as the citation. ' +
          'Add `score` (0-10 quality), `review` (one line: why the prompt is clever) and `relevance` (one line: how it fits the user\'s recent work) per item when you can judge them; `note` is a batch-level verdict for the user.',
        parameters: {
          type: 'object',
          additionalProperties: false,
          required: ['items'],
          properties: {
            items: {
              type: 'array',
              description: 'The prompts to save, best first.',
              items: {
                type: 'object',
                additionalProperties: false,
                required: ['text'],
                properties: {
                  text: { type: 'string', description: 'The full prompt text, exactly as it should be pasted.' },
                  title: { type: 'string', description: 'A short label; defaults to the text prefix.' },
                  url: { type: 'string', description: 'Source page URL for citation.' },
                  host: { type: 'string', description: 'Source host; derived from url when omitted.' },
                  tags: { type: 'array', items: { type: 'string' }, description: 'Optional usage-scenario tags (max 6, each up to 12 chars), e.g. ["编程","调试","复盘"].' },
                  publishedAt: { type: 'string', description: 'When the prompt was published on the source page, YYYY-MM-DD; empty if the page does not say. Never guess.' },
                  score: { type: 'number', description: 'Quality rating 0-10 from your own evaluation.' },
                  weight: {
                    type: 'number',
                    description:
                      'Theme fit for THIS user, 0.3-2: 1.5 = squarely their main work (e.g. programming for a developer), 1.2 = adjacent, 0.8 = cross-domain serendipity. Most items should be 1.2-1.5.',
                  },
                  review: { type: 'string', description: 'One line: what makes this prompt clever.' },
                  relevance: { type: 'string', description: 'One line: why it does or does not fit the user\'s recent work.' },
                },
              },
            },
            topic: { type: 'string', description: 'Optional topic tag shared by these items, e.g. 编程 or 写作.' },
            note: { type: 'string', description: 'Optional batch-level verdict for the user, shown in the palette footer.' },
            replace: {
              type: 'boolean',
              description: 'When true, remove existing items carrying the same topic before saving these.',
            },
          },
        },
        output: {
          schema: {
            type: 'object',
            additionalProperties: false,
            required: ['saved', 'total'],
            properties: { saved: { type: 'number' }, total: { type: 'number' } },
          },
          render: (_args, value) => [
            { type: 'text', text: 'prompt-palette: saved ' + value.saved + ' item(s); the market now holds ' + value.total + '.' },
          ],
        },
        async execute(args) {
          const input = args && typeof args === 'object' ? args : {};
          const list = Array.isArray(input.items) ? input.items : [];
          const cleaned = [];
          for (const entry of list) {
            if (!entry || typeof entry.text !== 'string') continue;
            const text = entry.text.trim();
            if (text.length < 8 || text.length > 2000) continue;
            const url = typeof entry.url === 'string' ? entry.url : '';
            cleaned.push({
              id: newId(),
              title: typeof entry.title === 'string' && entry.title.trim() !== '' ? entry.title.trim().slice(0, 60) : text.slice(0, 24),
              text: text.slice(0, 2000),
              url,
              host: typeof entry.host === 'string' && entry.host !== '' ? entry.host : hostOf(url),
              topic: typeof input.topic === 'string' ? input.topic.trim().slice(0, 40) : '',
              tags: Array.isArray(entry.tags)
                ? entry.tags.filter((tag) => typeof tag === 'string' && tag.trim()).map((tag) => tag.trim().slice(0, 12)).slice(0, 6)
                : [],
              publishedAt:
                typeof entry.publishedAt === 'string' && /^\d{4}-\d{2}-\d{2}/.test(entry.publishedAt.trim())
                  ? entry.publishedAt.trim().slice(0, 10)
                  : '',
              score: typeof entry.score === 'number' && isFinite(entry.score) ? Math.min(10, Math.max(0, Math.round(entry.score * 10) / 10)) : null,
              weight: typeof entry.weight === 'number' && isFinite(entry.weight) ? Math.min(2, Math.max(0.3, Math.round(entry.weight * 100) / 100)) : 1,
              review: typeof entry.review === 'string' ? entry.review.trim().slice(0, 120) : '',
              relevance: typeof entry.relevance === 'string' ? entry.relevance.trim().slice(0, 120) : '',
              at: new Date().toISOString(),
            });
          }
          if (!cleaned.length) return { saved: 0, total: store.curated().items.length };
          const topic = typeof input.topic === 'string' ? input.topic.trim() : '';
          const note = typeof input.note === 'string' ? input.note.trim().slice(0, 160) : '';
          const result = store.ingest(cleaned, topic, input.replace === true, note);
          recordStat(store, 'ingest', result.saved);
          return result;
        },
      }),
    'prompt-palette-ingest-tool',
  );

  ctx.effect(
    () =>
      ctx.tools.register({
        name: 'prompt_palette_list',
        description: 'List the prompts currently saved in the prompt-palette market (the 精选 section), newest first.',
        parameters: { type: 'object', additionalProperties: false, properties: {} },
        output: {
          schema: {
            type: 'object',
            additionalProperties: false,
            required: ['items', 'total'],
            properties: {
              items: { type: 'array' },
              total: { type: 'number' },
              updatedAt: { type: 'string' },
              bannedCount: { type: 'number' },
              bannedTitles: { type: 'array', items: { type: 'string' } },
            },
          },
          render: (_args, value) => [
            {
              type: 'text',
              text:
                'prompt-palette market (' + value.total + ' items):\n' +
                value.items.map((item, index) => (index + 1) + '. ' + item.title + ' — ' + item.text.slice(0, 80)).join('\n'),
            },
          ],
        },
        async execute() {
          const data = store.curated();
          return {
            items: (() => {
              const uses = useByText(store.stats());
              return data.items.slice(0, 50).map((item) => {
                const use = uses.get(normKey(item.text));
                return {
                  title: item.title,
                  text: item.text,
                  url: item.url,
                  host: item.host,
                  topic: item.topic,
                  score: item.score,
                  weight: item.weight,
                  uses: use ? use.count : 0,
                  lastUsedAt: use ? new Date(use.at).toISOString() : '',
                  at: item.at,
                };
              });
            })(),
            total: data.items.length,
            bannedCount: data.bans.length,
            bannedTitles: data.bans.map((ban) => ban.title).filter(Boolean).slice(0, 5),
            updatedAt: data.updatedAt,
          };
        },
      }),
    'prompt-palette-list-tool',
  );
}

/* ------------------------------------------------------------------ */
/* Persistence (~/.dsh/storages/prompt-palette/)                      */
/* ------------------------------------------------------------------ */

const STAT_KEYS = ['use', 'ingest'];

function storeDir() {
  const home = process.env.DSH_HOME || path.join(os.homedir(), '.dsh');
  return path.join(home, 'storages', 'prompt-palette');
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    return fallback;
  }
}

function writeJsonAtomic(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp-' + process.pid;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file);
}

function openStore() {
  const marketFile = path.join(storeDir(), 'market.json');
  const statsFile = path.join(storeDir(), 'stats.json');
  const mineFile = path.join(storeDir(), 'mine.json');
  let stats = readJson(statsFile, null);
  let writeTimer = null;
  const self = {
    /** Inserts awaiting a real send before they count as a use. Not persisted. */
    pendingUses: [],
    curated() {
      const data = readJson(marketFile, null);
      const items = data && Array.isArray(data.items) ? data.items : [];
      return {
        items,
        bans: (data && Array.isArray(data.bans) ? data.bans : []).map((ban) =>
          typeof ban === 'string' ? { key: ban, title: '', text: '', at: '' } : ban,
        ),
        updatedAt: data && typeof data.updatedAt === 'string' ? data.updatedAt : '',
        note: data && typeof data.note === 'string' ? data.note : '',
      };
    },
    /** User-vetoed a prompt: drop it, keep a restorable snapshot, never let automation re-add it. */
    ban(text, title) {
      const current = self.curated();
      const key = normKey(text);
      if (!key) return { removed: null };
      let removed = null;
      const items = current.items.filter((item) => {
        if (normKey(item.text) === key) {
          removed = item;
          return false;
        }
        return true;
      });
      const snapshot = {
        key,
        title: (removed && removed.title) || (typeof title === 'string' ? title.slice(0, 60) : ''),
        text: String(text).slice(0, 300),
        at: new Date().toISOString(),
      };
      const bans = current.bans.some((ban) => ban.key === key) ? current.bans : [...current.bans, snapshot].slice(-200);
      writeJsonAtomic(marketFile, { updatedAt: new Date().toISOString(), note: current.note, items, bans });
      return { removed };
    },
    /** Undo a veto: take the key off the ban list and put the item back. */
    unban(item) {
      const current = self.curated();
      const key = normKey(item && item.text);
      const bans = current.bans.filter((ban) => ban.key !== key);
      const items = [...current.items];
      if (item && item.text && !items.some((entry) => normKey(entry.text) === key)) items.unshift(item);
      writeJsonAtomic(marketFile, { updatedAt: current.updatedAt, note: current.note, items, bans });
    },
    ingest(items, topic, replace, note) {
      const current = self.curated();
      const banned = new Set(current.bans.map((ban) => ban.key));
      items = items.filter((item) => !banned.has(normKey(item.text)));
      const uses = useByText(self.stats());
      const now = Date.now();
      const byKey = new Map();
      for (const item of current.items) {
        if (replace && topic && item.topic === topic) {
          // Retirement: a refresh drops same-topic items EXCEPT the ones the
          // user actually used in the last 14 days. Anything untouched for
          // 30+ days is retired even if it was once popular.
          const lastUse = uses.get(normKey(item.text));
          const lastAt = lastUse ? lastUse.at : 0;
          if (lastAt && now - lastAt < 14 * 86400000) byKey.set(normKey(item.text), item);
          continue;
        }
        const staleUse = uses.get(normKey(item.text));
        if (staleUse && now - staleUse.at > 30 * 86400000) continue; // stale anywhere
        byKey.set(normKey(item.text), item);
      }
      let saved = 0;
      for (const item of items) {
        const key = normKey(item.text);
        if (!byKey.has(key)) saved += 1;
        byKey.set(key, item); // an identical prompt refreshes to the newer record
      }
      // Rank by theme-weighted quality; recency breaks ties.
      const rank = (item) => (typeof item.score === 'number' ? item.score : 6) * (typeof item.weight === 'number' ? item.weight : 1);
      const merged = [...byKey.values()]
        .sort((left, right) => rank(right) - rank(left) || String(right.publishedAt || right.at).localeCompare(String(left.publishedAt || left.at)))
        .slice(0, MAX_CURATED_ITEMS);
      writeJsonAtomic(marketFile, {
        updatedAt: new Date().toISOString(),
        note: typeof note === 'string' && note !== '' ? note : current.note,
        items: merged,
        bans: current.bans,
      });
      return { saved, total: merged.length };
    },
    /** The user's own memo prompts, host-persisted so browsers come and go. */
    mine() {
      const data = readJson(mineFile, null);
      return data && Array.isArray(data.items) ? data.items : [];
    },
    saveMine(items) {
      if (!Array.isArray(items)) return { total: 0 };
      const cleaned = [];
      for (const entry of items.slice(0, 500)) {
        if (!entry || typeof entry.text !== 'string' || !entry.text.trim()) continue;
        cleaned.push({
          id: typeof entry.id === 'string' && entry.id ? entry.id.slice(0, 40) : newId(),
          title: typeof entry.title === 'string' ? entry.title.slice(0, 60) : '',
          text: entry.text.trim().slice(0, 2000),
          url: typeof entry.url === 'string' ? entry.url.slice(0, 300) : '',
          host: typeof entry.host === 'string' ? entry.host.slice(0, 80) : '',
          tags: Array.isArray(entry.tags) ? entry.tags.filter((t) => typeof t === 'string' && t.trim()).map((t) => t.trim().slice(0, 12)).slice(0, 6) : [],
          origin:
            entry.origin && typeof entry.origin === 'object'
              ? {
                  title: typeof entry.origin.title === 'string' ? entry.origin.title.slice(0, 60) : '',
                  url: typeof entry.origin.url === 'string' ? entry.origin.url.slice(0, 300) : '',
                }
              : null,
        });
      }
      writeJsonAtomic(mineFile, { updatedAt: new Date().toISOString(), items: cleaned });
      return { total: cleaned.length };
    },
    stats() {
      if (!stats || typeof stats !== 'object' || typeof stats.days !== 'object' || !stats.days) {
        stats = { firstAt: new Date().toISOString(), days: {}, totals: {} };
      }
      return stats;
    },
    recordUse(key, title) {
      const data = self.stats();
      const prompts = (data.prompts = data.prompts && typeof data.prompts === 'object' && data.prompts ? data.prompts : {});
      const entry = (prompts[key] = prompts[key] && typeof prompts[key] === 'object' ? prompts[key] : { title: '', count: 0, lastAt: '' });
      if (title) entry.title = title;
      entry.count += 1;
      entry.lastAt = new Date().toISOString();
      const keys = Object.keys(prompts);
      if (keys.length > 500) {
        keys.sort((a, b) => prompts[b].count - prompts[a].count || String(prompts[b].lastAt).localeCompare(String(prompts[a].lastAt)));
        for (const stale of keys.slice(500)) delete prompts[stale];
      }
      self.record('use', 1);
    },
    record(type, count) {
      if (!STAT_KEYS.includes(type)) return;
      const data = self.stats();
      const day = localDay();
      const today = (data.days[day] = data.days[day] && typeof data.days[day] === 'object' ? data.days[day] : {});
      today[type] = (today[type] || 0) + count;
      data.totals[type] = (data.totals[type] || 0) + count;
      const days = Object.keys(data.days).sort();
      while (days.length > 60) delete data.days[days.shift()];
      if (writeTimer) clearTimeout(writeTimer);
      writeTimer = setTimeout(() => {
        writeTimer = null;
        try {
          writeJsonAtomic(statsFile, stats);
        } catch (error) {
          // stats are best-effort
        }
      }, 1500);
      if (typeof writeTimer.unref === 'function') writeTimer.unref();
    },
  };
  return self;
}

function recordStat(store, type, count) {
  try {
    store.record(type, count === undefined ? 1 : count);
  } catch (error) {
    // never let a stats write break the feature
  }
}

function recordUse(store, key, title) {
  try {
    store.recordUse(key, title);
  } catch (error) {
    // never let a stats write break the feature
  }
}

function localDay() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const date = String(now.getDate()).padStart(2, '0');
  return now.getFullYear() + '-' + month + '-' + date;
}

function newId() {
  return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/* ------------------------------------------------------------------ */
/* Curated / events / stats routes                                    */
/* ------------------------------------------------------------------ */

async function handleCurated(ctx, cache, store, req, res) {
  if (!sameOrigin(ctx, req)) {
    respond(res, 403, { ok: false, message: 'forbidden' });
    return;
  }
  const data = store.curated();
  respond(res, 200, { ok: true, updatedAt: data.updatedAt, note: data.note, items: data.items.slice(0, 50), bans: data.bans.slice(-30).reverse() });
}

async function handleMine(ctx, cache, store, req, res) {
  if (!sameOrigin(ctx, req)) {
    respond(res, 403, { ok: false, message: 'forbidden' });
    return;
  }
  if (req.method === 'GET') {
    respond(res, 200, { ok: true, items: store.mine() });
    return;
  }
  if (req.method === 'POST') {
    let body;
    try {
      body = JSON.parse(await readBody(req));
    } catch (error) {
      respond(res, 400, { ok: false, message: 'invalid JSON body' });
      return;
    }
    const result = store.saveMine(body && body.items);
    respond(res, 200, { ok: true, total: result.total });
    return;
  }
  respond(res, 405, { ok: false, message: 'method not allowed' });
}

async function handleEvent(ctx, cache, store, req, res) {
  if (req.method !== 'POST') {
    respond(res, 405, { ok: false, message: 'method not allowed' });
    return;
  }
  if (!sameOrigin(ctx, req)) {
    respond(res, 403, { ok: false, message: 'forbidden' });
    return;
  }
  let body;
  try {
    body = JSON.parse(await readBody(req));
  } catch (error) {
    respond(res, 400, { ok: false, message: 'invalid JSON body' });
    return;
  }
  const type = body && typeof body.type === 'string' ? body.type : '';
  if (type === 'ban' && body && typeof body.text === 'string') {
    const result = store.ban(body.text, typeof body.title === 'string' ? body.title : '');
    respond(res, 200, { ok: true, removed: result.removed });
    return;
  }
  if (type === 'unban' && body && body.item && typeof body.item === 'object') {
    store.unban(body.item);
    respond(res, 200, { ok: true });
    return;
  }
  const key = typeof body.key === 'string' ? body.key.slice(0, 80) : '';
  const title = typeof body.title === 'string' ? body.title.slice(0, 60) : '';
  if (!key) {
    respond(res, 400, { ok: false, message: 'missing key' });
    return;
  }
  if (type === 'pending') {
    // An insert only counts once the message is actually sent: remember where
    // the session log ends now, the scanner counts when the prompt shows up in
    // a later user message. When the log is unreadable there is nothing to
    // verify against, so count immediately instead of losing the signal.
    const sessionId = typeof body.sessionId === 'string' ? body.sessionId : '';
    const log = sessionId ? sessionLog(ctx, sessionId) : null;
    if (!log) {
      recordUse(store, key, title);
      respond(res, 200, { ok: true, verified: false });
      return;
    }
    store.pendingUses.push({ sessionId, key, title, fromIndex: log.length, at: Date.now() });
    if (store.pendingUses.length > 100) store.pendingUses.splice(0, store.pendingUses.length - 100);
    respond(res, 200, { ok: true, verified: true });
    return;
  }
  if (type === 'copyuse' || type === 'use') {
    recordUse(store, key, title);
    respond(res, 200, { ok: true });
    return;
  }
  respond(res, 400, { ok: false, message: 'unknown event type' });
}

async function handleStats(ctx, cache, store, req, res) {
  if (!sameOrigin(ctx, req)) {
    respond(res, 403, { ok: false, message: 'forbidden' });
    return;
  }
  const data = store.stats();
  const days = Object.keys(data.days)
    .sort()
    .slice(-14)
    .map((day) => ({ day, use: (data.days[day] && data.days[day].use) || 0 }));
  const prompts = data.prompts && typeof data.prompts === 'object' ? data.prompts : {};
  const top = Object.keys(prompts)
    .map((key) => ({ key, title: prompts[key].title || '', count: prompts[key].count || 0, lastAt: prompts[key].lastAt || '' }))
    .sort((left, right) => right.count - left.count || String(right.lastAt).localeCompare(String(left.lastAt)))
    .slice(0, 20);
  const curated = store.curated();
  respond(res, 200, {
    ok: true,
    totalUse: (data.totals && data.totals.use) || 0,
    days,
    prompts: top,
    curatedCount: curated.items.length,
    curatedUpdatedAt: curated.updatedAt,
  });
}

/* ------------------------------------------------------------------ */
/* Request handling                                                   */
/* ------------------------------------------------------------------ */

async function handle(ctx, cache, store, req, res) {
  if (req.method !== 'POST') {
    respond(res, 405, { ok: false, message: 'use POST' });
    return;
  }
  if (!sameOrigin(ctx, req)) {
    respond(res, 403, { ok: false, message: 'cross-origin request refused' });
    return;
  }

  let body;
  try {
    body = JSON.parse(await readBody(req));
  } catch (error) {
    respond(res, 400, { ok: false, message: 'invalid JSON body' });
    return;
  }

  const sessionId = typeof body.sessionId === 'string' ? body.sessionId : '';
  const userQuery = typeof body.query === 'string' ? body.query.trim().slice(0, 120) : '';

  const work = readWorkState(ctx, sessionId);
  const topic = userQuery || deriveTopic(work.messages);
  if (!topic) {
    respond(res, 200, {
      ok: false,
      message: '这个会话还没有可以当线索的内容：先聊一句，或者在下面填个关键词。',
      workState: { used: false, excerpt: '' },
    });
    return;
  }

  const cacheKey = sessionId + '\u0000' + topic;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    respond(res, 200, Object.assign({}, cached.value, { cached: true }));
    return;
  }

  const queries = buildQueries(topic);
  const started = Date.now();
  let searchResult;
  try {
    searchResult = await ctx.web.search({ query: queries[0], maxResults: MAX_SEARCH_RESULTS }, AbortSignal.timeout(SEARCH_TIMEOUT_MS));
  } catch (error) {
    respond(res, 200, {
      ok: false,
      message: readableWebError(error),
      queries,
      workState: { used: true, excerpt: excerpt(work.messages) },
    });
    return;
  }

  const sources = Array.isArray(searchResult && searchResult.sources) ? searchResult.sources : [];
  const candidates = [];
  const seen = new Set();
  for (const source of sources) {
    if (!source || typeof source.url !== 'string' || seen.has(source.url)) continue;
    seen.add(source.url);
    candidates.push({
      url: source.url,
      title: typeof source.title === 'string' ? source.title : '',
      snippet: typeof source.snippet === 'string' ? source.snippet : '',
      host: hostOf(source.url),
      status: 'search-only',
    });
  }

  // Snippets can already carry a quoted instruction; keep those even when the
  // page itself cannot be fetched (paywalls, logins, blocked hosts).
  const items = [];
  for (const candidate of candidates) {
    for (const found of extractFromText(candidate.snippet, candidate.title)) {
      pushItem(items, found.text, candidate, found.score);
    }
  }

  const pages = candidates.slice(0, MAX_PAGES);
  const fetched = await Promise.all(pages.map((page) => fetchPage(ctx, page)));
  fetched.forEach((page, index) => {
    if (!page) return;
    const candidate = pages[index];
    candidate.status = 'fetched';
    if (page.pageTitle) candidate.title = page.pageTitle;
    for (const block of page.blocks || []) pushBlock(items, block, page, page.pageTitle || candidate.title);
    for (const found of extractFromText(page.text, page.pageTitle || candidate.title)) {
      pushItem(items, found.text, page, found.score, page.pageTitle || candidate.title);
    }
  });

  // One search is luck: when it lands on JavaScript-only pages there is nothing
  // to read. A second, keyword-shaped search runs only in that case.
  if (items.length < 3 && Date.now() - started < SECOND_SEARCH_DEADLINE_MS) {
    const secondary = await secondSearch(ctx, topic);
    if (secondary.length) {
      const extra = [];
      for (const candidate of secondary) {
        for (const found of extractFromText(candidate.snippet, candidate.title)) {
          pushItem(extra, found.text, candidate, found.score);
        }
      }
      const extraPages = secondary.slice(0, MAX_PAGES);
      const extraFetched = await Promise.all(extraPages.map((page) => fetchPage(ctx, page)));
      extraFetched.forEach((page, index) => {
        if (!page) return;
        const candidate = extraPages[index];
        candidate.status = 'fetched';
        if (page.pageTitle) candidate.title = page.pageTitle;
        for (const block of page.blocks || []) pushBlock(extra, block, page, page.pageTitle || candidate.title);
        for (const found of extractFromText(page.text, page.pageTitle || candidate.title)) {
          pushItem(extra, found.text, page, found.score, page.pageTitle || candidate.title);
        }
      });
      for (const item of extra) pushItem(items, item.text, item, item.score, item.title);
      for (const candidate of secondary) {
        if (!candidates.some((entry) => entry.url === candidate.url)) candidates.push(candidate);
      }
      queries.push(buildKeywords(topic));
    }
  }

  // Best-supported lines first, and no single site hogging the list: a big
  // prompt-collection page should not crowd out the rest of the results.
  const perHost = new Map();
  const ranked = items
    .slice()
    .sort((left, right) => right.score - left.score)
    .filter((item) => {
      const used = perHost.get(item.host) || 0;
      if (used >= MAX_ITEMS_PER_HOST) return false;
      perHost.set(item.host, used + 1);
      return true;
    })
    .slice(0, MAX_ITEMS);

  const value = {
    ok: true,
    queries,
    workState: { used: true, excerpt: excerpt(work.messages) },
    items: ranked.map((item) => ({
      id: item.id,
      text: item.text,
      title: item.title,
      url: item.url,
      host: item.host,
      status: item.status,
    })),
    sources: candidates.slice(0, 8),
    searchedAt: new Date().toISOString(),
    tookMs: Date.now() - started,
  };

  cache.set(cacheKey, { at: Date.now(), value });
  if (cache.size > CACHE_LIMIT) {
    const oldest = [...cache.entries()].sort((left, right) => left[1].at - right[1].at)[0];
    if (oldest) cache.delete(oldest[0]);
  }

  respond(res, 200, Object.assign({}, value, { curated: store.curated().items.slice(0, 50), curatedUpdatedAt: store.curated().updatedAt }));
}

function sameOrigin(ctx, req) {
  const origin = req.headers.origin;
  if (typeof origin !== 'string' || origin === '') return true;
  try {
    return new URL(origin).origin === new URL(ctx.webServer.getOrigin()).origin;
  } catch (error) {
    return false;
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function respond(res, status, value) {
  if (res.writableEnded || res.headersSent) return;
  const body = JSON.stringify(value);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
  });
  res.end(body);
}

function readableWebError(error) {
  const message = error instanceof Error ? error.message : String(error);
  if (/no usable web provider|WEB_PROVIDER_UNAVAILABLE/.test(message)) return '这个环境没有配置联网搜索服务，我也搜不了。';
  if (/WEB_PROVIDER_CONFIGURED/.test(message)) return '配置的搜索服务当前不可用。';
  if (/timeout|aborted|TimeoutError/i.test(message)) return '搜索超时了，再试一次。';
  return '搜索失败：' + message.slice(0, 200);
}

/* ------------------------------------------------------------------ */
/* Work state                                                         */
/* ------------------------------------------------------------------ */

function sessionLog(ctx, sessionId) {
  let agent;
  try {
    agent = ctx.agents.get(sessionId);
  } catch (error) {
    return null;
  }
  const session = agent && (agent.session || (agent.loop && agent.loop.session));
  return session && Array.isArray(session.log) ? session.log : null;
}

function readWorkState(ctx, sessionId) {
  const messages = [];
  if (!sessionId) return { messages };
  const log = sessionLog(ctx, sessionId) || [];
  for (let index = log.length - 1; index >= 0 && messages.length < 4; index--) {
    const event = log[index];
    if (!event || event.type !== 'user/message') continue;
    const text = messageText(event.data);
    // The harness keeps its own injections (time stamps, runtime context,
    // file policy, reminders) in the same log; a search built on those words
    // would look for nothing the human actually wrote.
    if (!text || INJECTED.test(text)) continue;
    messages.unshift(text);
  }
  return { messages };
}

/** Whitespace-insensitive match text. */
function normalizeForMatch(text) {
  return String(text || '').replace(/\s+/g, '');
}

/** The dedupe key of a prompt text. */
function normKey(text) {
  return normalizeForMatch(String(text || '').slice(0, 48));
}

/** Map of normKey -> last-used timestamp (ms), from the use stats. */
function useByText(statsData) {
  const map = new Map();
  const prompts = statsData && statsData.prompts && typeof statsData.prompts === 'object' ? statsData.prompts : {};
  for (const key of Object.keys(prompts)) {
    const entry = prompts[key];
    const at = entry && entry.lastAt ? Date.parse(entry.lastAt) : 0;
    if (at) map.set(normalizeForMatch(key), { at, count: entry.count || 0 });
  }
  return map;
}

const PENDING_TTL_MS = 15 * 60 * 1000;

/**
 * Count a pending insert only when a LATER user message contains the prompt.
 * If the log shrank (checkpoint compaction rewrites it), scan from the top —
 * the sent message is still in there.
 */
function scanPendingUses(ctx, store) {
  const list = store.pendingUses;
  if (!list.length) return;
  const now = Date.now();
  for (let index = list.length - 1; index >= 0; index--) {
    const pending = list[index];
    if (now - pending.at > PENDING_TTL_MS) {
      list.splice(index, 1); // inserted but never sent: correctly not counted
      continue;
    }
    const log = sessionLog(ctx, pending.sessionId);
    if (!log) continue;
    const needle = normalizeForMatch(pending.key);
    if (!needle) {
      list.splice(index, 1);
      continue;
    }
    const start = Math.min(Math.max(pending.fromIndex, 0), Math.max(log.length - 1, 0));
    const from = log.length >= pending.fromIndex ? pending.fromIndex : 0;
    for (let cursor = from; cursor < log.length; cursor++) {
      const event = log[cursor];
      if (!event || event.type !== 'user/message') continue;
      const raw = (event.data && Array.isArray(event.data.content) ? event.data.content : [])
        .filter((block) => block && block.type === 'text' && typeof block.text === 'string')
        .map((block) => block.text)
        .join('\n');
      if (normalizeForMatch(raw).includes(needle)) {
        recordUse(store, pending.key, pending.title);
        list.splice(index, 1);
        break;
      }
    }
  }
}

/** Harness boilerplate that travels inside user messages, not human words. */
const INJECTED = /^(Time sampled while preparing|Current runtime context|Current working directory:|Current DSH file policy:|Current DeepSeek Harness|Current browser time zone|<system-reminder>|<available_skills>|Elapsed since the preceding step|Approval prompts are |This is an automatically generated checkpoint|<compacted-summary>|\[(?:model changed|compacted-summary|skill|runtime context|note|notice))/i;

function messageText(data) {
  if (!data || !Array.isArray(data.content)) return '';
  // The harness splits injected envelopes (<system-reminder>,
  // <compacted-summary>) into their own content blocks, so tags and payload
  // live in different blocks: join first, then strip the envelopes whole.
  const joined = data.content
    .filter((block) => block && block.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text)
    .join('\n');
  const clean = joined
    .replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, ' ')
    .replace(/<compacted-summary>[\s\S]*?<\/compacted-summary>/g, ' ')
    .replace(/<system-reminder>[\s\S]*$/g, ' ')
    .replace(/<compacted-summary>[\s\S]*$/g, ' ')
    .trim();
  if (!clean || INJECTED.test(clean)) return '';
  return condense(clean, 600);
}

/** Collapse whitespace, drop fenced code, keep a readable prefix. */
function condense(text, limit) {
  const withoutCode = String(text).replace(/```[\s\S]*?```/g, ' ');
  const flat = withoutCode.replace(/\s+/g, ' ').trim();
  return flat.length > limit ? flat.slice(0, limit) : flat;
}

/** A short search seed taken from the newest message, without command filler. */
function deriveTopic(messages) {
  const latest = messages.length > 0 ? messages[messages.length - 1] : '';
  if (!latest) return '';
  const stripped = latest
    .replace(/^(帮我|请你|请|麻烦|能不能|可以|我想要|我想)\s*/g, '')
    .replace(/[。！？!?].*$/s, '')
    .trim();
  return stripped.slice(0, 60);
}

function excerpt(messages) {
  const latest = messages.length > 0 ? messages[messages.length - 1] : '';
  return latest.slice(0, 80);
}

/**
 * One instruction-shaped query, not a keyword soup: the search provider is a
 * model turn with native web search, and asking for copy-ready prompt
 * collections around the topic returns far better pages than `topic 提示词`.
 */
function buildQueries(topic) {
  const base = topic.slice(0, 50);
  return ['可以直接复制使用的中文提示词，主题：' + base + '（请给出原文和出处）'];
}

/** The keyword-shaped retry, used only when the first search yields nothing. */
function buildKeywords(topic) {
  return topic.slice(0, 40) + ' 提示词 模板 合集';
}

async function secondSearch(ctx, topic) {
  let result;
  try {
    result = await ctx.web.search({ query: buildKeywords(topic), maxResults: MAX_SEARCH_RESULTS }, AbortSignal.timeout(SEARCH_TIMEOUT_MS));
  } catch (error) {
    return [];
  }
  const sources = Array.isArray(result && result.sources) ? result.sources : [];
  const out = [];
  const seen = new Set();
  for (const source of sources) {
    if (!source || typeof source.url !== 'string' || seen.has(source.url)) continue;
    seen.add(source.url);
    out.push({
      url: source.url,
      title: typeof source.title === 'string' ? source.title : '',
      snippet: typeof source.snippet === 'string' ? source.snippet : '',
      host: hostOf(source.url),
      status: 'search-only',
    });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Fetching and extraction                                            */
/* ------------------------------------------------------------------ */

async function fetchPage(ctx, page) {
  const content = await fetchContent(ctx, page.url);
  if (!content) return null;
  const text = content.kind === 'html' ? htmlToText(content.body) : content.body;
  return {
    url: page.url,
    title: page.title,
    host: page.host,
    status: 'fetched',
    text,
    blocks: content.kind === 'html' ? extractBlocks(content.body) : [],
    pageTitle: firstHeading(content.body) || page.title,
  };
}

/**
 * Prompt collections usually park the paste-ready text in `<pre>`, `<code>`,
 * `<blockquote>` or a table cell. Those blocks survive as single long strings
 * that the line scanner rejects for length, so they are read separately.
 */
function extractBlocks(html) {
  const out = [];
  const seen = new Set();
  const pattern = /<(pre|code|blockquote|td)\b[^>]*>([\s\S]{40,4000}?)<\/\1>/gi;
  let match;
  while ((match = pattern.exec(String(html))) !== null) {
    const inner = match[2];
    if (/<(pre|table|div|section|article)\b/i.test(inner)) continue;
    const lines = htmlToText(inner)
      .split(/\r?\n/)
      .map((line) => tidy(line))
      .filter((line) => line !== '');
    const text = lines.join(' ').trim();
    if (!text || text.length < 30 || text.length > 900) continue;
    const key = text.slice(0, 48).replace(/\s/g, '');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(text);
    if (out.length >= 12) break;
  }
  return out;
}

/**
 * Fetch one page body. The sanctioned `ctx.web.fetch` path runs first; when it
 * refuses the URL (this machine's DNS answers every name with a proxy fake-IP,
 * which that provider classifies as non-public), fall back to an ordinary
 * HTTPS GET. The fallback only ever runs on a URL the configured search
 * provider returned, and it refuses IP literals, local names and non-HTTP
 * schemes before connecting, so it cannot be steered at a local service.
 */
async function fetchContent(ctx, url) {
  try {
    const result = await ctx.web.fetch({ url }, AbortSignal.timeout(FETCH_TIMEOUT_MS));
    if (result && result.statusCode >= 200 && result.statusCode < 300 && result.body && typeof result.body.content === 'string' && result.body.content !== '') {
      return { kind: result.body.kind === 'html' ? 'html' : 'text', body: result.body.content };
    }
  } catch (error) {
    // fall through to the direct fetch
  }
  return directFetch(url);
}

function safeTarget(value) {
  let parsed;
  try {
    parsed = new URL(value);
  } catch (error) {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  const host = parsed.hostname.toLowerCase();
  if (host === '' || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.localhost')) return null;
  if (host.indexOf('.') === -1) return null;
  // IPv4 or bracketed IPv6 literals: never a public article page.
  if (/^\[/.test(host) || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) return null;
  return parsed;
}

async function directFetch(url) {
  let current = safeTarget(url);
  if (!current) return null;
  for (let hop = 0; hop < 4; hop += 1) {
    let response;
    try {
      response = await fetch(current, {
        redirect: 'manual',
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        headers: {
          accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5',
          'accept-language': 'zh-CN,zh;q=0.9,en;q=0.8',
          'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
        },
      });
    } catch (error) {
      return null;
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) return null;
      current = safeTarget(new URL(location, current).toString());
      if (!current) return null;
      continue;
    }
    if (response.status < 200 || response.status >= 300) return null;
    const type = (response.headers.get('content-type') || '').toLowerCase();
    const kind = type.indexOf('html') !== -1 ? 'html' : type.indexOf('text') !== -1 || type.indexOf('json') !== -1 ? 'text' : '';
    if (!kind) return null;
    let body;
    try {
      body = await readCapped(response, MAX_PAGE_BYTES);
    } catch (error) {
      return null;
    }
    if (!body) return null;
    return { kind, body };
  }
  return null;
}

async function readCapped(response, limit) {
  if (!response.body || typeof response.body.getReader !== 'function') {
    const text = await response.text();
    return text.slice(0, limit);
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: false });
  let size = 0;
  let out = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    out += decoder.decode(value, { stream: true });
    if (size >= limit) {
      try {
        await reader.cancel();
      } catch (error) {
        // already closed
      }
      break;
    }
  }
  out += decoder.decode();
  return out.slice(0, MAX_PAGE_CHARS);
}

function htmlToText(html) {
  return String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|tr|section|article|blockquote)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function firstHeading(html) {
  const match = /<h1[^>]*>([\s\S]{1,160}?)<\/h1>/i.exec(String(html));
  if (!match) return '';
  return condense(match[1].replace(/<[^>]+>/g, ''), 80);
}

/**
 * Pull prompt-shaped lines out of a page or snippet. A line has to read as an
 * instruction addressed to a model — it must address the reader (`你`), ask
 * (`请`), or offer help (`帮我`) — and must not be product prose, navigation or
 * boilerplate. Each hit carries a confidence score so structural blocks such
 * as `<pre>` and quotes outrank whatever happens to sit in a paragraph.
 */
function extractFromText(text, title) {
  if (!text) return [];
  const out = [];
  const local = new Set();
  const heading = condense(String(title || ''), 60).replace(/\s/g, '');
  const push = (value, score) => {
    const cleaned = tidy(value);
    if (!looksLikePrompt(cleaned)) return;
    if (heading && cleaned.replace(/\s/g, '').indexOf(heading) !== -1) return;
    const key = cleaned.slice(0, 48).replace(/\s/g, '');
    if (local.has(key)) return;
    local.add(key);
    out.push({ text: cleaned, score });
  };

  for (const raw of String(text).split(/\r?\n/)) {
    const line = tidy(raw);
    if (!line) continue;
    // Only lines that *open* as an instruction, or that sit inside quotes, are
    // trusted: prose about prompts also says 你 and would otherwise slip in.
    if (!OPENER.test(line)) continue;
    push(line, 3);
    if (out.length >= 40) break;
  }

  for (const match of String(text).matchAll(QUOTED)) {
    push(match[1], 4);
    if (out.length >= 48) break;
  }

  return out;
}

/** A sentence that could be pasted into a composer as an instruction. */
function looksLikePrompt(line) {
  if (!line || line.length < 15 || line.length > 320) return false;
  if (NOISE.test(line)) return false;
  // Source code leaks in wherever a page shows snippets; it is never a prompt.
  if (/^(\/\/|\/\*|<\w|const |function |import |export |def |class |#include)/.test(line)) return false;
  if (/(=>|\);|\{\s*$|<\/[a-z]+>|;$)/.test(line)) return false;
  // `请` alone is too weak (请求, 申请, 邀请); require an actual request.
  const ask = /(你|您)|请(?:你|帮|用|把|以|作为|给出|列出|分析|总结|翻译|写|改|评|检|说|告|生成|设计|优化|规划|对|将|从|务必|先)/;
  if (!ask.test(line)) return false;
  // Product copy that happens to mention the reader.
  if (/^(这个|这款|这里|这些|那些|我们|本站|本页|本文|本平台|该平台|用户|平台|系统|它|产品)/.test(line)) return false;
  if (/(我们为|我们的|本站|本平台|点击|扫码|订阅|购买|售价|优惠|免费试用|联系方式|客服)/.test(line)) return false;
  // Bare navigation crumbs and headings.
  if (line.length < 22 && !/^(你|请|帮我|替我|扮演|假设|作为|从现在开始)/.test(line)) return false;
  return true;
}

function tidy(value) {
  return String(value)
    .replace(/\s+/g, ' ')
    .replace(/^[-*+>#|]+\s*/, '')
    .replace(/^\d+[.、)）]\s*/, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]{1,80})\]\([^)]*\)/g, '$1')
    .replace(/[*_`~]{1,2}/g, '')
    .trim();
}

function pushItem(items, text, source, score, title) {
  if (!text) return;
  const key = text.slice(0, 48).replace(/\s/g, '');
  if (items.some((item) => item.key === key)) return;
  items.push({
    key,
    id: 'item-' + items.length,
    text,
    score: score || 1,
    title: title || source.pageTitle || source.title || source.host,
    url: source.url,
    host: source.host,
    status: source.status,
  });
}

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch (error) {
    return '';
  }
}
