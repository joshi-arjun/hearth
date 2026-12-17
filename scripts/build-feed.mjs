#!/usr/bin/env node
// Builds site/feed.json: the latest uploads of every verified creator, from YouTube's public RSS feeds.
// No API key, no quota. Runs hourly in GitHub Actions (see .github/workflows/site.yml).
//
//   node scripts/build-feed.mjs                       # live: fetch from YouTube
//   node scripts/build-feed.mjs --fixtures test/fixtures/feeds --out /tmp/feed.json
import fs from "node:fs/promises";
import path from "node:path";
import { parseChannelFeed } from "./lib/rss.mjs";

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith("--")) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith("--") ? all[i + 1] : true]);
  return acc;
}, []));
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const CREATORS = path.resolve(ROOT, args.creators || "data/creators.json");
const OUT = path.resolve(ROOT, args.out || "site/feed.json");
const FIXTURES = args.fixtures ? path.resolve(ROOT, args.fixtures) : null;
const PER_CHANNEL = 12, MAX_AGE_DAYS = 120, MAX_VIDEOS = 1000, CONCURRENCY = 6;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchFeed(channelId) {
  if (FIXTURES) return fs.readFile(path.join(FIXTURES, `${channelId}.xml`), "utf8");
  const url = `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`;
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (compatible; HearthFeed/0.1)" }, signal: AbortSignal.timeout(15000) });
      if (res.ok) return await res.text();
      lastErr = new Error(`HTTP ${res.status}`);
      if (res.status === 404) break; // channel gone or id wrong: no point retrying
    } catch (e) { lastErr = e; }
    await sleep(1000 * (attempt + 1) ** 2);
  }
  throw lastErr;
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); }
  }));
  return out;
}

const registry = JSON.parse(await fs.readFile(CREATORS, "utf8"));
let previous = { videos: [] };
try { previous = JSON.parse(await fs.readFile(OUT, "utf8")); } catch { /* first run */ }

const cutoff = Date.now() - MAX_AGE_DAYS * 864e5;
const failures = [];
const results = await mapLimit(registry.creators, CONCURRENCY, async (c) => {
  try {
    const { channel, videos } = parseChannelFeed(await fetchFeed(c.channelId));
    const recent = videos.filter((v) => Date.parse(v.published) >= cutoff).slice(0, PER_CHANNEL);
    return { creator: c, name: c.name || channel.name, videos: recent, ok: true };
  } catch (e) {
    failures.push(`${c.channelId} (${c.name}): ${e.message}`);
    // Keep the last good copy so one bad hour never empties a creator's shelf.
    return { creator: c, name: c.name, videos: (previous.videos || []).filter((v) => v.channelId === c.channelId), ok: false };
  }
});

const videos = results.flatMap((r) => r.videos)
  .sort((a, b) => Date.parse(b.published) - Date.parse(a.published))
  .slice(0, MAX_VIDEOS);
const creators = results.map(({ creator: c, name, videos: vs, ok }) => ({
  channelId: c.channelId, handle: c.handle || null, name, tier: c.tier || "verified",
  categories: c.categories || [], url: c.handle ? `https://www.youtube.com/${c.handle}` : `https://www.youtube.com/channel/${c.channelId}`,
  latestAt: vs[0] ? vs[0].published : null, stale: !ok || undefined
}));

const feed = { generatedAt: new Date().toISOString(), creatorCount: creators.length, creators, videos };
await fs.mkdir(path.dirname(OUT), { recursive: true });
await fs.writeFile(OUT, JSON.stringify(feed));
console.log(`feed: ${videos.length} videos from ${creators.length} creators → ${path.relative(process.cwd(), OUT)}`);
if (failures.length) console.warn(`could not refresh ${failures.length} channel(s):\n  ${failures.join("\n  ")}`);
// Fail the build only if everything failed (YouTube outage or blocked runner), so the live site keeps its last good copy.
if (registry.creators.length && failures.length === registry.creators.length) process.exit(1);
