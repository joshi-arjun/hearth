// Mock YouTube pages that reproduce the DOM structures Hearth reads (2024–2026 layouts).
// Served at https://www.youtube.com/* through Playwright routing, so the real content script runs.

const css = `
  body { font-family: Roboto, Arial; margin: 0; background: #fff; }
  ytd-rich-grid-renderer #contents { display: grid; grid-template-columns: repeat(4, 280px); gap: 16px; padding: 16px; }
  ytd-rich-item-renderer, ytd-rich-grid-media, ytd-thumbnail, yt-lockup-view-model, ytd-channel-renderer,
  ytd-watch-metadata, ytd-video-owner-renderer, ytd-rich-shelf-renderer, ytm-shorts-lockup-view-model, ytd-watch-next-secondary-results-renderer { display: block; }
  a#thumbnail, .yt-lockup-view-model__content-image { display: block; width: 280px; height: 158px; border-radius: 12px; background: linear-gradient(135deg,#9ab,#567); }
  #video-title, h3 { font-size: 14px; margin: 8px 0 2px; }
  #owner { display: flex; align-items: center; gap: 12px; }
  #movie_player { position: relative; width: 640px; height: 360px; background: #000; }
  video { width: 100%; height: 100%; }
  ytd-channel-renderer { padding: 12px; border-bottom: 1px solid #eee; }
`;

const shell = (body, extra = "") => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>YouTube (mock)</title><style>${css}</style></head>
<body><ytd-app>${body}</ytd-app>${extra}</body></html>`;

// Classic home grid tile
export const classicTile = (vid, handle, name, title) => `
<ytd-rich-item-renderer data-test="${vid}">
  <div id="content"><ytd-rich-grid-media>
    <ytd-thumbnail><a id="thumbnail" href="/watch?v=${vid}"><img alt=""></a></ytd-thumbnail>
    <div id="details">
      <a id="avatar-link" href="/${handle}"><img alt=""></a>
      <div id="meta">
        <h3><a id="video-title-link" href="/watch?v=${vid}" title="${title}"><yt-formatted-string id="video-title">${title}</yt-formatted-string></a></h3>
        <ytd-channel-name><div id="container"><yt-formatted-string id="text"><a href="/${handle}">${name}</a></yt-formatted-string></div></ytd-channel-name>
        <div id="metadata-line"><span>12K views</span><span>2 days ago</span></div>
      </div>
    </div>
  </ytd-rich-grid-media></div>
</ytd-rich-item-renderer>`;

// New "lockup" tile wrapped in a rich item (home, 2025+)
export const lockupTile = (vid, handle, name, title) => `
<ytd-rich-item-renderer data-test="${vid}">
  <div id="content"><yt-lockup-view-model>
    <div class="yt-lockup-view-model">
      <a class="yt-lockup-view-model__content-image" href="/watch?v=${vid}"><yt-thumbnail-view-model></yt-thumbnail-view-model></a>
      <div class="yt-lockup-view-model__metadata"><yt-lockup-metadata-view-model>
        <h3 class="yt-lockup-metadata-view-model__heading-reset" title="${title}"><a href="/watch?v=${vid}"><span>${title}</span></a></h3>
        <yt-content-metadata-view-model>
          <div class="yt-content-metadata-view-model__metadata-row"><span><a href="/${handle}">${name}</a></span></div>
          <div class="yt-content-metadata-view-model__metadata-row"><span>3.1K views</span><span>•</span><span>1 day ago</span></div>
        </yt-content-metadata-view-model>
      </yt-lockup-metadata-view-model></div>
    </div>
  </yt-lockup-view-model></div>
</ytd-rich-item-renderer>`;

// Watch-page sidebar lockup: channel is plain text, no link
export const sidebarLockup = (vid, name, title) => `
<yt-lockup-view-model data-test="${vid}">
  <div class="yt-lockup-view-model">
    <a class="yt-lockup-view-model__content-image" href="/watch?v=${vid}"><yt-thumbnail-view-model></yt-thumbnail-view-model></a>
    <div class="yt-lockup-view-model__metadata"><yt-lockup-metadata-view-model>
      <h3 title="${title}"><a href="/watch?v=${vid}"><span>${title}</span></a></h3>
      <yt-content-metadata-view-model>
        <div class="yt-content-metadata-view-model__metadata-row"><span class="yt-core-attributed-string">${name}</span></div>
        <div class="yt-content-metadata-view-model__metadata-row"><span>88K views</span><span>•</span><span>3 weeks ago</span></div>
      </yt-content-metadata-view-model>
    </yt-lockup-metadata-view-model></div>
  </div>
