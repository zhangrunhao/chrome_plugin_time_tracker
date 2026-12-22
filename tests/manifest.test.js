import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("declares only the runtime permissions and HTTP(S) content injection", async () => {
  const manifest = JSON.parse(await readFile("manifest.json", "utf8"));

  assert.equal(manifest.name, "WebTrace");
  assert.equal(manifest.version, "1.3.0");
  const pkg = JSON.parse(await readFile("package.json", "utf8"));
  const lock = JSON.parse(await readFile("package-lock.json", "utf8"));
  assert.equal(pkg.version, manifest.version);
  assert.equal(lock.version, manifest.version);
  assert.equal(lock.packages[""].version, manifest.version);
  assert.equal(
    manifest.description,
    "WebTrace 在本机统计你配置的网站打开次数与有效观看时长，提供可按周回看的 14 天双线趋势和访问明细。",
  );
  assert.equal(manifest.minimum_chrome_version, "102");
  assert.deepEqual(
    [...manifest.permissions].sort(),
    ["idle", "storage", "unlimitedStorage", "webNavigation"],
  );
  assert.deepEqual([...manifest.host_permissions].sort(), ["http://*/*", "https://*/*"]);
  assert.deepEqual(
    [...manifest.content_scripts[0].matches].sort(),
    ["http://*/*", "https://*/*"],
  );
  assert.equal(manifest.content_scripts.length, 1);
  assert.deepEqual(manifest.content_scripts[0].js, [
    "src/content/timer-model.js", "src/content/timer-view.js", "content.js",
  ]);
  assert.equal(manifest.content_scripts[0].run_at, "document_idle");
  assert.notEqual(manifest.content_scripts[0].all_frames, true);
  assert.equal("web_accessible_resources" in manifest, false);
  assert.equal("css" in manifest.content_scripts[0], false);
  assert.deepEqual(manifest.background, {
    service_worker: "background.js",
    type: "module",
  });
  assert.deepEqual(manifest.icons, {
    "16": "images/icon_16.png",
    "32": "images/icon_32.png",
    "48": "images/icon_48.png",
    "128": "images/icon_128.png",
  });
  assert.equal("default_popup" in manifest.action, false);
});
