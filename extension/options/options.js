(() => {
  "use strict";
  const api = globalThis.browser || globalThis.chrome;
  const C = globalThis.HearthCore;
  const CFG = globalThis.HEARTH_CONFIG || {};
  const $ = (id) => document.getElementById(id);
  const filters = { trusted: "", flagged: "" };
  let data = {};

  $("brand").textContent = CFG.BRAND || "Hearth";
  if (CFG.REPORT_URL) {
    const a = document.createElement("a");
    a.href = CFG.REPORT_URL; a.target = "_blank"; a.rel = "noopener"; a.textContent = "Report it to the community list";
    $("reportHint").append("Sure a channel is an AI content farm? ", a, " so everyone benefits.");
  }

  async function load() {
    data = await api.storage.local.get(["trusted", "flagged", "community", "listUrl"]);
    render();
  }

  function li(ref, list) {
    const item = document.createElement("li");
    const who = document.createElement("span");
    who.className = "who";
    who.textContent = ref.name || ref.handle || ref.id;
    const meta = document.createElement("small");
    meta.textContent = [ref.name && ref.handle, ref.source === "subscription" ? "subscription" : null].filter(Boolean).join(" · ");
    who.append(meta);
    const rm = document.createElement("button");
    rm.type = "button"; rm.textContent = "Remove"; rm.setAttribute("aria-label", `Remove ${who.firstChild.textContent}`);
    rm.addEventListener("click", async () => {
      await api.storage.local.set({ [list]: C.removeRef(data[list], ref) });
      load();
    });
    item.append(who, rm);
    return item;
  }

  function renderList(list) {
    const ul = $(list);
    const q = filters[list].toLowerCase();
    const items = (data[list] || []).filter((r) => !q || [r.name, r.handle, r.id].some((v) => v && v.toLowerCase().includes(q)));
    ul.replaceChildren(...items.slice().reverse().map((r) => li(r, list)));
    if (!items.length) {
      const e = document.createElement("li"); e.className = "empty";
      e.textContent = q ? "No matches" : list === "trusted" ? "Nothing yet. Use “Import subscriptions” in the popup." : "Nothing flagged yet. Use the “Not human” button on any thumbnail.";
      ul.append(e);
    }
    $(`${list}Count`).textContent = (data[list] || []).length.toLocaleString();
  }

  function render() {
    renderList("trusted");
    renderList("flagged");
    const c = data.community || {};
    const parts = [
      `${(c.creators || []).length.toLocaleString()} verified human creators`,
      `${(c.aiChannels || []).length.toLocaleString()} AI channels`,
      c.source ? `source: ${c.source === "bundled" ? "built into the extension" : c.source}` : null,
      c.fetchedAt ? `updated ${new Date(c.fetchedAt).toLocaleString()}` : null
    ].filter(Boolean);
    $("communityStatus").textContent = parts.join(" · ") + (c.error ? ` · last download failed (${c.error}), using built-in lists` : "");
    $("listUrl").value = data.listUrl || "";
    $("listUrl").placeholder = CFG.LIST_URL ? `Default: ${CFG.LIST_URL}` : "List URL (leave empty to use the built-in lists)";
  }

  for (const form of document.querySelectorAll("form.add[data-list]")) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const input = form.querySelector("input");
      const ref = C.parseChannelInput(input.value);
      if (!ref) return;
      const list = form.dataset.list, other = list === "trusted" ? "flagged" : "trusted";
      await api.storage.local.set({
        [list]: C.mergeRefs(data[list], [{ ...ref, source: "manual" }]).list,
        [other]: C.removeRef(data[other], ref)
      });
      input.value = "";
      load();
    });
  }
  for (const f of document.querySelectorAll("[data-filter]")) {
    f.addEventListener("input", () => { filters[f.dataset.filter] = f.value; renderList(f.dataset.filter); });
  }

  $("sourceForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    await api.storage.local.set({ listUrl: $("listUrl").value.trim() });
    $("refresh").click();
  });
  $("refresh").addEventListener("click", async () => {
    $("communityStatus").textContent = "Updating…";
    await api.runtime.sendMessage({ type: "hearth:refresh-lists" });
    load();
  });

  $("export").addEventListener("click", async () => {
    const all = await api.storage.local.get(["settings", "trusted", "flagged"]);
    const blob = new Blob([JSON.stringify({ hearthBackup: 1, exportedAt: new Date().toISOString(), ...all }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `hearth-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
  $("import").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const b = JSON.parse(await file.text());
      if (!b.hearthBackup) throw new Error("Not a Hearth backup file");
      const trusted = C.mergeRefs(data.trusted, b.trusted || []).list;
      const flagged = C.mergeRefs(data.flagged, b.flagged || []).list;
      await api.storage.local.set({ trusted, flagged, ...(b.settings ? { settings: { ...C.DEFAULT_SETTINGS, ...b.settings } } : {}) });
      $("backupStatus").textContent = "Backup imported and merged with your lists.";
      load();
    } catch (err) {
      $("backupStatus").textContent = `Could not import: ${err.message}`;
    }
    e.target.value = "";
  });
  $("reset").addEventListener("click", async () => {
    if (!confirm("Remove every channel you trusted and flagged? This cannot be undone (export a backup first).")) return;
    await api.storage.local.set({ trusted: [], flagged: [] });
    load();
  });

  api.storage.onChanged.addListener((changes, area) => { if (area === "local") load(); });
  load();
})();
