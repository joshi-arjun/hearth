// End-to-end test: loads the real extension into Chromium and drives mock YouTube pages.
// Run: node test/e2e/extension.e2e.mjs [screenshotDir]
import { createRequire } from "node:module";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { homePage, watchPage, channelsPage, lockupTile } from "./mock-youtube.mjs";

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require("playwright"); } catch { playwright = require("/opt/node-tools/node_modules/playwright"); }
const { chromium } = playwright;

const here = path.dirname(fileURLToPath(import.meta.url));
const EXT = path.resolve(here, "../../extension");
const SHOTS = process.argv[2] || null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

let passed = 0, failed = 0;
function check(cond, name) {
  if (cond) { passed++; console.log(`  ✓ ${name}`); }
  else { failed++; console.log(`  ✗ ${name}`); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const COMMUNITY = {
  creators: [{ channelId: "UCaaaaaaaaaaaaaaaaaaaaaa", handle: "@verifiedhuman", name: "Verified Human", tier: "verified", categories: ["music"] }],
  aiChannels: [{ handle: "@slopfarm", name: "Slop Farm", reason: "test" }],
  source: "test", fetchedAt: new Date().toISOString()
};

const userDir = fs.mkdtempSync(path.join(os.tmpdir(), "hearth-e2e-"));
const context = await chromium.launchPersistentContext(userDir, {
  channel: "chromium",
  headless: true,
  viewport: { width: 1280, height: 900 },
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`]
});

await context.route((url) => url.protocol === "http:" || url.protocol === "https:", (route) => {
  const url = new URL(route.request().url());
  if (url.hostname !== "www.youtube.com") return route.abort();
  const p = url.pathname;
  let body;
  if (p === "/") body = homePage();
  else if (p === "/watch") {
    const v = url.searchParams.get("v");
    body = v === "flagged0001" ? watchPage(v, "@SlopFarm", "Slop Farm") : watchPage(v, "@CandidCreator", "Candid Creator", { disclosed: true });
  } else if (p === "/feed/channels") body = channelsPage();
  else body = "<!DOCTYPE html><html><body>not mocked</body></html>";
  return route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body });
});

let [sw] = context.serviceWorkers();
if (!sw) sw = await context.waitForEvent("serviceworker");
const extId = sw.url().split("/")[2];

// Wait for onInstalled to write the bundled lists, then seed test data.
for (let i = 0; i < 50; i++) {
  const ready = await sw.evaluate(async () => !!(await chrome.storage.local.get("community")).community);
  if (ready) break;
  await sleep(100);
}
const setStorage = (obj) => sw.evaluate((o) => chrome.storage.local.set(o), obj);
const getStorage = (keys) => sw.evaluate((k) => chrome.storage.local.get(k), keys);
await setStorage({ community: COMMUNITY, trusted: [{ handle: "@mysubscription", name: "My Subscription" }], flagged: [] });

const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errors.push(m.text()); });

const tile = (vid) => page.locator(`[data-test="${vid}"]`);
const action = (vid) => tile(vid).getAttribute("data-hearth-action");
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`) }); };

console.log("Home feed, default settings");
await page.goto("https://www.youtube.com/");
await page.waitForSelector(".hearth-badge");
check(await tile("slopfarm001").isHidden(), "community-listed AI channel is hidden");
check((await tile("human000001").locator(".hearth-badge").textContent()) === "✓ Human", "verified creator gets a ✓ Human badge");
check((await tile("trustme0001").locator(".hearth-badge").textContent()) === "✓ Human", "trusted channel gets a ✓ Human badge");
check((await tile("selftag0001").locator(".hearth-badge").textContent()) === "AI-tagged", "self-declared AI title is labeled, not hidden");
check(await tile("selftag0001").isVisible(), "self-tagged video stays visible");
check(await tile("unknown0001").isVisible(), "unknown channel visible by default");
check(await tile("short000001").isVisible(), "shorts visible by default");
await shot("01-home-default");

