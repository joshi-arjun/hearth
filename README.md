# Hearth: the human front page of YouTube

YouTube is filling up with AI-generated videos, and it has no setting to hide them. Most tools try to *detect* AI, which is a race they lose. **Hearth lists the humans instead.**

- **Browser extension**: *human-only mode* shows only channels you subscribe to plus verified human creators. ✓ Human badges, a one-click "Not human" button, a community AI list, and warnings before flagged videos.
- **Front page** (`site/`): only verified human creators' latest videos, playing in YouTube's own player. Built hourly from YouTube's public RSS feeds. No API key, no server, $0 hosting on GitHub Pages.
- **Open registry** (`data/`): verified creators and confirmed AI channels, with public evidence and appeals (`docs/VERIFICATION_POLICY.md`).

Start with **`docs/PLAYBOOK.md`** (strategy, money, 30-day launch plan), then **`docs/LAUNCH_KIT.md`** (video script, outreach, posts, store listing).

## Try it in 2 minutes

**Extension:** Chrome → `chrome://extensions` → turn on Developer mode → **Load unpacked** → pick the `extension/` folder. Open YouTube, click the flame icon, then **Import subscriptions**, then turn on **Human-only mode**.
(Firefox: `about:debugging` → This Firefox → Load Temporary Add-on → `extension/manifest.json`.)

**Site:**
```bash
npm run demo && npm run serve
```
Then open http://localhost:8080/#demo (sample data, clearly labeled).

## Go live checklist

1. Choose the final name ("Hearth" is a working name: check trademark, domain and stores). Change `BRAND` in `extension/config.js` and the text in `site/index.html`.
2. ✅ Pushed to github.com/joshi-arjun/hearth, with all URLs filled in.
3. **Make the repo public** (Settings → General → Danger Zone → Change visibility). While it's private, the extension can't download the lists (it falls back to the copy built into it), people can't open the apply / report forms, and GitHub Pages needs a paid plan.
4. Settings → Pages → Source: **GitHub Actions**. The site then rebuilds every hour at https://joshi-arjun.github.io/hearth/
5. Add creators to `data/creators.json` as you verify them (`npm run validate` checks the format).
6. `npm run package` → upload `dist/hearth-extension-*.zip` to the Chrome Web Store ($5 one-time) and Firefox Add-ons (free). Privacy policy: `PRIVACY.md`.

## Project layout

| Path | What it is |
|---|---|
| `extension/` | Manifest V3 extension for Chrome, Edge, Brave and Firefox 121+ |
| `extension/lib/core.js` | All the decision logic (pure, unit-tested) |
| `extension/content.js` | Reads YouTube's page and applies decisions. **YouTube selectors are at the top: fix them here when YouTube changes its layout.** |
| `site/` | Static front page (no build step) |
| `data/` | The registries: `creators.json`, `ai-channels.json` |
| `scripts/` | Feed builder, data validator, demo data, extension packager |
| `.github/` | Hourly site build, PR checks, issue forms for verification / reports / appeals |
| `test/` | Unit tests + an end-to-end test that runs the real extension in Chromium |

## Tests

```bash
npm test                       # logic + feed builder (11 tests)
node test/e2e/extension.e2e.mjs  # real extension in Chromium on mock YouTube pages (40 checks)
```

The end-to-end test copies YouTube's page structure as of late 2026, but it is **not** live YouTube. Before launch, use the extension on real YouTube for a few days: home feed, search, watch page sidebar, Shorts, subscriptions page.

## Known limits

- Shorts tiles on the home page carry no channel name, so human-only mode hides them all. Channel pages are never filtered.
- YouTube's hover preview can cover the "Not human" button on some layouts. The Trust / Not human buttons under every video always work.
- Desktop www.youtube.com only, not m.youtube.com or the mobile apps.

Not affiliated with YouTube or Google. MIT licensed.
