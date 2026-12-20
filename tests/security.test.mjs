import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  writeFileSync,
  mkdirSync,
  rmSync,
  copyFileSync,
  chmodSync,
  symlinkSync,
} from "node:fs";
import { join, dirname, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";

const scanner = resolve("scripts/security.mjs");
function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), "lifeos-security-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  function run(bin, args, env = {}) {
    const r = spawnSync(bin, args, {
      cwd: dir,
      encoding: "utf8",
      env: {
        PATH: process.env.PATH,
        HOME: dir,
        GIT_CONFIG_GLOBAL: "/dev/null",
        GIT_CONFIG_NOSYSTEM: "1",
        ...env,
      },
    });
    if (r.error) throw r.error;
    return { code: r.status, output: r.stdout + r.stderr };
  }
  function git(...args) {
    const r = run("git", args);
    assert.equal(r.code, 0, "Git fixture setup failed");
    return r.output.trim();
  }
  function write(file, contents) {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    writeFileSync(join(dir, file), contents);
  }
  git("init", "-q");
  git("config", "user.name", "Fixture");
  git("config", "user.email", "test@example.invalid");
  copyFileSync(".gitignore", join(dir, ".gitignore"));
  write("README.md", "# Demo");
  git("add", ".gitignore", "README.md");
  git("commit", "-qm", "Initial fixture");
  const scan = (mode, env) => run(process.execPath, [scanner, mode], env);
  return { dir, run, git, write, scan };
}
function blocked(result, pattern, value) {
  assert.equal(result.code, 1);
  assert.ok(
    !result.output.includes(value),
    "Scanner disclosed a matched value",
  );
  assert.match(result.output, pattern);
}

test("hooks reject staged secrets and commit messages without echoing values", (t) => {
  const f = fixture(t);
  mkdirSync(join(f.dir, "scripts"));
  mkdirSync(join(f.dir, ".githooks"));
  symlinkSync(scanner, join(f.dir, "scripts/security.mjs"));
  f.write(
    "scripts/docs-check.mjs",
    "// Documentation hook is covered separately.",
  );
  for (const hook of [".githooks/pre-commit", ".githooks/commit-msg"]) {
    copyFileSync(hook, join(f.dir, hook));
    chmodSync(join(f.dir, hook), 0o755);
  }
  f.git("config", "core.hooksPath", ".githooks");
  const synthetic = ["npm", "Z".repeat(36)].join("_");
  f.write("README.md", synthetic);
  f.git("add", "README.md");
  f.write("README.md", "# Safe");
  blocked(f.run("git", ["commit", "-qm", "fixture"]), /npm/, synthetic);
  f.git("add", "README.md");
  const contact = ["fixture", "dummy.localhost"].join("@");
  blocked(f.run("git", ["commit", "-qm", contact]), /personal email/, contact);
  f.git("commit", "-qm", "Safe placeholder");
});

test("history checks deleted files, messages and intermediate commits", (t) => {
  const f = fixture(t);
  const base = f.git("rev-parse", "HEAD");
  const synthetic = "TEST_ONLY_" + "DUMMY".repeat(4);
  f.write("temporary.txt", ["password", synthetic].join("="));
  f.git("add", "temporary.txt");
  f.git("commit", "-qm", ["token", synthetic].join("="));
  f.git("rm", "-q", "temporary.txt");
  f.git("commit", "-qm", "Clean fixture");
  assert.equal(f.scan("--tracked").code, 0);
  for (const r of [
    f.scan("--history"),
    f.scan("--worktree", { DOCS_BASE: base }),
  ]) {
    blocked(r, /credential assignment/, synthetic);
    assert.match(r.output, /commit message/);
    assert.match(r.output, /temporary.txt/);
  }
});
test("private files are ignored and force-added files are blocked", (t) => {
  const f = fixture(t);
  for (const file of [
    ".lifeos.local",
    "firestore.rules",
    ".env.production",
    "private/notes.txt",
    "keys/service-account.json",
    "records/data.json",
    "backup.p12",
  ]) {
    f.write(file, "synthetic fixture");
    f.git("check-ignore", file);
    f.git("add", "-f", file);
  }
  const r = f.scan("--staged");
  assert.equal(r.code, 1);
  assert.equal(r.output.match(/private file/g)?.length, 7);
});
test("only placeholders belong in the environment example", (t) => {
  const f = fixture(t);
  f.write(".env.example", "PROJECT=YOUR_PROJECT_ID");
  f.git("add", ".env.example");
  assert.equal(f.scan("--staged").code, 0);
  const unsafe = "not-a-placeholder";
  f.write(".env.example", "PROJECT=" + unsafe);
  f.git("add", ".env.example");
  blocked(f.scan("--staged"), /non-placeholder/, unsafe);
});
test("private data patterns and unreviewed assets fail closed", (t) => {
  const f = fixture(t);
  const sample = JSON.stringify({ k: 4, name: "Fixture", amount: 123 });
  f.write("dist/assets/config.js", sample);
  f.write("dist/notes.md", "dummy");
  const r = f.scan("--assets");
  blocked(r, /unexpected public asset/, sample);
  assert.match(r.output, /possible financial data/);
  assert.match(r.output, /possible database record/);
});