console.log("Flag a channel from its thumbnail, then undo");
await tile("unknown0001").locator(".hearth-anchor").first().hover();
const flagBtn = tile("unknown0001").locator(".hearth-flag");
check(await flagBtn.isVisible(), "“Not human” button appears on hover");
await shot("02-flag-hover");
await flagBtn.click();
await page.waitForFunction(() => document.querySelector('[data-test="unknown0001"]').getAttribute("data-hearth-action") === "hide");
check(page.url() === "https://www.youtube.com/", "clicking the flag button does not navigate to the video");
check((await getStorage("flagged")).flagged.some((r) => r.handle === "@someonenew"), "channel saved to flagged list");
check(await page.locator("#hearth-toast.hearth-toast--show").isVisible(), "toast with Undo is shown");
await shot("03-flagged-toast");
await page.locator('#hearth-toast [data-hearth-act="toast"]').click();
await page.waitForFunction(() => !document.querySelector('[data-test="unknown0001"]').hasAttribute("data-hearth-action"));
check((await getStorage("flagged")).flagged.length === 0, "Undo removes the flag");

console.log("Blur mode");
await setStorage({ settings: { aiAction: "blur" } });
await page.waitForFunction(() => document.querySelector('[data-test="slopfarm001"]').getAttribute("data-hearth-action") === "blur");
check(await tile("slopfarm001").locator(".hearth-cover").isVisible(), "blurred tile shows a cover with an explanation");
await shot("04-blur");
await tile("slopfarm001").locator(".hearth-reveal").click();
await page.waitForFunction(() => !document.querySelector('[data-test="slopfarm001"]').hasAttribute("data-hearth-action"));
check(true, "“Show anyway” reveals the video");

console.log("Human-only mode");
await setStorage({ settings: { humanOnly: true } });
await page.waitForFunction(() => document.querySelector('[data-test="unknown0002"]').getAttribute("data-hearth-action") === "hide");
check(await tile("human000001").isVisible(), "verified human stays visible");
check(await tile("trustme0001").isVisible(), "trusted subscription stays visible");
check(await tile("unknown0002").isHidden(), "unverified channel hidden");
check(await tile("selftag0001").isHidden(), "self-tagged AI title hidden");
check(await tile("short000001").isHidden(), "shorts without channel info hidden");
check(await tile("slopfarm001").isVisible(), "a video you chose to reveal stays revealed in this tab");
await shot("05-human-only");

console.log("Tiles YouTube adds or recycles later");
await page.evaluate((html) => document.querySelector("ytd-rich-grid-renderer #contents").insertAdjacentHTML("beforeend", html),
  lockupTile("lateadd0001", "@VerifiedHuman", "Verified Human", "Late arrival"));
await page.evaluate((html) => document.querySelector("ytd-rich-grid-renderer #contents").insertAdjacentHTML("beforeend", html),
  lockupTile("lateadd0002", "@Stranger", "Stranger", "Another late arrival"));
await sleep(50);
check(await tile("lateadd0001").isVisible(), "new verified tile shown immediately");
check(await tile("lateadd0002").isHidden(), "new unverified tile hidden immediately");
// YouTube reuses tile elements: point a visible human tile at a different (unknown) channel.
await page.evaluate(() => {
  const t = document.querySelector('[data-test="human000001"]');
  t.querySelectorAll('a[href="/@VerifiedHuman"]').forEach((a) => a.setAttribute("href", "/@NowSomeoneElse"));
  t.querySelector("ytd-channel-name a").textContent = "Now Someone Else";
});
await sleep(50);
check(await tile("human000001").isHidden(), "recycled tile is re-evaluated");

console.log("Dim style and Hide Shorts");
await setStorage({ settings: { humanOnly: true, humanOnlyStyle: "dim", hideShorts: true } });
await page.waitForFunction(() => document.querySelector('[data-test="unknown0002"]').getAttribute("data-hearth-action") === "dim");
check(await tile("unknown0002").isVisible(), "dim mode keeps unverified tiles visible but faded");
check(await page.locator("ytd-rich-shelf-renderer[is-shorts]").isHidden(), "Shorts shelf removed when Hide Shorts is on");
await shot("06-dim");

