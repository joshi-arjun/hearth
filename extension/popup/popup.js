(() => {
  "use strict";
  const api = globalThis.browser || globalThis.chrome;
  const C = globalThis.HearthCore;
  const CFG = globalThis.HEARTH_CONFIG || {};
  const $ = (id) => document.getElementById(id);
  let settings = { ...C.DEFAULT_SETTINGS };

  $("brand").textContent = CFG.BRAND || "Hearth";

  async function save(patch) {
    settings = { ...settings, ...patch };
    await api.storage.local.set({ settings });
    render(await api.storage.local.get(["trusted", "flagged", "stats", "community"]));
  }

  function render(data) {
    $("enabled").checked = settings.enabled;
    document.body.classList.toggle("off", !settings.enabled);
    $("humanOnly").checked = settings.humanOnly;
    for (const input of document.querySelectorAll("input[data-setting]")) input.checked = !!settings[input.dataset.setting];
    for (const seg of document.querySelectorAll(".seg[data-setting]")) {
      for (const b of seg.querySelectorAll("button")) b.setAttribute("aria-pressed", String(settings[seg.dataset.setting] === b.dataset.value));
    }
    $("styleRow").hidden = !settings.humanOnly;

    const trusted = (data.trusted || []).length;
    const verified = ((data.community && data.community.creators) || []).length;
    $("emptyWarn").hidden = !(settings.humanOnly && trusted === 0);

    const today = new Date().toISOString().slice(0, 10);
    const stats = data.stats || {};
    $("statToday").textContent = (stats.day === today ? stats.today : 0).toLocaleString();
    $("statTotal").textContent = (stats.total || 0).toLocaleString();
    $("statTrusted").textContent = trusted.toLocaleString();
    $("statFlagged").textContent = (data.flagged || []).length.toLocaleString();

    const c = data.community || {};
    const ai = (c.aiChannels || []).length;
    $("community").textContent = `Community lists: ${verified.toLocaleString()} verified human creators, ${ai.toLocaleString()} AI channels` +
      (c.fetchedAt ? ` · updated ${new Date(c.fetchedAt).toLocaleDateString()}` : "");
  }

  $("enabled").addEventListener("change", (e) => save({ enabled: e.target.checked }));
  $("humanOnly").addEventListener("change", (e) => save({ humanOnly: e.target.checked }));
  for (const input of document.querySelectorAll("input[data-setting]")) {
    input.addEventListener("change", () => save({ [input.dataset.setting]: input.checked }));
  }
  for (const seg of document.querySelectorAll(".seg[data-setting]")) {
    seg.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (b) save({ [seg.dataset.setting]: b.dataset.value });
    });
  }
  const importSubs = () => api.tabs.create({ url: "https://www.youtube.com/feed/channels?hearth-import=1" });
  $("importSubs").addEventListener("click", importSubs);
  $("importSubs2").addEventListener("click", importSubs);
  $("openOptions").addEventListener("click", () => api.runtime.openOptionsPage());

  api.storage.local.get(["settings", "trusted", "flagged", "stats", "community"]).then((data) => {
    settings = { ...C.DEFAULT_SETTINGS, ...(data.settings || {}) };
    render(data);
  });
})();
