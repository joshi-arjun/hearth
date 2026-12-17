import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { parseChannelFeed, decodeXml } from "../scripts/lib/rss.mjs";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const daysAgo = (d) => new Date(Date.now() - d * 864e5).toISOString().replace(/\.\d+Z$/, "+00:00");

// Same shape as https://www.youtube.com/feeds/videos.xml?channel_id=…
function atom(channelId, name, entries) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/" xmlns="http://www.w3.org/2005/Atom">
 <link rel="self" href="http://www.youtube.com/feeds/videos.xml?channel_id=${channelId}"/>
 <id>yt:channel:${channelId.slice(2)}</id>
 <yt:channelId>${channelId}</yt:channelId>
 <title>${name}</title>
 <link rel="alternate" href="https://www.youtube.com/channel/${channelId}"/>
 <author><name>${name}</name><uri>https://www.youtube.com/channel/${channelId}</uri></author>
 <published>2015-03-01T00:00:00+00:00</published>
${entries.map((e) => ` <entry>
  <id>yt:video:${e.id}</id>
  <yt:videoId>${e.id}</yt:videoId>
  <yt:channelId>${channelId}</yt:channelId>
  <title>${e.title}</title>
  <link rel="alternate" href="https://www.youtube.com/${e.short ? "shorts/" : "watch?v="}${e.id}"/>
  <author><name>${name}</name><uri>https://www.youtube.com/channel/${channelId}</uri></author>
  <published>${e.published}</published>
  <updated>${e.published}</updated>
  <media:group>
   <media:title>${e.title}</media:title>
   <media:content url="https://www.youtube.com/v/${e.id}?version=3" type="application/x-shockwave-flash" width="640" height="390"/>
   <media:thumbnail url="https://i2.ytimg.com/vi/${e.id}/hqdefault.jpg" width="480" height="360"/>
   <media:description>${e.description || ""}</media:description>
   <media:community>
    <media:starRating count="120" average="5.00" min="1" max="5"/>
    <media:statistics views="${e.views}"/>
   </media:community>
  </media:group>
 </entry>`).join("\n")}
</feed>`;
}

const A = "UCaaaaaaaaaaaaaaaaaaaaaa", B = "UCbbbbbbbbbbbbbbbbbbbbbb", GONE = "UCcccccccccccccccccccccc";

test("decodes XML entities", () => {
  assert.equal(decodeXml("Tom &amp; Jerry &#39;99 &#x1F525; &lt;3"), "Tom & Jerry '99 🔥 <3");
});

test("parses a YouTube channel feed", () => {
  const xml = atom(A, "Wood &amp; Wire", [
    { id: "aaaaaaaaaa1", title: "Fixing a lamp &amp; more", published: daysAgo(1), views: 1234, description: "Line one" },
    { id: "aaaaaaaaaa2", title: "Quick tip", published: daysAgo(2), views: 99, short: true }
  ]);
  const { channel, videos } = parseChannelFeed(xml);
  assert.equal(channel.channelId, A);
  assert.equal(channel.name, "Wood & Wire");
  assert.equal(videos.length, 2);
  assert.equal(videos[0].title, "Fixing a lamp & more");
  assert.equal(videos[0].views, 1234);
  assert.equal(videos[0].thumb, "https://i2.ytimg.com/vi/aaaaaaaaaa1/hqdefault.jpg");
  assert.equal(videos[0].short, false);
  assert.equal(videos[1].short, true);
});

test("build-feed merges creators, drops old videos, keeps last good copy on failure", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hearth-feed-"));
  const feeds = path.join(dir, "feeds");
  fs.mkdirSync(feeds);
  fs.writeFileSync(path.join(feeds, `${A}.xml`), atom(A, "Alpha", [
    { id: "aaaaaaaaaa1", title: "New", published: daysAgo(1), views: 10 },
    { id: "aaaaaaaaaa2", title: "Ancient", published: daysAgo(400), views: 10 }
  ]));
  fs.writeFileSync(path.join(feeds, `${B}.xml`), atom(B, "Beta", [
    { id: "bbbbbbbbbb1", title: "Newest", published: daysAgo(0.5), views: 5 }
  ]));
  // GONE has no fixture file → fetch fails → previous copy must be kept
  const creators = { schema: 1, creators: [
    { channelId: A, handle: "@alpha", name: "Alpha", tier: "verified", categories: ["diy"] },
    { channelId: B, name: "Beta", tier: "vouched", categories: ["music"] },
    { channelId: GONE, name: "Gone", tier: "verified", categories: ["art"] }
  ] };
  fs.writeFileSync(path.join(dir, "creators.json"), JSON.stringify(creators));
  const out = path.join(dir, "feed.json");
  fs.writeFileSync(out, JSON.stringify({ videos: [{ id: "cccccccccc1", channelId: GONE, title: "Kept", published: daysAgo(3) }] }));

  execFileSync("node", ["scripts/build-feed.mjs", "--fixtures", feeds, "--creators", path.join(dir, "creators.json"), "--out", out], { cwd: ROOT, stdio: "pipe" });
  const feed = JSON.parse(fs.readFileSync(out, "utf8"));
  assert.deepEqual(feed.videos.map((v) => v.id), ["bbbbbbbbbb1", "aaaaaaaaaa1", "cccccccccc1"]);
  assert.equal(feed.creators.length, 3);
  assert.equal(feed.creators.find((c) => c.channelId === GONE).stale, true);
  assert.equal(feed.creators.find((c) => c.channelId === A).url, "https://www.youtube.com/@alpha");
  fs.rmSync(dir, { recursive: true, force: true });
});
