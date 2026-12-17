#!/usr/bin/env node
// Validates data/creators.json and data/ai-channels.json. Runs on every pull request.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
const CATEGORIES = new Set(["art", "books", "comedy", "diy", "education", "fashion", "film", "fitness", "food", "gaming",
  "history", "kids", "music", "nature", "news", "other", "science", "sports", "tech", "travel", "vlog"]);
const ID = /^UC[\w-]{22}$/, HANDLE = /^@[^\s/?#@]{3,100}$/, DATE = /^\d{4}-\d{2}-\d{2}$/, URL_RE = /^https:\/\/\S+$/;
const errors = [];
const err = (file, i, msg) => errors.push(`${file} #${i}: ${msg}`);

const creators = read("data/creators.json");
const ai = read("data/ai-channels.json");
if (creators.schema !== 1 || !Array.isArray(creators.creators)) errors.push("data/creators.json: expected { schema: 1, creators: [] }");
if (ai.schema !== 1 || !Array.isArray(ai.channels)) errors.push("data/ai-channels.json: expected { schema: 1, channels: [] }");

const seen = new Map();
(creators.creators || []).forEach((c, i) => {
  const f = "creators";
  if (!ID.test(c.channelId || "")) err(f, i, `channelId must look like UC + 22 characters (got ${c.channelId})`);
  if (c.handle && !HANDLE.test(c.handle)) err(f, i, `bad handle ${c.handle}`);
  if (c.handle && c.handle !== c.handle.toLowerCase()) err(f, i, `handle must be lowercase (${c.handle})`);
  if (!c.name || !String(c.name).trim()) err(f, i, "name is required");
  if (!["verified", "vouched"].includes(c.tier)) err(f, i, `tier must be "verified" or "vouched"`);
  if (!Array.isArray(c.categories) || !c.categories.length) err(f, i, "at least one category is required");
  for (const cat of c.categories || []) if (!CATEGORIES.has(cat)) err(f, i, `unknown category "${cat}" (allowed: ${[...CATEGORIES].join(", ")})`);
  if (!DATE.test(c.verifiedAt || "")) err(f, i, "verifiedAt must be YYYY-MM-DD");
  if (!URL_RE.test(c.evidence || "")) err(f, i, "evidence must link to the public verification issue");
  for (const k of [c.channelId, c.handle].filter(Boolean)) {
    if (seen.has(k)) err(f, i, `duplicate of ${seen.get(k)}`);
    seen.set(k, `creators #${i}`);
  }
});
(ai.channels || []).forEach((c, i) => {
  const f = "ai-channels";
  if (!c.channelId && !c.handle) err(f, i, "channelId or handle is required");
  if (c.channelId && !ID.test(c.channelId)) err(f, i, `bad channelId ${c.channelId}`);
  if (c.handle && (!HANDLE.test(c.handle) || c.handle !== c.handle.toLowerCase())) err(f, i, `handle must be a lowercase @handle (${c.handle})`);
  if (!c.reason) err(f, i, "reason is required");
  if (!URL_RE.test(c.evidence || "")) err(f, i, "evidence must link to the public report issue");
  if (!DATE.test(c.addedAt || "")) err(f, i, "addedAt must be YYYY-MM-DD");
  for (const k of [c.channelId, c.handle].filter(Boolean)) {
    if (seen.has(k)) err(f, i, `also listed as ${seen.get(k)}: a channel cannot be both human and AI`);
    seen.set(k, `ai-channels #${i}`);
  }
});

if (errors.length) { console.error(`✗ ${errors.length} problem(s):\n  ${errors.join("\n  ")}`); process.exit(1); }
console.log(`✓ data valid: ${creators.creators.length} creators, ${ai.channels.length} AI channels`);
