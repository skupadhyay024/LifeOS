import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdtempSync,
  mkdirSync,
  rmSync,
  writeFileSync,
  copyFileSync,
  chmodSync,
  appendFileSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";

const guides = [
  "README.md",
  "AGENTS.md",
  "CHANGELOG.md",
  "docs/architecture.md",
  "docs/database.md",
  "docs/development.md",
  "docs/security.md",
  "docs/features.md",
  "docs/fitness.md",
];
const checker = "scripts/docs-check.mjs";
function fixture(t, initial = false) {
  const dir = mkdtempSync(join(tmpdir(), "lifeos-docs-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const env = {
    PATH: process.env.PATH,
    HOME: dir,
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: "/dev/null",
  };
  function run(bin, args, extra = {}) {
    const result = spawnSync(bin, args, {
      cwd: dir,
      encoding: "utf8",
      env: { ...env, ...extra },
    });
    if (result.error) throw result.error;
    return { code: result.status, log: result.stdout + result.stderr };
  }
  function git(...args) {
    const r = run("git", args);
    assert.equal(r.code, 0, r.log);
    return r.log.trim();
  }
  function write(name, data) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    writeFileSync(join(dir, name), data);
  }
  function modify(...names) {
    for (const name of names) appendFileSync(join(dir, name), "\nUpdate.\n");
  }
  const check = (args = [], extra = {}) =>
    run(process.execPath, [checker, ...args], extra);
  function commit() {
    git("add", "-A");
    git("commit", "-qm", "fixture");
  }
  git("init", "-q");
  git("config", "user.name", "Fixture");
  git("config", "user.email", "test@example.invalid");
  for (const name of guides) write(name, "# Guide\n");
  for (const name of [
    checker,
    "scripts/install-hooks.mjs",
    ".githooks/pre-commit",
    ".githooks/commit-msg",
  ]) {
    write(name, "");
    copyFileSync(name, join(dir, name));
  }
  chmodSync(join(dir, ".githooks/pre-commit"), 0o755);
  chmodSync(join(dir, ".githooks/commit-msg"), 0o755);
  symlinkSync(
    resolve("scripts/security.mjs"),
    join(dir, "scripts/security.mjs"),
  );
  write("src/page.tsx", "// example\n");
  write("docs/exemptions.json", "[]\n");
  if (!initial) commit();
  return { run, git, write, modify, check, commit };
}
function pass(result) {
  assert.equal(result.code, 0, result.log);
}
function fail(result, pattern) {
  assert.equal(result.code, 1, result.log);
  assert.match(result.log, pattern);
}

test("ordinary edits, untracked source and schema have different guide requirements", (t) => {
  const f = fixture(t);
  pass(f.check());
  f.modify("src/page.tsx");
  f.write("firestore.template.rules", "rules");
  f.write("src/WorkoutMode.tsx", "example");
  const result = f.check();
  for (const name of [
    "features.md",
    "fitness.md",
    "database.md",
    "CHANGELOG.md",
  ])
    fail(result, new RegExp(name));
  f.modify(
    "docs/features.md",
    "docs/fitness.md",
    "docs/database.md",
    "CHANGELOG.md",
  );
  pass(f.check());
  f.write("sw.js", "worker");
  fail(f.check(), /architecture.md/);
});

test("staged hook rejects undocumented changes even with unstaged docs, then accepts a valid index", (t) => {
  const f = fixture(t);
  pass(f.run(process.execPath, ["scripts/install-hooks.mjs"]));
  assert.equal(f.git("config", "--local", "core.hooksPath"), ".githooks");
  f.modify("src/page.tsx");
  f.git("add", "src/page.tsx");
  f.modify("docs/features.md", "CHANGELOG.md");
  fail(f.run("git", ["commit", "-qm", "blocked"]), /features.md/);
  f.git("add", "docs/features.md", "CHANGELOG.md");
  f.write("README.md", "[broken](gone.md)");
  pass(f.check(["--staged"]));
  fail(f.check(), /gone.md/);
  f.git("commit", "-qm", "valid");
  f.write("firestore.rules", "fixture");
  f.git("add", "firestore.rules");
  fail(f.check(["--staged"]), /Do not commit/);
});

test("links, images, headings, reference definitions, HTML, code examples and deleted paths", (t) => {
  const f = fixture(t);
  f.write("docs/two words.md", "# Working heading\n");
  f.write(
    "README.md",
    "[page](docs/two%20words.md#working-heading)\n[code](src/page.tsx)\n```md\n[ignore](missing.md)\n```\n",
  );
  pass(f.check());
  f.write(
    "README.md",
    '[bad](docs/features.md#wrong)\n![image](lost.png)\n[ref]: no.md\n<a href="other.md">test</a>\nSee `src/page.tsx`.',
  );
  f.git("rm", "-q", "src/page.tsx");
  f.modify("docs/features.md", "CHANGELOG.md");
  const r = f.check();
  for (const p of [
    /wrong/,
    /lost.png/,
    /no.md/,
    /other.md/,
    /broken reference src\/page.tsx/,
  ])
    fail(r, p);
  f.git("rm", "-q", "docs/database.md");
  fail(f.check(), /Missing required guide/);
});

test("exemptions are justified, new, path-specific and cannot hide broken links", (t) => {
  const f = fixture(t);
  f.modify("src/page.tsx");
  const exempt = (reason) =>
    f.write(
      "docs/exemptions.json",
      JSON.stringify([{ file: "src/page.tsx", reason }]),
    );
  exempt("skip");
  fail(f.check(), /Invalid exemption/);
  exempt("Rewrap a long comment only, with no behavior change.");
  pass(f.check());
  f.write("README.md", "[bad](gone.md)");
  fail(f.check(), /gone.md/);
  f.write("README.md", "# Guide\n");
  f.commit();
  f.modify("src/page.tsx");
  fail(f.check(), /features.md/);
});

test("CI covers a multi-commit range independently of working edits", (t) => {
  const f = fixture(t);
  const base = f.git("rev-parse", "HEAD");
  f.modify("src/page.tsx");
  f.commit();
  f.modify("docs/features.md");
  f.commit();
  f.modify("CHANGELOG.md");
  fail(f.check([], { DOCS_BASE: base }), /CHANGELOG.md/);
  f.commit();
  pass(f.check([], { DOCS_BASE: base }));
  pass(f.check([], { DOCS_BASE: "0".repeat(40) }));
  fail(
    f.check([], { DOCS_BASE: "f".repeat(40) }),
    /unknown|bad object|bad revision/i,
  );
});

test("initial commit, renames and tooling edits", (t) => {
  const f = fixture(t, true);
  f.git("add", "-A");
  pass(f.check(["--staged"]));
  f.commit();
  f.git("mv", "src/page.tsx", "src/WorkoutMode.tsx");
  const r = f.check();
  fail(r, /features.md/);
  fail(r, /fitness.md/);
  f.modify("scripts/install-hooks.mjs");
  fail(f.check(), /development.md/);
});

test("clean checkout catches a commit that skipped the hook", (t) => {
  const f = fixture(t);
  f.modify("src/page.tsx");
  f.commit();
  fail(f.check(), /features.md/);
});
test("invalid reference labels and deleted file mentions are detected", (t) => {
  const f = fixture(t);
  f.write("README.md", "Use [the guide][missing] and see src/page.tsx.");
  f.git("rm", "-q", "src/page.tsx");
  f.modify("docs/features.md", "CHANGELOG.md");
  const result = f.check();
  fail(result, /undefined link label/);
  fail(result, /broken reference src\/page.tsx/);
});
