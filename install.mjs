#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync,
         renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

const name = "feature-walkthrough";
const source = dirname(fileURLToPath(import.meta.url));
const readSkill = path => readFileSync(path, "utf8").replace(/\r\n/g, "\n");
const skill = readSkill(join(source, "SKILL.md"));
const files = JSON.parse(readFileSync(join(source, "artifacts.json")));
const platform = process.platform + "-" + process.arch;
const target = files.platforms[platform];
const windows = process.platform === "win32";
const exe = windows ? ".exe" : "";
const root = join(homedir(), "." + name);
const venv = join(root, "venv");
const bin = join(venv, windows ? "Scripts" : "bin");
const python = join(bin, "python" + exe);
const stamp = join(root, "skill.sha256");
const sha = data => createHash("sha256").update(data).digest("hex");
const releases = "https://github.com/";

async function download(url, path, hash) {
  if (existsSync(path) && sha(readFileSync(path)) === hash) return;
  const res = await fetch(url, { signal: AbortSignal.timeout(300000) });
  if (!res.ok) throw Error("Download failed (" + res.status + ") for " + url);
  const data = Buffer.from(await res.arrayBuffer());
  if (sha(data) !== hash) throw Error("Checksum mismatch for " + url);
  writeFileSync(path + ".part", data, { mode: 0o600 });
  renameSync(path + ".part", path);
}

function destinations() {
  const codex = process.env.CODEX_HOME || join(homedir(), ".codex");
  const claude = process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude");
  const file = dir => join(dir, "skills", name, "SKILL.md");
  const paths = [existsSync(file(codex)) ? file(codex) : file(join(homedir(), ".agents")), file(claude)];
  // Recognize the original skill-only release and the last installed version.
  const known = new Set([sha(skill), "21eca8add5880440ff1935f6fa2645d6ea7a2091468ef4b375491e802c2b1d1f"]);
  if (existsSync(stamp)) known.add(readFileSync(stamp, "utf8").trim());
  const updates = new Set();
  for (const path of paths) {
    if (existsSync(path)) {
      const current = sha(readSkill(path));
      if (current === sha(skill)) continue;
      if (!known.has(current) || existsSync(join(dirname(path), ".git")))
        throw Error("Existing skill left untouched. Back up local edits before replacing " + path);
      updates.add(realpathSync(path));
    } else {
      updates.add(path);
    }
  }
  return updates;
}

async function runtime(tmp) {
  const cache = join(root, "packages");
  const models = join(root, "models");
  for (const dir of [cache, models]) mkdirSync(dir, { recursive: true, mode: 0o700 });
  console.log("Preparing private Python 3.12 and speech libraries...");
  const archive = join(cache, target.archive);
  await download(releases + "astral-sh/uv/releases/download/" + files.uv + "/" + target.archive,
                 archive, target.uv);
  execFileSync("tar", ["-xf", archive, "-C", tmp]);
  const uv = windows ? join(tmp, "uv.exe") : join(tmp, target.archive.replace(".tar.gz", ""), "uv");
  const run = args => execFileSync(uv, ["--quiet", "--no-config", ...args], {
    cwd: tmp, stdio: "inherit", env: {
      ...process.env, UV_PYTHON_INSTALL_DIR: join(root, "python"),
      UV_PYTHON_BIN_DIR: join(root, "python-bin"), UV_CACHE_DIR: join(tmp, "cache"),
      UV_NO_PROGRESS: "1", UV_LINK_MODE: "copy", RUST_LOG: "error"
    }
  });
  if (!existsSync(python)) {
    run(["venv", "--managed-python", "--python", "3.12", "--no-project", venv]);
  }
  run(["pip", "install", "--python", python, "--only-binary", ":all:", "--require-hashes",
       "-r", join(source, "requirements.txt")]);

  console.log("Preparing Kokoro, FFmpeg and ffprobe...");
  const media = ["ffmpeg", "ffprobe"];
  await Promise.all([
    ...Object.entries(files.models).map(([file, hash]) => download(
      releases + "thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/" + file,
      join(models, file), hash)),
    ...media.map(async tool => {
      const file = tool + "-" + platform + ".gz";
      const gz = join(cache, file);
      await download(releases + "eugeneware/ffmpeg-static/releases/download/" + files.ffmpeg + "/" + file,
                     gz, target[tool]);
      const dest = join(bin, tool + exe);
      const data = gunzipSync(readFileSync(gz));
      if (existsSync(dest) && readFileSync(dest).equals(data)) return;
      writeFileSync(dest + ".part", data, { mode: 0o755 });
      renameSync(dest + ".part", dest);
    })
  ]);
}

// Exercise the two recipes that the agent will actually use. Never capture a screen during setup.
function check(tmp) {
  console.log("Testing offline speech and MP4 export...");
  for (const [, filename, code] of skill.matchAll(/^```python\n# ((?:speak|finish)\.py)\n([\s\S]*?)\n```/gm)) {
    writeFileSync(join(tmp, filename), code);
  }
  const options = { cwd: tmp, env: { ...process.env, WALKTHROUGH_VOICE: "am_fenrir" } };
  writeFileSync(join(tmp, "lines.json"), JSON.stringify({ ready: "Your walkthrough is ready." }));
  execFileSync(python, ["-I", "speak.py", "lines.json"], options);
  execFileSync(join(bin, "ffmpeg" + exe), ["-v", "error", "-f", "lavfi", "-i",
               "color=size=320x180:rate=30:duration=4", "-c:v", "libx264", "test.mp4"], options);
  const take = { file: "test.mp4", voice: [[0.2, "ready.wav"]] };
  writeFileSync(join(tmp, "plan.json"), JSON.stringify({ takes: [take] }));
  execFileSync(python, ["-I", "finish.py", "plan.json", "result.mp4"], options);
  console.log("Verified local narration and H.264 / AAC export.");
}

async function install() {
  if (!target) throw Error("No automatic setup for " + platform + ". Use the manual install in the README.");
  const updates = destinations();
  const tmp = mkdtempSync(join(tmpdir(), name + "-"));
  try {
    await runtime(tmp);
    check(tmp);
    for (const path of updates) {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path + ".part", skill, { flag: "wx" });
      renameSync(path + ".part", path);
    }
    writeFileSync(stamp, sha(skill));
    console.log("Ready for Codex and Claude Code. Start a new session.");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

install().catch(error => {
  console.error(error.message);
  if (error.cause) console.error(error.cause.message);
  process.exitCode = 1;
});
