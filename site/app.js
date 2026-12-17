{
  const CFG = window.HEARTH_SITE || {};
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const PAGE = 24;
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem("hearth:" + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem("hearth:" + k, JSON.stringify(v)); } catch { /* private mode */ } }
  };
  const state = { feed: null, cat: store.get("cat", "all"), fmt: store.get("fmt", "videos"), q: "", shown: PAGE, sample: false };

  // Links that depend on the repo
  const repo = (CFG.repoUrl || "").replace(/\/+$/, "");
  const links = {
    apply: repo && `${repo}/issues/new?template=verify-creator.yml`,
    report: repo && `${repo}/issues/new?template=report-ai-channel.yml`,
    appeal: repo && `${repo}/issues/new?template=appeal.yml`,
    policy: repo && `${repo}/blob/main/docs/VERIFICATION_POLICY.md`,
    repo,
    chrome: CFG.chromeUrl, firefox: CFG.firefoxUrl
  };
  for (const a of document.querySelectorAll("[data-link]")) {
    const href = links[a.dataset.link];
    if (href) { a.href = href; a.target = "_blank"; a.rel = "noopener"; }
    else if (a.dataset.link === "chrome" || a.dataset.link === "firefox") { a.textContent += " (soon)"; a.setAttribute("aria-disabled", "true"); }
  }

  // Helpers
  const hue = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  const swatch = (s) => `linear-gradient(135deg, hsl(${hue(s)} 55% 48%), hsl(${(hue(s) + 40) % 360} 60% 32%))`;
  const initials = (n) => String(n || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const fmtNum = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 });
  function ago(iso) {
    const s = (Date.now() - Date.parse(iso)) / 1000;
    const units = [[31536000, "year"], [2592000, "month"], [604800, "week"], [86400, "day"], [3600, "hour"], [60, "minute"]];
    for (const [sec, name] of units) if (s >= sec) { const n = Math.floor(s / sec); return `${n} ${name}${n > 1 ? "s" : ""} ago`; }
    return "just now";
  }

  async function load() {
    let feed = { creators: [], videos: [] };
    try { const r = await fetch("feed.json", { cache: "no-cache" }); if (r.ok) feed = await r.json(); } catch { /* offline or first deploy */ }
    if (!(feed.videos || []).length && (CFG.demoWhenEmpty || location.hash === "#demo")) {
      try { const r = await fetch("demo-feed.json"); if (r.ok) { feed = await r.json(); state.sample = true; } } catch { /* no demo file */ }
    }
    state.feed = feed;
    state.byId = new Map((feed.creators || []).map((c) => [c.channelId, c]));
    const week = Date.now() - 7 * 864e5;
    $("factCreators").textContent = (feed.creators || []).length.toLocaleString();
    $("factWeek").textContent = (feed.videos || []).filter((v) => Date.parse(v.published) >= week).length.toLocaleString();
    $("sampleNote").hidden = !state.sample;
    document.querySelector(".facts").hidden = !(feed.creators || []).length;
    renderCats();
    renderGrid();
    renderPeople();
  }

  function renderCats() {
    const counts = new Map();
    for (const c of state.feed.creators || []) for (const k of c.categories || []) counts.set(k, (counts.get(k) || 0) + 1);
    const cats = ["all", ...[...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a))];
    if (!cats.includes(state.cat)) state.cat = "all";
    $("cats").innerHTML = cats.map((k) => `<button class="chip" type="button" role="tab" data-cat="${esc(k)}" aria-selected="${k === state.cat}">${esc(k === "all" ? "All" : k === "diy" ? "DIY" : k)}</button>`).join("");
  }

  function filtered() {
    const q = state.q.trim().toLowerCase();
    return (state.feed.videos || []).filter((v) => {
      const c = state.byId.get(v.channelId) || {};
      if (state.fmt === "shorts" ? !v.short : v.short) return false;
      if (state.cat !== "all" && !(c.categories || []).includes(state.cat)) return false;
      if (q && !(`${v.title} ${c.name || ""}`.toLowerCase().includes(q))) return false;
      return true;
    });
  }

  function card(v) {
    const c = state.byId.get(v.channelId) || { name: "Unknown" };
    const thumb = v.thumb
      ? `<img src="${esc(v.thumb)}" alt="" loading="lazy">`
      : `<span class="ph" style="background:${swatch(c.name)}">${esc(initials(c.name))}</span>`;
    const views = v.views != null ? ` · ${fmtNum.format(v.views)} views` : "";
    return `<button class="card" type="button" data-id="${esc(v.id)}">
      <span class="thumb">${thumb}</span>
      <span class="ttl">${esc(v.title)}</span>
      <span class="by"><span>${esc(c.name)}</span><span class="ok" title="Verified human creator">✓</span></span>
      <span class="when">${esc(ago(v.published))}${esc(views)}</span>
    </button>`;
  }

  function renderGrid() {
    const list = filtered();
    const grid = $("grid");
    grid.classList.toggle("shorts", state.fmt === "shorts");
    grid.innerHTML = list.slice(0, state.shown).map(card).join("");
    const none = !(state.feed.videos || []).length;
    $("empty").hidden = !none;
    $("more").hidden = list.length <= state.shown;
    if (!none && !list.length) grid.innerHTML = `<p class="fine">Nothing matches. Try another category or search.</p>`;
    for (const b of document.querySelectorAll("[data-fmt]")) b.setAttribute("aria-pressed", String(b.dataset.fmt === state.fmt));
  }

  function renderPeople() {
    const people = (state.feed.creators || []).slice().sort((a, b) => String(b.latestAt).localeCompare(String(a.latestAt)));
    $("people").innerHTML = people.length ? people.map((c) => `<a class="person" href="${esc(c.url)}" target="_blank" rel="noopener">
      <span class="av" style="background:${swatch(c.name)}">${esc(initials(c.name))}</span>
      <span><b><span>${esc(c.name)}</span><span class="ok" title="Verified human creator">✓</span></b><small>${esc((c.categories || []).map((k) => k === "diy" ? "DIY" : k).join(" · "))}</small></span>
    </a>`).join("") : `<p class="fine">No creators yet. The first ones are being verified.</p>`;
  }

  function open(id) {
    const v = (state.feed.videos || []).find((x) => x.id === id);
    if (!v) return;
    const c = state.byId.get(v.channelId) || {};
    const url = v.short ? `https://www.youtube.com/shorts/${v.id}` : `https://www.youtube.com/watch?v=${v.id}`;
    $("mTitle").textContent = v.title;
    $("mMeta").textContent = `${c.name || ""} · ${ago(v.published)}${v.views != null ? ` · ${fmtNum.format(v.views)} views` : ""}`;
    $("mDesc").textContent = v.description || "";
    $("mYoutube").href = url;
    const player = $("mPlayer");
    if (state.sample) {
      player.innerHTML = `<div class="note">This is a sample video. On the live site, it plays right here in YouTube's own player.</div>`;
    } else {
      player.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.id)}?autoplay=1&rel=0" title="${esc(v.title)}"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;
    }
    $("modal").hidden = false;
    $("mClose").focus();
  }
  function close() { $("modal").hidden = true; $("mPlayer").innerHTML = ""; }

  // Events
  $("cats").addEventListener("click", (e) => {
    const b = e.target.closest("[data-cat]");
    if (!b) return;
    state.cat = b.dataset.cat; state.shown = PAGE; store.set("cat", state.cat);
    for (const x of document.querySelectorAll("[data-cat]")) x.setAttribute("aria-selected", String(x === b));
    renderGrid();
  });
  for (const b of document.querySelectorAll("[data-fmt]")) b.addEventListener("click", () => {
    state.fmt = b.dataset.fmt; state.shown = PAGE; store.set("fmt", state.fmt); renderGrid();
  });
  $("q").addEventListener("input", (e) => { state.q = e.target.value; state.shown = PAGE; renderGrid(); });
  $("more").addEventListener("click", () => { state.shown += PAGE; renderGrid(); });
  $("grid").addEventListener("click", (e) => { const b = e.target.closest("[data-id]"); if (b) open(b.dataset.id); });
  $("mClose").addEventListener("click", close);
  $("modal").addEventListener("click", (e) => { if (e.target.id === "modal") close(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("modal").hidden) close(); });
  window.addEventListener("hashchange", () => { if (location.hash === "#demo" && !state.sample) load(); });
  addEventListener("claude:export", (e) => e.detail.setRows("#grid", filtered().map((v) => ({
    Title: v.title, Creator: (state.byId.get(v.channelId) || {}).name || "", Published: v.published, Link: `https://www.youtube.com/watch?v=${v.id}`
  }))));

  load();
}
