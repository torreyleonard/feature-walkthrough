// Install in a clean home, repeat, then check that neither agent loses edits.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { appendFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const home = mkdtempSync(join(tmpdir(), "walkthrough test "));
const env = { ...process.env, HOME: home, USERPROFILE: home,
  CODEX_HOME: join(home, ".codex"), CLAUDE_CONFIG_DIR: join(home, ".claude") };
const install = () => spawnSync(process.execPath, ["install.mjs"], { env, encoding: "utf8" });
const read = path => readFileSync(path, "utf8").replace(/\r\n/g, "\n");
const [codex, claude] = [".agents", ".claude"].map(dir =>
  join(home, dir, "skills", "feature-walkthrough", "SKILL.md"));

try {
  for (let run = 0; run < 2; run++) {
    const result = install();
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Verified local narration/);
    for (const file of [codex, claude]) assert.equal(read(file), read("SKILL.md"));
    console.log(result.stdout);
    env.UV_OFFLINE = "1";
  }

  appendFileSync(claude, "\nMy narration preference.\n");
  const edited = install();
  assert.notEqual(edited.status, 0);
  assert.match(edited.stderr, /Existing skill left untouched/);
  assert.match(read(claude), /My narration preference/);
  assert.equal(read(codex), read("SKILL.md"));
  console.log("Local preferences preserved.");
} finally {
  rmSync(home, { recursive: true, force: true });
}
