#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

// 1. JS syntax check across all scripts + service worker
const jsDir = path.join(root, "js");
const jsFiles = fs.readdirSync(jsDir).filter((f) => f.endsWith(".js")).map((f) => path.join(jsDir, f));
jsFiles.push(path.join(root, "sw.js"));
for (const file of jsFiles) {
  execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
}
console.log(`✓ Syntax checked ${jsFiles.length} JS files`);

// 2. Verify every sw.js PRECACHE_URLS entry exists on disk
const swSrc = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const precacheMatch = swSrc.match(/const PRECACHE_URLS = \[([\s\S]*?)\];/);
assert.ok(precacheMatch, "PRECACHE_URLS block missing in sw.js");
const precacheEntries = [...precacheMatch[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
assert.ok(precacheEntries.length >= 20, "Unexpectedly few PRECACHE_URLS entries");
for (const rel of precacheEntries) {
  if (rel === "./") continue;
  const full = path.join(root, rel);
  assert.ok(fs.existsSync(full), `Missing precached asset on disk: ${rel}`);
}
console.log(`✓ Verified ${precacheEntries.length} sw.js precache entries exist on disk`);

// 3. Verify index.html script tags, controls, and data-saver-opt bindings match app.js MODE_META
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const appSrc = fs.readFileSync(path.join(root, "js/app.js"), "utf8");

const scriptSrcs = [...html.matchAll(/<script\s+src="([^"]+)"/g)].map((m) => m[1]);
assert.ok(scriptSrcs.length >= 10, "Missing <script> includes in index.html");
for (const s of scriptSrcs) {
  assert.ok(fs.existsSync(path.join(root, s)), `Missing script referenced by index.html: ${s}`);
}

const modeMetaBlock = appSrc.match(/const MODE_META = \{([\s\S]*?)\n  \};/);
assert.ok(modeMetaBlock, "MODE_META block missing in js/app.js");
const modeIds = new Set([...modeMetaBlock[1].matchAll(/^\s+([a-z0-9_]+):\s+\["/gm)].map((m) => m[1]));
assert.equal(modeIds.size, 176, `Expected 176 modes in MODE_META, found ${modeIds.size}`);

const optAttrs = [...html.matchAll(/data-saver-opt="([^"]+)"/g)].map((m) => m[1]);
assert.ok(optAttrs.length >= 8, "Missing contextual data-saver-opt rows");
for (const attr of optAttrs) {
  for (const id of attr.split(",")) {
    assert.ok(modeIds.has(id), `data-saver-opt references unknown mode ID: ${id}`);
  }
}

for (const reqId of ["btn-fav", "opt-favorites-only", "opt-audio-vol", "opt-photos-input", "opt-aspect", "opt-maze-overlay"]) {
  assert.ok(html.includes(`id="${reqId}"`), `Required control missing from index.html: #${reqId}`);
}
console.log(`✓ Verified 176 catalog modes, ${scriptSrcs.length} script includes, and all contextual controls`);

// 4. Verify WebGL context-loss + restore recovery hooks exist in both gl-win95.js and aa-shaders.js
for (const glFile of ["js/gl-win95.js", "js/aa-shaders.js"]) {
  const src = fs.readFileSync(path.join(root, glFile), "utf8");
  assert.ok(src.includes("webglcontextlost"), `${glFile} missing webglcontextlost handler`);
  assert.ok(src.includes("webglcontextrestored"), `${glFile} missing webglcontextrestored handler`);
}
console.log("✓ Verified WebGL context-loss & restore recovery hooks");

// 5. Verify IndexedDB photo persistence in app.js
assert.ok(appSrc.includes("starfield_photos_v1") && appSrc.includes("hydrateCustomPhotosFromDB"), "Missing IndexedDB photo persistence in app.js");
console.log("✓ Verified IndexedDB custom photo persistence");
console.log("ALL WEB INTEGRITY CHECKS PASSED");
