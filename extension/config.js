/* Hearth configuration — the only file you need to edit before publishing.
 *
 * LIST_URL: where the extension downloads the community lists from.
 *   After you push this project to GitHub, set it to:
 *   "https://raw.githubusercontent.com/<your-github-name>/<repo>/main/data"
 *   Leave it empty to use only the lists bundled inside the extension.
 */
globalThis.HEARTH_CONFIG = {
  BRAND: "Hearth",
  LIST_URL: "https://raw.githubusercontent.com/joshi-arjun/hearth/main/data",
  SITE_URL: "https://joshi-arjun.github.io/hearth/",                 // e.g. "https://<your-github-name>.github.io/<repo>/"
  REPORT_URL: "https://github.com/joshi-arjun/hearth/issues/new?template=report-ai-channel.yml",               // e.g. "https://github.com/<you>/<repo>/issues/new?template=report-ai-channel.yml"
  LIST_REFRESH_MINUTES: 360
};