</yt-lockup-view-model>`;

const shortTile = (vid, title) => `
<ytd-rich-item-renderer is-slim-media data-test="${vid}"><div id="content">
  <ytm-shorts-lockup-view-model><a href="/shorts/${vid}" title="${title}"><img alt=""></a><h3><span>${title}</span></h3><div class="metadata-row"><span>1.2M views</span></div></ytm-shorts-lockup-view-model>
</div></ytd-rich-item-renderer>`;

export function homePage() {
  return shell(`
  <ytd-rich-grid-renderer><div id="contents">
    ${classicTile("human000001", "@VerifiedHuman", "Verified Human", "I rebuilt a 1970s synth by hand")}
    ${classicTile("slopfarm001", "@SlopFarm", "Slop Farm", "10 Facts About Space That Will SHOCK You")}
    ${lockupTile("unknown0001", "@SomeoneNew", "Someone New", "My first woodworking project")}
    ${lockupTile("selftag0001", "@CoverMachine", "Cover Machine", "Frank Sinatra sings Toxic (AI Cover)")}
    ${classicTile("trustme0001", "@MySubscription", "My Subscription", "Weekly vlog #212")}
    ${lockupTile("unknown0002", "@AnotherOne", "Another One", "Cooking rice the old way")}
    <ytd-rich-section-renderer><ytd-rich-shelf-renderer is-shorts><div id="contents">
      ${shortTile("short000001", "wait for it")}
      ${shortTile("short000002", "cat vs cucumber")}
    </div></ytd-rich-shelf-renderer></ytd-rich-section-renderer>
  </div></ytd-rich-grid-renderer>`);
}

export function watchPage(vid, handle, name, { disclosed = false } = {}) {
  return shell(`
  <div id="columns" style="display:flex;gap:24px;padding:16px">
    <div id="primary">
      <div id="movie_player"><video src="data:video/mp4;base64," muted></video></div>
      <ytd-watch-metadata>
        <h1><yt-formatted-string>A video on the watch page</yt-formatted-string></h1>
        <div id="top-row"><div id="owner">
          <ytd-video-owner-renderer><a href="/${handle}"><img alt=""></a>
            <ytd-channel-name><div id="container"><yt-formatted-string id="text"><a href="/${handle}">${name}</a></yt-formatted-string></div></ytd-channel-name>
          </ytd-video-owner-renderer>
          <div id="subscribe-button"><button>Subscribe</button></div>
        </div></div>
        <div id="description">Some description.${disclosed ? "<div><h4>How this content was made</h4><p>Altered or synthetic content</p></div>" : ""}</div>
      </ytd-watch-metadata>
    </div>
    <ytd-watch-next-secondary-results-renderer><div id="items">
      ${sidebarLockup("sidebar0001", "Slop Farm", "Space facts compilation")}
      ${sidebarLockup("sidebar0002", "Verified Human", "Synth repair part 2")}
      ${sidebarLockup("sidebar0003", "Random Stranger", "Fixing a bike")}
    </div></ytd-watch-next-secondary-results-renderer>
  </div>`);
}

// Subscriptions list: renders 6 channels, loads 6 more each time you scroll to the bottom (up to 18).
export function channelsPage() {
  const ch = (i) => `<ytd-channel-renderer><div id="info-section"><a id="main-link" href="/@sub${i}"><img alt="">
    <div id="info"><ytd-channel-name id="channel-title"><div id="container"><yt-formatted-string id="text">Subscribed Channel ${i}</yt-formatted-string></div></ytd-channel-name>
    <div id="metadata"><span>@sub${i}</span> • <span>${i}K subscribers</span></div></div></a></div></ytd-channel-renderer>`;
  const first = Array.from({ length: 6 }, (_, i) => ch(i + 1)).join("");
  return shell(`<div id="contents" style="min-height:2000px">${first}</div>`, `<script>
    let n = 6;
    window.addEventListener('scroll', () => {
      if (n >= 18) return;
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 50) {
        const c = document.getElementById('contents');
        for (let k = 0; k < 6; k++) { n++; c.insertAdjacentHTML('beforeend', ${JSON.stringify(ch("__N__"))}.split('__N__').join(String(n))); }
        c.style.minHeight = (2000 + n * 100) + 'px';
      }
    });
  </script>`);
}
