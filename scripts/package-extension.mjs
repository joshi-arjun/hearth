#!/usr/bin/env node
// Copies the registries into the extension and zips it for the Chrome Web Store / Firefox Add-ons.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const ext = path.join(ROOT, "extension");
for (const f of ["creators.json", "ai-channels.json"]) fs.copyFileSync(path.join(ROOT, "data", f), path.join(ext, "data", f));
const { version } = JSON.parse(fs.readFileSync(path.join(ext, "manifest.json"), "utf8"));
const dist = path.join(ROOT, "dist");
fs.mkdirSync(dist, { recursive: true });
const zip = path.join(dist, `hearth-extension-${version}.zip`);
fs.rmSync(zip, { force: true });
execFileSync("zip", ["-qr", zip, ".", "-x", "*.DS_Store", "lib/package.json"], { cwd: ext, stdio: "inherit" });
console.log(`packaged ${path.relative(ROOT, zip)}`);
