#!/usr/bin/env node
// Writes site/demo-feed.json: made-up creators and videos to preview the site before real creators are verified.
// Shown only when the real feed is empty and demoWhenEmpty is on (or the URL ends in #demo), always labeled as sample data.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const creators = [
  ["Marta Builds Boats", ["diy"], ["Planking the hull, one board a day", "I steam-bent oak in my driveway", "The keel is finally on", "Fixing my worst mistake so far"]],
  ["Ines on Cello", ["music"], ["Bach Suite No. 1, played badly then better", "Why my bow hand shakes", "Practicing scales for 30 days"]],
  ["Chalk Talk Physics", ["science", "education"], ["Why the sky is not purple, drawn on a chalkboard", "Friction, explained with my kitchen table", "Answering your questions about black holes"]],
  ["Hollow Oak Woodcraft", ["diy", "art"], ["Carving a spoon from a fallen branch", "Sharpening every tool I own", "Making a stool with no screws"]],
  ["Night Sky with Theo", ["science", "nature"], ["I waited 6 hours for this meteor", "Pointing out Saturn from a city rooftop", "My cheap telescope vs my expensive one"]],
  ["The Unhurried Kitchen", ["food"], ["Sourdough, day 1 to day 14", "My grandmother's dumplings, finally written down", "Cooking dinner on a $20 budget"]],
  ["Okafor Runs", ["sports", "vlog"], ["My first marathon, every mile", "What running in the rain actually feels like", "Shoes I wore out this year"]],
  ["Field Notes Birding", ["nature"], ["A heron fishing for 20 minutes, no music", "Learning 10 bird calls in a week", "Building a feeder that squirrels can't beat"]],
  ["Paper Lantern Animation", ["art", "film"], ["Hand-drawing 2,000 frames for one minute", "My light table setup", "Animating rain is harder than it looks"]],
  ["Rust and Revival", ["diy", "tech"], ["Restoring a 1980s radio I found in a skip", "This amplifier has one bad capacitor", "Re-wiring a lamp from my grandparents"]],
  ["History on Foot", ["history", "travel"], ["Walking the old city wall, start to finish", "What this street looked like in 1900", "Reading letters from a forgotten soldier"]],
  ["Kazu Draws Daily", ["art"], ["Drawing strangers on the train", "My sketchbook from this month", "Ink vs pencil: same scene twice"]]
];
const shorts = ["One-minute bread scoring", "Quick bow-hold tip", "This chisel trick saved me hours", "Saturn in 30 seconds"];
let n = 0;
const id = () => `demo${String(++n).padStart(7, "0")}`;
const chId = (i) => `UCdemo${String(i).padStart(18, "0")}`;
const now = Date.now();
const out = { generatedAt: new Date().toISOString(), sample: true, creators: [], videos: [] };
creators.forEach(([name, categories, titles], i) => {
  out.creators.push({ channelId: chId(i), handle: null, name, tier: "verified", categories, url: "#demo" });
  titles.forEach((title, k) => out.videos.push({
    id: id(), channelId: chId(i), title,
    published: new Date(now - ((i * 7 + k * 31) % 200 + 2) * 3.6e6 * (k + 1)).toISOString(),
    thumb: null, views: Math.round(800 + ((i + 3) * (k + 5) * 1373) % 90000), short: false,
    description: "Sample description. On the live site this is the creator's own text."
  }));
});
shorts.forEach((title, k) => out.videos.push({ id: id(), channelId: chId([5, 1, 3, 4][k]), title, published: new Date(now - (k + 1) * 9e6).toISOString(), thumb: null, views: 4000 + k * 2311, short: true, description: "" }));
out.videos.sort((a, b) => Date.parse(b.published) - Date.parse(a.published));
for (const c of out.creators) c.latestAt = (out.videos.find((v) => v.channelId === c.channelId) || {}).published || null;
fs.writeFileSync(path.join(ROOT, "site/demo-feed.json"), JSON.stringify(out, null, 1));
console.log(`demo feed: ${out.creators.length} sample creators, ${out.videos.length} sample videos → site/demo-feed.json`);
