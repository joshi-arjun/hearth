/* Hearth core: pure logic shared by the content script, the popup and the tests.
 * No DOM access here, so it can be unit-tested in Node.
 */
(function (root) {
  "use strict";

  const DEFAULT_SETTINGS = Object.freeze({
    enabled: true,
    humanOnly: false,          // whitelist mode: only show trusted + verified human channels
    humanOnlyStyle: "hide",    // "hide" | "dim"
    aiAction: "hide",          // what to do with channels flagged as AI: "hide" | "blur" | "label"
    useCommunityAiList: true,
    labelSelfTagged: true,     // label titles that declare themselves AI-made (#aiart, "AI cover", ...)
    showHumanBadges: true,
    showFlagButton: true,
    watchWarning: true,
    hideShorts: false
  });

  // Titles that *declare* AI generation. Deliberately conservative: only used for a label, never to hide.
  const SELF_TAGGED_PATTERNS = [
    /#(?:ai|aiart|aiartwork|aigenerated|aivideo|aimusic|aisong|aicover|aianimation|aifilm|sora|sora2|veo|veo3|midjourney|suno|udio|klingai|runwayml|hailuo)\b/i,
    /\bai[- ]generated\b/i,
    /\bmade (?:with|using|by) (?:ai|sora|veo ?\d?|midjourney|suno|udio|runway|kling|hailuo)\b/i,
    /\bai (?:cover|song|music video|slideshow|voice ?over)\b/i
  ];

  const CHANNEL_ID_RE = /^UC[\w-]{22}$/;

  function normHandle(h) {
    if (!h) return null;
    let s = String(h).trim();
    try { s = decodeURIComponent(s); } catch (_) { /* keep as is */ }
    s = s.replace(/^https?:\/\/(?:www\.|m\.)?youtube\.com\//i, "").replace(/^\/+/, "");
    s = s.split(/[/?#]/)[0];
    if (!s) return null;
    if (!s.startsWith("@")) s = "@" + s;
    return s.toLowerCase();
  }

  function normName(n) {
    if (!n) return null;
    const s = String(n).replace(/\s+/g, " ").trim().toLowerCase();
    return s || null;
  }

  /** Parse a channel reference out of an href ("/@handle", "/channel/UC…", full URLs). */
  function channelFromHref(href) {
    if (!href) return null;
    const path = String(href).replace(/^https?:\/\/(?:www\.|m\.)?youtube\.com/i, "");
    let m = path.match(/^\/(@[^/?#]+)/);
    if (m) return { handle: normHandle(m[1]) };
    m = path.match(/^\/channel\/(UC[\w-]{22})/);
    if (m) return { id: m[1] };
    return null;
  }

  /** Parse what a user typed (URL, @handle, channel id, or plain name). */
  function parseChannelInput(text) {
    const t = String(text || "").trim();
    if (!t) return null;
    if (CHANNEL_ID_RE.test(t)) return { id: t };
    const fromUrl = channelFromHref(t);
    if (fromUrl) return fromUrl;
    if (t.startsWith("@") && !/\s/.test(t)) return { handle: normHandle(t) };
    return { name: t };
  }

  function videoIdFromHref(href) {
    if (!href) return null;
    let m = String(href).match(/[?&]v=([\w-]{11})/);
    if (m) return m[1];
    m = String(href).match(/\/shorts\/([\w-]{11})/);
    return m ? m[1] : null;
  }

  function isSelfTaggedAI(title) {
    if (!title) return false;
    return SELF_TAGGED_PATTERNS.some((re) => re.test(title));
  }

  /** Build a fast lookup from a list of channel refs ({id, handle, name}). */
  function makeIndex(list) {
    const ids = new Map(), handles = new Map(), names = new Map();
    for (const item of list || []) {
      if (!item) continue;
      const id = item.id || item.channelId;
      if (id) ids.set(id, item);
      const h = normHandle(item.handle);
      if (h) handles.set(h, item);
      const n = normName(item.name);
      if (n && !names.has(n)) names.set(n, item);
    }
    return { ids, handles, names, size: (list || []).length };
  }

  function lookup(index, ch) {
    if (!index || !ch) return null;
    if (ch.id && index.ids.has(ch.id)) return index.ids.get(ch.id);
    const h = normHandle(ch.handle);
    if (h && index.handles.has(h)) return index.handles.get(h);
    // Display names are only a fallback for tiles that carry no link to the channel
    // (YouTube's sidebar shows plain text), so a handle mismatch never falls through to a name match.
    const n = normName(ch.name);
    if (!ch.id && !h && n && index.names.has(n)) return index.names.get(n);
    return null;
  }

  /** Build all indexes once from stored state. */
  function buildIndexes(state) {
    const community = state.community || {};
    return {
      trusted: makeIndex(state.trusted),
      flagged: makeIndex(state.flagged),
      humans: makeIndex((community.creators || []).map((c) => ({ ...c, id: c.channelId }))),
      ai: makeIndex((community.aiChannels || []).map((c) => ({ ...c, id: c.channelId })))
    };
  }

  /**
   * Classify a channel. Precedence (first match wins):
   *   your trusted list > your flagged list > community verified humans > community AI list > self-tagged title.
   */
  function classify(indexes, settings, channel, title) {
    const s = settings || DEFAULT_SETTINGS;
    if (channel) {
      if (lookup(indexes.trusted, channel)) return { kind: "human", reason: "trusted" };
      if (lookup(indexes.flagged, channel)) return { kind: "ai", reason: "flagged" };
      const h = lookup(indexes.humans, channel);
      if (h) return { kind: "human", reason: h.tier === "vouched" ? "vouched" : "verified" };
      if (s.useCommunityAiList && lookup(indexes.ai, channel)) return { kind: "ai", reason: "community" };
    }
    if (isSelfTaggedAI(title)) return { kind: "suspect", reason: "self-tagged" };
    return { kind: "unknown", reason: null };
  }

  /**
   * Decide what to do with a tile.
   * page: { filtered: boolean } — false on pages the user navigated to on purpose (channel pages, history).
   * Returns { action: "show"|"hide"|"blur"|"dim", badge: "human"|"ai"|"suspect"|null }
   */
  function decide(verdict, settings, page, revealed) {
    const s = settings || DEFAULT_SETTINGS;
    if (!s.enabled) return { action: "show", badge: null };
    let badge = null;
    if (verdict.kind === "human" && s.showHumanBadges) badge = "human";
    if (verdict.kind === "ai") badge = "ai";
    if (verdict.kind === "suspect" && s.labelSelfTagged) badge = "suspect";

    if (!page || !page.filtered || revealed) return { action: "show", badge };

    if (verdict.kind === "ai" && s.aiAction !== "label") return { action: s.aiAction, badge };
    if (s.humanOnly && verdict.kind !== "human") {
      return { action: s.humanOnlyStyle === "dim" ? "dim" : "hide", badge };
    }
    return { action: "show", badge };
  }

  /** Which YouTube pages get filtered. Channel pages, history, playlists etc. are left alone. */
  function pageInfo(pathname) {
    const p = pathname || "/";
    const unfiltered = /^\/(?:@|channel\/|c\/|user\/|playlist|feed\/(?:channels|history|library|playlists|you)|account|premium)/;
    return {
      filtered: !unfiltered.test(p),
      isWatch: p.startsWith("/watch"),
      isShorts: p.startsWith("/shorts/"),
      isSubscriptionsList: p.startsWith("/feed/channels")
    };
  }

  /** Merge new channel refs into a list without duplicates (by id, handle, then name). */
  function mergeRefs(list, additions) {
    const out = (list || []).slice();
    const idx = makeIndex(out);
    let added = 0;
    for (const a of additions || []) {
      if (!a || (!a.id && !a.handle && !a.name)) continue;
      if (lookup(idx, a)) continue;
      const ref = {
        id: a.id || undefined,
        handle: normHandle(a.handle) || undefined,
        name: a.name ? String(a.name).trim() : undefined,
        addedAt: a.addedAt || new Date().toISOString().slice(0, 10),
        source: a.source || "manual"
      };
      out.push(ref);
      if (ref.id) idx.ids.set(ref.id, ref);
      if (ref.handle) idx.handles.set(ref.handle, ref);
      if (ref.name) idx.names.set(normName(ref.name), ref);
      added++;
    }
    return { list: out, added };
  }

  /** Remove every entry that matches the given channel. */
  function removeRef(list, ch) {
    const h = normHandle(ch && ch.handle);
    const n = normName(ch && ch.name);
    const byNameOnly = !(ch && ch.id) && !h;
    return (list || []).filter((r) => {
      if (ch.id && r.id === ch.id) return false;
      if (h && normHandle(r.handle) === h) return false;
      if (n && normName(r.name) === n && (byNameOnly || (!r.id && !r.handle))) return false;
      return true;
    });
  }

  function channelLabel(ch) {
    if (!ch) return "this channel";
    return ch.name || ch.handle || ch.id || "this channel";
  }

  const api = {
    DEFAULT_SETTINGS, SELF_TAGGED_PATTERNS, CHANNEL_ID_RE,
    normHandle, normName, channelFromHref, parseChannelInput, videoIdFromHref, isSelfTaggedAI,
    makeIndex, lookup, buildIndexes, classify, decide, pageInfo, mergeRefs, removeRef, channelLabel
  };
  root.HearthCore = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
