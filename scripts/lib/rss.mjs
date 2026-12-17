// Minimal parser for YouTube channel Atom feeds (https://www.youtube.com/feeds/videos.xml?channel_id=UC…).
// No dependencies on purpose: the feed format is small and stable.

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
export function decodeXml(s) {
  return String(s || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
      if (e[0] === "#") {
        const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(code) ? String.fromCodePoint(code) : m;
      }
      return ENTITIES[e.toLowerCase()] ?? m;
    });
}

const tag = (xml, name) => {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`));
  return m ? decodeXml(m[1]).trim() : null;
};
const attr = (xml, name, attribute) => {
  const m = xml.match(new RegExp(`<${name}\\s[^>]*?${attribute}="([^"]*)"`));
  return m ? decodeXml(m[1]) : null;
};

export function parseChannelFeed(xml) {
  const head = xml.split("<entry>")[0];
  const author = head.match(/<author>([\s\S]*?)<\/author>/);
  const channel = {
    channelId: tag(head, "yt:channelId"),
    name: author ? tag(author[1], "name") : tag(head, "title"),
    url: author ? tag(author[1], "uri") : null
  };
  const videos = [];
  for (const m of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const e = m[1];
    const id = tag(e, "yt:videoId");
    if (!id) continue;
    const link = attr(e, "link", "href") || "";
    const desc = tag(e, "media:description") || "";
    const views = attr(e, "media:statistics", "views");
    videos.push({
      id,
      channelId: tag(e, "yt:channelId") || channel.channelId,
      title: tag(e, "title") || "",
      published: tag(e, "published"),
      thumb: attr(e, "media:thumbnail", "url"),
      views: views != null ? Number(views) : null,
      short: link.includes("/shorts/"),
      description: desc.length > 280 ? desc.slice(0, 277).trimEnd() + "…" : desc
    });
  }
  return { channel, videos };
}