console.log("Turning Hearth off restores the page");
await setStorage({ settings: { enabled: false, humanOnly: true } });
await page.waitForFunction(() => !document.querySelector("[data-hearth-action]"));
check(await page.locator(".hearth-badge").count() === 0, "no badges or hiding when disabled");

console.log("Watch page: flagged channel");
await setStorage({ settings: {} });
await page.goto("https://www.youtube.com/watch?v=flagged0001");
await page.waitForSelector("#hearth-interstitial");
check(await page.locator("#hearth-interstitial").isVisible(), "warning covers a video from an AI-listed channel");
check((await page.locator("#hearth-chip").textContent()).includes("Community: AI"), "chip under the video explains why");
check(await page.locator('[data-test="sidebar0001"]').isHidden(), "sidebar tile with text-only channel name matched and hidden");
check((await page.locator('[data-test="sidebar0002"] .hearth-badge').textContent()) === "✓ Human", "sidebar verified human badged by name");
await shot("07-watch-flagged");
await page.locator('[data-hearth-act="watch-anyway"]').click();
await page.waitForSelector("#hearth-interstitial", { state: "detached" });
check(true, "“Watch anyway” removes the warning");

console.log("Watch page: unknown channel with YouTube's synthetic-content label");
await page.goto("https://www.youtube.com/watch?v=candid00001");
await page.waitForSelector("#hearth-chip");
const chipText = await page.locator("#hearth-chip").textContent();
check(chipText.includes("Trust") && chipText.includes("Not human"), "chip offers Trust / Not human for unknown channels");
check(chipText.includes("altered/synthetic"), "YouTube's own AI disclosure is surfaced");
await shot("08-watch-unknown");
await page.locator('#hearth-chip [data-hearth-act="trust"]').click();
await page.waitForFunction(() => document.querySelector("#hearth-chip").textContent.includes("✓ Human"));
check((await getStorage("trusted")).trusted.some((r) => r.handle === "@candidcreator"), "Trust from the watch page saves the channel");

console.log("Import subscriptions");
await setStorage({ trusted: [] });
await page.goto("https://www.youtube.com/feed/channels?hearth-import=1");
await page.waitForFunction(() => /Done:/.test((document.querySelector("#hearth-subs .hearth-panel__body") || {}).textContent || ""), null, { timeout: 30000 });
const trusted = (await getStorage("trusted")).trusted;
check(trusted.length === 18, `all 18 subscriptions imported across infinite scroll (got ${trusted.length})`);
check(trusted.every((r) => /^@sub\d+$/.test(r.handle) && /^Subscribed Channel \d+$/.test(r.name)), "handles and names read correctly");
await shot("09-import");

console.log("Popup and options pages");
const popup = await context.newPage();
await popup.setViewportSize({ width: 360, height: 640 });
await popup.goto(`chrome-extension://${extId}/popup/popup.html`);
await popup.waitForFunction(() => document.getElementById("statTrusted").textContent === "18");
check(true, "popup shows trusted count");
await popup.locator("#humanOnly").check({ force: true });
await sleep(150);
check((await getStorage("settings")).settings.humanOnly === true, "popup toggle writes settings");
if (SHOTS) await popup.screenshot({ path: path.join(SHOTS, "10-popup.png"), fullPage: true });
const options = await context.newPage();
await options.goto(`chrome-extension://${extId}/options/options.html`);
await options.waitForSelector("#trusted li");
await options.locator('form[data-list="flagged"] input').fill("https://www.youtube.com/@SomeFarm");
await options.locator('form[data-list="flagged"] button').click();
await options.waitForFunction(() => document.getElementById("flaggedCount").textContent === "1");
check(true, "options page adds a flagged channel from a pasted URL");
if (SHOTS) await options.screenshot({ path: path.join(SHOTS, "11-options.png"), fullPage: true });

const relevant = errors.filter((e) => !/favicon|net::ERR|Failed to load resource|MEDIA_ERR|no supported sources/i.test(e));
check(relevant.length === 0, `no script errors (${relevant.join(" | ") || "none"})`);

await context.close();
fs.rmSync(userDir, { recursive: true, force: true });
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
