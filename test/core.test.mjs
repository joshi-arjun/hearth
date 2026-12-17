import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const C = require("../extension/lib/core.js");

const S = (over = {}) => ({ ...C.DEFAULT_SETTINGS, ...over });
const FEED = { filtered: true };

test("parses channel links and user input", () => {
  assert.deepEqual(C.channelFromHref("/@SomeCreator"), { handle: "@somecreator" });
  assert.deepEqual(C.channelFromHref("https://www.youtube.com/@Some.Creator/videos"), { handle: "@some.creator" });
  assert.deepEqual(C.channelFromHref("/channel/UC1234567890123456789012"), { id: "UC1234567890123456789012" });
  assert.equal(C.channelFromHref("/watch?v=abc"), null);
  assert.deepEqual(C.parseChannelInput("UC1234567890123456789012"), { id: "UC1234567890123456789012" });
  assert.deepEqual(C.parseChannelInput("@Foo"), { handle: "@foo" });
  assert.deepEqual(C.parseChannelInput("Some Name"), { name: "Some Name" });
  assert.deepEqual(C.channelFromHref("/@caf%C3%A9"), { handle: "@café" });
});

test("extracts video ids from watch and shorts links", () => {
  assert.equal(C.videoIdFromHref("/watch?v=dQw4w9WgXcQ&t=1"), "dQw4w9WgXcQ");
  assert.equal(C.videoIdFromHref("/shorts/abcdefghijk"), "abcdefghijk");
  assert.equal(C.videoIdFromHref("/@x"), null);
});

test("self-tagged AI titles are detected conservatively", () => {
  for (const t of ["Epic battle #aiart", "Frank Sinatra - Toxic (AI Cover)", "Made with Sora: city at night", "AI-generated documentary", "#veo3 cats"]) {
    assert.ok(C.isSelfTaggedAI(t), t);
  }
  for (const t of ["Why AI art makes me sad", "I tested 5 AI tools", "Fixing my car", "Said the AI to the human", "Hawaii vlog"]) {
    assert.ok(!C.isSelfTaggedAI(t), t);
  }
});

test("precedence: trusted > flagged > verified > community AI > title", () => {
  const ch = { handle: "@dual" };
  const state = {
    trusted: [{ handle: "@dual" }], flagged: [{ handle: "@dual" }],
    community: { creators: [{ channelId: "UC1234567890123456789012", handle: "@human" }], aiChannels: [{ handle: "@dual" }, { handle: "@farm" }] }
  };
  let idx = C.buildIndexes(state);
  assert.deepEqual(C.classify(idx, S(), ch, ""), { kind: "human", reason: "trusted" });
  idx = C.buildIndexes({ ...state, trusted: [] });
  assert.deepEqual(C.classify(idx, S(), ch, ""), { kind: "ai", reason: "flagged" });
  assert.deepEqual(C.classify(idx, S(), { handle: "@HUMAN" }, "#aiart"), { kind: "human", reason: "verified" });
  assert.deepEqual(C.classify(idx, S(), { id: "UC1234567890123456789012" }, ""), { kind: "human", reason: "verified" });
  assert.deepEqual(C.classify(idx, S(), { handle: "@farm" }, ""), { kind: "ai", reason: "community" });
  assert.deepEqual(C.classify(idx, S({ useCommunityAiList: false }), { handle: "@farm" }, ""), { kind: "unknown", reason: null });
  assert.deepEqual(C.classify(idx, S(), { handle: "@nobody" }, "Song (AI Cover)"), { kind: "suspect", reason: "self-tagged" });
});

test("names only match tiles that have no link", () => {
  const idx = C.buildIndexes({ flagged: [{ handle: "@spacefactsai", name: "Space Facts" }], trusted: [], community: {} });
  assert.equal(C.classify(idx, S(), { name: "Space Facts" }, "").kind, "ai");            // sidebar tile, text only
  assert.equal(C.classify(idx, S(), { handle: "@realguy", name: "Space Facts" }, "").kind, "unknown"); // different channel, same name
});

test("decide: AI action, human-only mode, unfiltered pages, reveal", () => {
  const human = { kind: "human", reason: "verified" }, ai = { kind: "ai", reason: "flagged" };
  const unknown = { kind: "unknown", reason: null }, suspect = { kind: "suspect", reason: "self-tagged" };
  assert.deepEqual(C.decide(ai, S(), FEED), { action: "hide", badge: "ai" });
  assert.deepEqual(C.decide(ai, S({ aiAction: "blur" }), FEED), { action: "blur", badge: "ai" });
  assert.deepEqual(C.decide(ai, S({ aiAction: "label" }), FEED), { action: "show", badge: "ai" });
  assert.deepEqual(C.decide(unknown, S(), FEED), { action: "show", badge: null });
  assert.deepEqual(C.decide(suspect, S(), FEED), { action: "show", badge: "suspect" });
  assert.deepEqual(C.decide(unknown, S({ humanOnly: true }), FEED), { action: "hide", badge: null });
  assert.deepEqual(C.decide(unknown, S({ humanOnly: true, humanOnlyStyle: "dim" }), FEED), { action: "dim", badge: null });
  assert.deepEqual(C.decide(ai, S({ humanOnly: true, aiAction: "label" }), FEED), { action: "hide", badge: "ai" });
  assert.deepEqual(C.decide(human, S({ humanOnly: true }), FEED), { action: "show", badge: "human" });
  assert.deepEqual(C.decide(human, S({ showHumanBadges: false }), FEED), { action: "show", badge: null });
  assert.deepEqual(C.decide(ai, S(), { filtered: false }), { action: "show", badge: "ai" });
  assert.deepEqual(C.decide(ai, S(), FEED, true), { action: "show", badge: "ai" });
  assert.deepEqual(C.decide(ai, S({ enabled: false }), FEED), { action: "show", badge: null });
});

test("page rules: feeds filtered, channel pages and history left alone", () => {
  for (const p of ["/", "/results", "/watch", "/feed/subscriptions", "/feed/trending", "/shorts/abc"]) assert.ok(C.pageInfo(p).filtered, p);
  for (const p of ["/@someone", "/@someone/videos", "/channel/UC1", "/feed/history", "/feed/channels", "/playlist"]) assert.ok(!C.pageInfo(p).filtered, p);
  assert.ok(C.pageInfo("/feed/channels").isSubscriptionsList);
});

test("merge and remove channel refs without duplicates", () => {
  let { list, added } = C.mergeRefs([], [{ handle: "@A" }, { handle: "@a" }, { id: "UC1234567890123456789012", name: "X" }, { name: "Only Name" }]);
  assert.equal(added, 3);
  ({ list, added } = C.mergeRefs(list, [{ handle: "@a", name: "A" }, { name: "only name" }]));
  assert.equal(added, 0);
  list = C.removeRef(list, { handle: "@A" });
  assert.equal(list.length, 2);
  list = C.removeRef(list, { name: "Only Name" });
  assert.equal(list.length, 1);
  assert.equal(list[0].id, "UC1234567890123456789012");
});
