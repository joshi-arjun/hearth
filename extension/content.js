/* Hearth content script: runs on www.youtube.com.
 * Reads YouTube's DOM only (no network calls, no tracking) and hides / labels video tiles.
 */
(() => {
  "use strict";
  if (window.__hearthLoaded) return;
  window.__hearthLoaded = true;

  const api = globalThis.browser || globalThis.chrome;
  const C = globalThis.HearthCore;
  const CFG = globalThis.HEARTH_CONFIG || {};
  const BRAND = CFG.BRAND || "Hearth";
  const root = document.documentElement;

  // Every element YouTube uses for a single video / channel tile (2024–2026 layouts).
  const TILE_SELECTOR = [
    "ytd-rich-item-renderer",
    "ytd-video-renderer",
    "ytd-compact-video-renderer",
    "ytd-grid-video-renderer",
    "ytd-reel-item-renderer",
    "ytd-channel-renderer",
    "yt-lockup-view-model",
    "ytm-shorts-lockup-view-model",
    "ytm-shorts-lockup-view-model-v2"
  ].join(",");
  const VIDEO_LINK = 'a[href*="/watch?v="], a[href*="/shorts/"]';
  const CHANNEL_LINK = 'a[href^="/@"], a[href^="/channel/"], a[href*="youtube.com/@"], a[href*="youtube.com/channel/"]';
  const NOT_A_NAME = /\b(?:views?|watching|ago|subscribers?|videos?)\b|^\s*[\d.,]+\s*[KMB]?\s*$/i;

  const state = {
    settings: { ...C.DEFAULT_SETTINGS },
    trusted: [],
    flagged: [],
    community: { creators: [], aiChannels: [] }
  };
  let indexes = C.buildIndexes(state);
  let page = C.pageInfo(location.pathname);
  let lastPath = location.pathname;
  let gen = 0;                       // bumped whenever lists/settings/page change → forces re-render
  let ready = false;
  const tileState = new WeakMap();   // tile → { sig, info }
  const revealed = new Set();        // video keys the user chose to see anyway (this tab only)
  const counted = new Set();
  let pendingStats = 0, statsTimer = null;
  const autoImport = /[?&]hearth-import=1/.test(location.search);

  // ---------- storage ----------
  async function loadState() {
    try {
      const got = await api.storage.local.get(["settings", "trusted", "flagged", "community"]);
      state.settings = { ...C.DEFAULT_SETTINGS, ...(got.settings || {}) };
      state.trusted = got.trusted || [];
      state.flagged = got.flagged || [];
      state.community = got.community || { creators: [], aiChannels: [] };
    } catch (e) {
      console.warn(`[${BRAND}] could not read settings`, e);
    }
    indexes = C.buildIndexes(state);
    gen++;
    applyRootFlags();
  }

  async function update(key, fn) {
    const got = await api.storage.local.get(key);
    const next = fn(got[key]);
    await api.storage.local.set({ [key]: next });
    return next;
  }

  function bumpStats() {
    pendingStats++;
    if (statsTimer) return;
    statsTimer = setTimeout(async () => {
      statsTimer = null;
      const n = pendingStats; pendingStats = 0;
      const today = new Date().toISOString().slice(0, 10);
      try {
        await update("stats", (s) => {
          s = s || { day: today, today: 0, total: 0 };
          if (s.day !== today) { s.day = today; s.today = 0; }
          s.today += n; s.total += n;
          return s;
        });
      } catch (_) { /* extension reloaded */ }
    }, 2000);
  }

  function applyRootFlags() {
    const s = state.settings;
    root.toggleAttribute("data-hearth-noshorts", !!(s.enabled && s.hideShorts));
    root.toggleAttribute("data-hearth-on", !!s.enabled);
  }

  // ---------- small DOM helper (never uses innerHTML with page data) ----------
  function el(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      else if (k.startsWith("data-") || k === "title" || k === "type" || k === "role" || k.startsWith("aria-")) n.setAttribute(k, v);
      else n[k] = v;
    }
    for (const kid of kids) if (kid != null) n.append(kid);
    return n;
  }

  // ---------- reading a tile ----------
  function outerTile(node) {
    let t = node.closest ? node.closest(TILE_SELECTOR) : null;
    while (t && t.parentElement) {
      const up = t.parentElement.closest(TILE_SELECTOR);
      if (!up) break;
      t = up;
    }
    return t;
  }

  function cleanText(t) { return (t || "").replace(/\s+/g, " ").trim(); }

  function extractChannel(tile, videoLink) {
    let ref = null, linkText = null;
    for (const a of tile.querySelectorAll(CHANNEL_LINK)) {
      const r = C.channelFromHref(a.getAttribute("href"));
      if (!r) continue;
      if (!ref) ref = r;
      const t = cleanText(a.textContent);
      if (t && t.length < 80 && !NOT_A_NAME.test(t) && !linkText) linkText = t;
      if (ref && linkText) break;
    }
    // Most specific name elements first, then link text.
    const n = tile.querySelector("ytd-channel-name #text, #channel-name #text, #channel-title #text");
    let name = (n && cleanText(n.textContent)) || linkText;
    // New lockup layout (watch-page sidebar): the channel is plain text in the first metadata row.
    const isShort = videoLink && /\/shorts\//.test(videoLink.getAttribute("href") || "");
    if (!name && !isShort) {
      const m = tile.querySelector('[class*="metadata-row"] span');
      const t = m && cleanText(m.textContent);
      if (t && !NOT_A_NAME.test(t)) name = t;
    }
    if (!ref && !name) return null;
    return { ...(ref || {}), name: name || undefined };
  }

  function extractTitle(tile, link) {
    const t = tile.querySelector("#video-title, #video-title-link, h3 a, h3");
    let s = t ? (t.getAttribute("title") || t.textContent || "") : "";
    if (!s && link) s = link.getAttribute("title") || link.getAttribute("aria-label") || "";
    return s.replace(/\s+/g, " ").trim();
  }

  function readTile(tile) {
    const link = tile.querySelector(VIDEO_LINK);
    const videoId = link ? C.videoIdFromHref(link.getAttribute("href")) : null;
    const channel = extractChannel(tile, link);
    const title = extractTitle(tile, link);
    const chKey = channel ? (channel.id || channel.handle || channel.name) : "";
    return { link, videoId, channel, title, key: videoId || chKey || null, chKey };
  }

  // The box that exactly wraps the thumbnail: <ytd-thumbnail> in the classic layout, the link itself in
  // the newer lockup layout. Buttons inside a link are safe: our capture-phase handler cancels navigation.
  function thumbHost(tile, link) {
    if (!link) return tile;
    const parent = link.parentElement;
    if (parent && parent.matches("ytd-thumbnail") && tile.contains(parent)) return parent;
    return link;
  }

  // ---------- rendering a tile ----------
  const BADGE = {
    human: { text: "✓ Human", cls: "hearth-badge--human" },
    ai: { text: "AI", cls: "hearth-badge--ai" },
    suspect: { text: "AI-tagged", cls: "hearth-badge--suspect" }
  };
  const REASON = {
    trusted: "You trust this channel",
    verified: `Verified human creator (${BRAND})`,
    vouched: `Vouched for by the ${BRAND} community`,
    flagged: "You flagged this channel as AI-generated",
    community: `Reported as AI-generated by the ${BRAND} community`,
    "self-tagged": "The title says it was made with AI"
  };

  function processTile(tile) {
    if (!tile || !tile.isConnected) return;
    const info = readTile(tile);
    const sig = `${gen}|${info.key}|${info.chKey}|${info.title}`;
    const prev = tileState.get(tile);
    if (prev && prev.sig === sig) return;
    const verdict = C.classify(indexes, state.settings, info.channel, info.title);
    const decision = C.decide(verdict, state.settings, page, info.key && revealed.has(info.key));
    tileState.set(tile, { sig, info });
    render(tile, info, verdict, decision);
  }

  function render(tile, info, verdict, d) {
    const action = d.action === "show" ? null : d.action;
    if (tile.getAttribute("data-hearth-action") !== action) {
      if (action) tile.setAttribute("data-hearth-action", action);
      else tile.removeAttribute("data-hearth-action");
    }

    // Blur cover
    let cover = tile.querySelector(":scope > .hearth-cover");
    if (action === "blur") {
      if (!cover) {
        cover = el("div", { class: "hearth-cover hearth-ui" },
          el("div", { class: "hearth-cover__msg", text: "" }),
          el("button", { class: "hearth-btn hearth-reveal", type: "button", text: "Show anyway" }));
        tile.append(cover);
      }
      cover.firstChild.textContent = `Hidden by ${BRAND}: ${REASON[verdict.reason] || "flagged as AI"}`;
    } else if (cover) cover.remove();

    // Badge + flag button live on the thumbnail
    const host = thumbHost(tile, info.link);
    host.classList.add("hearth-anchor");
    let badge = host.querySelector(":scope > .hearth-badge");
    if (d.badge && state.settings.enabled) {
      const b = BADGE[d.badge];
      if (!badge) { badge = el("span", { class: "hearth-badge hearth-ui" }); host.append(badge); }
      badge.className = `hearth-badge hearth-ui ${b.cls}`;
      badge.textContent = b.text;
      badge.title = REASON[verdict.reason] || "";
    } else if (badge) badge.remove();

    let flag = host.querySelector(":scope > .hearth-flag");
    const canFlag = state.settings.enabled && state.settings.showFlagButton && info.channel && verdict.kind !== "ai";
    if (canFlag) {
      if (!flag) {
        flag = el("button", { class: "hearth-flag hearth-ui", type: "button", text: "⚑ Not human" });
        host.append(flag);
      }
      flag.title = `Flag ${C.channelLabel(info.channel)} as AI-generated (hides all its videos)`;
    } else if (flag) flag.remove();

    if (action && info.key && !counted.has(info.key)) { counted.add(info.key); bumpStats(); }
  }

  // ---------- scanning ----------
  const dirty = new Set();
  function flush() {
    if (!ready) return;
    for (const t of dirty) processTile(t);
    dirty.clear();
  }

  function fullScan() {
    if (!ready) return;
    if (location.pathname !== lastPath) onNavigate();
    for (const t of document.querySelectorAll(TILE_SELECTOR)) {
      const o = outerTile(t);
      if (o === t) processTile(t);
    }
    processWatch();
    processSubscriptionsPage();
  }

  const observer = new MutationObserver((records) => {
    for (const r of records) {
      const t = r.target.nodeType === 1 ? r.target : r.target.parentElement;
      if (!t || (t.closest && t.closest(".hearth-ui"))) continue;
      const tile = outerTile(t);
      if (tile) dirty.add(tile);
      if (r.type === "childList") {
        for (const n of r.addedNodes) {
          if (n.nodeType !== 1 || n.classList.contains("hearth-ui")) continue;
          if (n.matches(TILE_SELECTOR)) dirty.add(outerTile(n));
          else if (n.firstElementChild) for (const x of n.querySelectorAll(TILE_SELECTOR)) dirty.add(outerTile(x));
        }
      }
    }
    flush(); // synchronous: runs before the browser paints, so hidden tiles never flash
  });

  function onNavigate() {
    lastPath = location.pathname;
    page = C.pageInfo(location.pathname);
    gen++;
    lastWatchSig = "";
    fullScan();
  }

  // ---------- flagging / trusting ----------
  let toastTimer = null;
  let toastAction = null;
  function toast(message, actionLabel, onAction) {
    let t = document.getElementById("hearth-toast");
    if (!t) {
      t = el("div", { id: "hearth-toast", class: "hearth-toast hearth-ui", role: "status" });
      document.body.append(t);
    }
    t.replaceChildren(el("span", { text: message }));
    toastAction = onAction || null;
    if (actionLabel) t.append(el("button", { class: "hearth-btn", type: "button", "data-hearth-act": "toast", text: actionLabel }));
    t.classList.add("hearth-toast--show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("hearth-toast--show"), 6000);
  }

  async function flagChannel(channel) {
    const before = { trusted: state.trusted, flagged: state.flagged };
    await api.storage.local.set({
      flagged: C.mergeRefs(state.flagged, [{ ...channel, source: "manual" }]).list,
      trusted: C.removeRef(state.trusted, channel)
    });
    toast(`Flagged ${C.channelLabel(channel)}. You won't see its videos.`, "Undo", () =>
      api.storage.local.set({ flagged: before.flagged, trusted: before.trusted }));
  }

  async function trustChannel(channel) {
    await api.storage.local.set({
      trusted: C.mergeRefs(state.trusted, [{ ...channel, source: "manual" }]).list,
      flagged: C.removeRef(state.flagged, channel)
    });
    toast(`You trust ${C.channelLabel(channel)}. It will always be shown.`);
  }

  async function unflagChannel(channel) {
    await api.storage.local.set({ flagged: C.removeRef(state.flagged, channel) });
    toast(`Removed ${C.channelLabel(channel)} from your flagged channels.`);
  }

  // Capture-phase so YouTube's own click handlers (navigation, hover previews) never see our clicks.
  function onPointer(e) {
    const t = e.target.closest && e.target.closest(".hearth-ui button, .hearth-ui");
    if (!t) return;
    if (e.type !== "click") { e.stopPropagation(); return; }
    const btn = e.target.closest("button");
    if (!btn) { e.stopPropagation(); return; }
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    handleButton(btn).catch((err) => console.warn(`[${BRAND}]`, err));
  }
  ["click", "mousedown", "pointerdown", "mouseup", "pointerup"].forEach((type) =>
    window.addEventListener(type, onPointer, true));

  async function handleButton(btn) {
    if (btn.classList.contains("hearth-flag")) {
      const tile = outerTile(btn);
      const info = tile && tileState.get(tile) && tileState.get(tile).info;
      if (info && info.channel) await flagChannel(info.channel);
    } else if (btn.classList.contains("hearth-reveal")) {
      const tile = outerTile(btn);
      const info = tile && tileState.get(tile) && tileState.get(tile).info;
      if (info && info.key) { revealed.add(info.key); gen++; fullScan(); }
    } else if (btn.dataset.hearthAct) {
      const act = btn.dataset.hearthAct;
      const ch = watchChannel;
      if (act === "trust" && ch) await trustChannel(ch);
      if (act === "flag" && ch) await flagChannel(ch);
      if (act === "unflag" && ch) await unflagChannel(ch);
      if (act === "watch-anyway") { revealedVideos.add(currentVideoId()); lastWatchSig = ""; processWatch(); }
      if (act === "go-back") history.back();
      if (act === "toast") {
        const t = document.getElementById("hearth-toast");
        if (t) t.classList.remove("hearth-toast--show");
        const fn = toastAction; toastAction = null;
        if (fn) await fn();
      }
      if (act === "import-subs") importSubscriptions();
      if (act === "close-panel") { subsPanelDismissed = true; const p = document.getElementById("hearth-subs"); if (p) p.remove(); }
    }
  }

  // ---------- watch & shorts pages ----------
  let lastWatchSig = "";
  let watchChannel = null;
  let blockingVideo = null;
  const revealedVideos = new Set();

  function currentVideoId() {
    if (page.isWatch) return new URLSearchParams(location.search).get("v");
    if (page.isShorts) return location.pathname.split("/")[2] || null;
    return null;
  }

  function watchOwner() {
    if (page.isWatch) {
      const a = document.querySelector(
        "ytd-watch-metadata ytd-video-owner-renderer ytd-channel-name a, ytd-watch-metadata ytd-video-owner-renderer a[href^='/@'], ytd-watch-metadata ytd-video-owner-renderer a[href^='/channel/'], #owner ytd-channel-name a");
      return { link: a, mount: document.querySelector("ytd-watch-metadata #owner"), player: document.querySelector("#movie_player") };
    }
    const reel = document.querySelector("ytd-reel-video-renderer[is-active]") || document.querySelector("ytd-shorts");
    const a = reel && reel.querySelector("yt-reel-channel-bar-view-model a[href^='/@'], ytd-reel-player-header-renderer a[href^='/@'], ytd-channel-name a, a[href^='/@']");
    return { link: a, mount: null, player: reel && (reel.querySelector("#player-container, #shorts-player, .player-container") || reel) };
  }

  function hasSyntheticDisclosure() {
    const meta = document.querySelector("ytd-watch-metadata");
    return !!(meta && /altered or synthetic content/i.test(meta.textContent || ""));
  }

  function processWatch() {
    if (!(page.isWatch || page.isShorts)) { clearWatchUI(); return; }
    const vid = currentVideoId();
    const { link, mount, player } = watchOwner();
    const ref = link && C.channelFromHref(link.getAttribute("href"));
    if (!ref) return;
    const nameEl = document.querySelector(page.isWatch
      ? "ytd-watch-metadata ytd-channel-name #text, #owner ytd-channel-name #text"
      : "ytd-reel-video-renderer[is-active] ytd-channel-name #text");
    const channel = { ...ref, name: cleanText((nameEl || link).textContent) || undefined };
    const title = ((document.querySelector("ytd-watch-metadata h1") || {}).textContent || "").trim();
    const verdict = C.classify(indexes, state.settings, channel, title);
    const disclosed = page.isWatch && hasSyntheticDisclosure();
    const sig = [gen, vid, channel.id || channel.handle, verdict.kind, verdict.reason, disclosed, !!mount, !!player].join("|");
    if (sig === lastWatchSig) return;
    lastWatchSig = sig;
    watchChannel = channel;

    const s = state.settings;
    renderWatchChip(s.enabled ? mount : null, channel, verdict, disclosed);
    const block = s.enabled && s.watchWarning && verdict.kind === "ai" && !revealedVideos.has(vid);
    if (block && player) showInterstitial(player, channel, verdict, vid);
    else hideInterstitial();
  }

  function renderWatchChip(mount, channel, verdict, disclosed) {
    let chip = document.getElementById("hearth-chip");
    if (!mount) { if (chip) chip.remove(); return; }
    if (!chip) chip = el("div", { id: "hearth-chip", class: "hearth-chip hearth-ui" });
    const kids = [el("span", { class: "hearth-chip__brand", text: BRAND })];
    if (verdict.kind === "human") {
      kids.push(el("span", { class: "hearth-pill hearth-pill--human", title: REASON[verdict.reason], text: "✓ Human" }));
      if (verdict.reason === "trusted") kids.push(el("button", { class: "hearth-btn hearth-btn--ghost", type: "button", "data-hearth-act": "flag", text: "Flag as AI" }));
    } else if (verdict.kind === "ai") {
      kids.push(el("span", { class: "hearth-pill hearth-pill--ai", title: REASON[verdict.reason], text: verdict.reason === "flagged" ? "⚑ You flagged this channel" : "⚑ Community: AI" }));
      kids.push(el("button", { class: "hearth-btn hearth-btn--ghost", type: "button", "data-hearth-act": verdict.reason === "flagged" ? "unflag" : "trust", text: verdict.reason === "flagged" ? "Unflag" : "It's human: trust" }));
    } else {
      kids.push(el("button", { class: "hearth-btn hearth-btn--ghost", type: "button", "data-hearth-act": "trust", title: "Always show this channel", text: "✓ Trust" }));
      kids.push(el("button", { class: "hearth-btn hearth-btn--ghost", type: "button", "data-hearth-act": "flag", title: "Hide this channel everywhere", text: "⚑ Not human" }));
    }
    if (disclosed) kids.push(el("span", { class: "hearth-pill hearth-pill--suspect", title: "The creator disclosed altered or synthetic content to YouTube", text: "YouTube label: altered/synthetic" }));
    chip.replaceChildren(...kids);
    if (chip.parentElement !== mount) mount.append(chip);
  }

  function showInterstitial(player, channel, verdict, vid) {
    blockingVideo = vid;
    let ov = document.getElementById("hearth-interstitial");
    if (!ov) ov = el("div", { id: "hearth-interstitial", class: "hearth-interstitial hearth-ui", role: "dialog", "aria-label": `${BRAND} warning` });
    ov.replaceChildren(
      el("div", { class: "hearth-interstitial__card" },
        el("div", { class: "hearth-interstitial__kicker", text: BRAND }),
        el("div", { class: "hearth-interstitial__title", text: `${C.channelLabel(channel)} is flagged as AI-generated` }),
        el("div", { class: "hearth-interstitial__why", text: REASON[verdict.reason] || "" }),
        el("div", { class: "hearth-interstitial__actions" },
          el("button", { class: "hearth-btn", type: "button", "data-hearth-act": "go-back", text: "Go back" }),
          el("button", { class: "hearth-btn hearth-btn--ghost", type: "button", "data-hearth-act": "watch-anyway", text: "Watch anyway" }),
          verdict.reason === "flagged"
            ? el("button", { class: "hearth-btn hearth-btn--ghost", type: "button", "data-hearth-act": "unflag", text: "Unflag channel" })
            : null)));
    if (ov.parentElement !== player) player.append(ov);
    for (const v of document.querySelectorAll("video")) v.pause();
  }

  function hideInterstitial() {
    blockingVideo = null;
    const ov = document.getElementById("hearth-interstitial");
    if (ov) ov.remove();
  }

  function clearWatchUI() {
    hideInterstitial();
    const chip = document.getElementById("hearth-chip");
    if (chip) chip.remove();
    lastWatchSig = "";
    watchChannel = null;
  }

  // YouTube autoplays; keep a flagged video paused while the warning is up.
  document.addEventListener("play", (e) => {
    if (blockingVideo && blockingVideo === currentVideoId() && e.target && e.target.tagName === "VIDEO") e.target.pause();
  }, true);

  // ---------- subscriptions import (/feed/channels) ----------
  let subsPanelDismissed = false;
  let importing = false;

  function processSubscriptionsPage() {
    const panel = document.getElementById("hearth-subs");
    if (!page.isSubscriptionsList || subsPanelDismissed || !state.settings.enabled) { if (panel && !importing) panel.remove(); return; }
    if (panel || !document.body) return;
    const p = el("div", { id: "hearth-subs", class: "hearth-panel hearth-ui" },
      el("div", { class: "hearth-panel__title", text: `${BRAND}: trust your subscriptions` }),
      el("div", { class: "hearth-panel__body", text: "Human-only mode will always show channels you trust. Import everyone you subscribe to in one click." }),
      el("div", { class: "hearth-panel__actions" },
        el("button", { class: "hearth-btn", type: "button", "data-hearth-act": "import-subs", text: "Import subscriptions" }),
        el("button", { class: "hearth-btn hearth-btn--ghost", type: "button", "data-hearth-act": "close-panel", text: "Not now" })));
    document.body.append(p);
    if (autoImport) importSubscriptions();
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function importSubscriptions() {
    if (importing) return;
    importing = true;
    const body = document.querySelector("#hearth-subs .hearth-panel__body");
    const say = (t) => { if (body) body.textContent = t; };
    try {
      let last = -1, stable = 0;
      for (let i = 0; i < 200 && stable < 4; i++) {
        const n = document.querySelectorAll("ytd-channel-renderer").length;
        say(`Loading your subscriptions… ${n} found`);
        if (n === last) stable++; else { stable = 0; last = n; }
        window.scrollTo(0, document.documentElement.scrollHeight);
        await sleep(700);
      }
      const refs = [];
      for (const r of document.querySelectorAll("ytd-channel-renderer")) {
        const ch = extractChannel(r, null);
        if (ch) refs.push({ ...ch, source: "subscription" });
      }
      const got = await api.storage.local.get("trusted");
      const { list, added } = C.mergeRefs(got.trusted || [], refs);
      await api.storage.local.set({ trusted: list });
      window.scrollTo(0, 0);
      say(`Done: ${added} new channels trusted (${refs.length} subscriptions found). Human-only mode will always show them.`);
      toast(`Trusted ${added} channels from your subscriptions.`);
    } catch (e) {
      say("Import failed. Reload the page and try again.");
      console.warn(`[${BRAND}]`, e);
    } finally {
      importing = false;
    }
  }

  // ---------- boot ----------
  api.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (!("settings" in changes || "trusted" in changes || "flagged" in changes || "community" in changes)) return;
    loadState().then(fullScan);
  });

  loadState().then(() => {
    const start = () => {
      ready = true;
      observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["href"] });
      fullScan();
      setInterval(fullScan, 1500);
    };
    if (document.body) start(); else document.addEventListener("DOMContentLoaded", start, { once: true });
  });
  document.addEventListener("yt-navigate-finish", onNavigate);
  window.addEventListener("popstate", () => setTimeout(onNavigate, 0));
})();
