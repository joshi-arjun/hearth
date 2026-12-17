/* Hearth background: keeps the community lists fresh. No analytics, no tracking. */
if (typeof importScripts === "function" && typeof HEARTH_CONFIG === "undefined") importScripts("config.js");

const api = globalThis.browser || globalThis.chrome;
const CFG = globalThis.HEARTH_CONFIG || {};
const ALARM = "hearth-refresh-lists";

async function fetchJson(url) {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

async function loadLists(base) {
  const [creators, ai] = await Promise.all([
    fetchJson(`${base}/creators.json`),
    fetchJson(`${base}/ai-channels.json`)
  ]);
  if (!Array.isArray(creators.creators) || !Array.isArray(ai.channels)) throw new Error("bad list format");
  return { creators: creators.creators, aiChannels: ai.channels, updated: creators.updated || ai.updated || null };
}

async function refreshLists() {
  const { listUrl } = await api.storage.local.get("listUrl");
  const remote = (listUrl || CFG.LIST_URL || "").replace(/\/+$/, "");
  let lists = null, source = "bundled", error = null;
  if (remote) {
    try { lists = await loadLists(remote); source = remote; }
    catch (e) { error = String(e && e.message || e); }
  }
  if (!lists) lists = await loadLists(api.runtime.getURL("data").replace(/\/+$/, ""));
  const community = { ...lists, source, fetchedAt: new Date().toISOString(), error };
  await api.storage.local.set({ community });
  return community;
}

async function ensureDefaults() {
  const got = await api.storage.local.get(["trusted", "flagged", "stats"]);
  const init = {};
  if (!got.trusted) init.trusted = [];
  if (!got.flagged) init.flagged = [];
  if (!got.stats) init.stats = { day: new Date().toISOString().slice(0, 10), today: 0, total: 0 };
  if (Object.keys(init).length) await api.storage.local.set(init);
}

api.runtime.onInstalled.addListener(async () => {
  await ensureDefaults();
  await refreshLists().catch((e) => console.warn("[Hearth] list refresh failed", e));
  api.alarms.create(ALARM, { periodInMinutes: CFG.LIST_REFRESH_MINUTES || 360 });
});

api.runtime.onStartup.addListener(() => {
  refreshLists().catch((e) => console.warn("[Hearth] list refresh failed", e));
});

api.alarms.onAlarm.addListener((a) => {
  if (a.name === ALARM) refreshLists().catch((e) => console.warn("[Hearth] list refresh failed", e));
});

api.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg && msg.type === "hearth:refresh-lists") {
    refreshLists().then((c) => sendResponse({ ok: true, community: c }), (e) => sendResponse({ ok: false, error: String(e) }));
    return true; // async response
  }
  return false;
});
