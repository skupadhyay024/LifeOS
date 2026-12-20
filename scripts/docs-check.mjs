// Dependency-free so the hook can run before npm ci.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path/posix";

const git = (...args) =>
  execFileSync("git", args, {
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  });
const paths = (...args) =>
  git(...args)
    .split("\0")
    .filter(Boolean);
const required = [
  "AGENTS.md",
  "README.md",
  "CHANGELOG.md",
  "docs/architecture.md",
  "docs/database.md",
  "docs/development.md",
  "docs/fitness.md",
  "docs/features.md",
  "docs/security.md",
];
const privateFile =
  /^(?:\.lifeos\.local$|firestore\.rules$|\.firebase\/|\.env(?!\.example$)(?:\.|$))/;
const ignored = (file) =>
  privateFile.test(file) || /^(dist|node_modules)\//.test(file);
const exemptions = "docs/exemptions.json";

function requirements(file) {
  if (/\.md$/i.test(file) || file === exemptions || ignored(file)) return [];
  if (
    /^(?:scripts\/security\.mjs|\.gitignore|\.env\.example|\.githooks\/.+)$/.test(
      file,
    )
  )
    return ["docs/security.md", "docs/development.md"];
  if (/^(scripts\/|tests\/|\.githooks\/|\.github\/|\.gitignore$)/.test(file))
    return ["docs/development.md"];
  const docs = ["CHANGELOG.md"];
  if (/^firestore.*\.rules$|^migrations\//.test(file))
    docs.push("docs/database.md");
  else if (
    /^(deploy\.sh|package(-lock)?\.json|tsconfig\.json|firebase\.json)$/.test(
      file,
    )
  )
    docs.push("docs/development.md");
  else if (
    /^(sw\.js|vite\.config\.js|src\/main\.tsx|index\.html)$|^public\//.test(
      file,
    )
  )
    docs.push("docs/architecture.md");
  else if (
    /^src\/(WorkoutMode|BulkExercises|offline|exercises|template)\./.test(file)
  )
    docs.push("docs/fitness.md");
  else if (/^src\/Documents\./.test(file))
    docs.push("docs/features.md", "docs/database.md");
  else if (file.startsWith("src/")) docs.push("docs/features.md");
  else docs.push("docs/development.md");
  return docs;
}

function check() {
  const args = process.argv.slice(2);
  const staged = args[0] === "--staged";
  if (args.length && (!staged || args.length !== 1))
    throw Error("Usage: docs-check.mjs [--staged]");
  if (git("rev-parse", "--show-prefix").trim())
    throw Error("Run from the LifeOS repository root.");
  let base = staged ? "" : process.env.DOCS_BASE;
  // On a clean checkout, also guard deployment of a commit made without hooks.
  if (!staged && !base && git("rev-parse", "--revs-only", "HEAD").trim()) {
    const pending = [
      ...paths("diff", "--name-only", "-z", "HEAD", "--"),
      ...paths("ls-files", "--others", "--exclude-standard", "-z"),
    ];
    if (!pending.some((file) => !ignored(file))) {
      base = git("rev-parse", "--revs-only", "HEAD^").trim() || "0".repeat(40);
    }
  }
  const ci = !!base;
  const initial = ci
    ? /^0+$/.test(base)
    : !git("rev-parse", "--revs-only", "HEAD").trim();
  if (ci && !/^[0-9a-f]{40,64}$/.test(base))
    throw Error("DOCS_BASE must be a full commit SHA.");
  const list = staged
    ? paths("ls-files", "-z")
    : ci
      ? paths("ls-tree", "-r", "--name-only", "-z", "HEAD")
      : paths(
          "ls-files",
          "-z",
          "--cached",
          "--others",
          "--exclude-standard",
        ).filter((f) => existsSync(f));
  const files = new Set(list);
  const read = (file) =>
    staged || ci
      ? git("show", (staged ? ":" : "HEAD:") + file)
      : readFileSync(file, "utf8");
  const changed = new Set(
    initial
      ? list
      : paths(
          "diff",
          "--no-renames",
          "--name-only",
          "-z",
          ...(staged ? ["--cached", "HEAD"] : ci ? [base, "HEAD"] : ["HEAD"]),
          "--",
        ),
  );
  if (!staged && !ci)
    for (const file of paths(
      "ls-files",
      "--others",
      "--exclude-standard",
      "-z",
    ))
      changed.add(file);
  const errors = [];
  for (const file of required)
    if (!files.has(file) || !read(file).trim())
      errors.push("Missing required guide: " + file);
  const deleted = new Set(
    [...changed].filter((f) => !ignored(f) && !files.has(f)),
  );
  const docs = new Map();
  for (const file of files)
    if (/\.md$/i.test(file) && !ignored(file)) docs.set(file, read(file));
  checkLinks(docs, files, deleted, errors);

  // Only new, path-specific entries can excuse this diff. Old reasons never carry forward.
  const waivers = new Set();
  if (files.has(exemptions)) {
    const entries = JSON.parse(read(exemptions));
    if (!Array.isArray(entries)) throw Error(exemptions + " must be an array.");
    let previous = [];
    if (!initial && changed.has(exemptions)) {
      const ref = ci ? base : "HEAD";
      if (git("ls-tree", "--name-only", ref, "--", exemptions).trim())
        previous = JSON.parse(git("show", ref + ":" + exemptions));
    }
    for (const item of entries) {
      if (
        typeof item?.file !== "string" ||
        typeof item.reason !== "string" ||
        item.reason.trim().length < 20 ||
        /[*?]/.test(item.file)
      ) {
        errors.push(
          "Invalid exemption: give an exact file and a specific reason (20+ characters).",
        );
        continue;
      }
      if (
        changed.has(exemptions) &&
        !previous.some(
          (old) => old.file === item.file && old.reason === item.reason,
        )
      ) {
        if (
          !initial &&
          (!changed.has(item.file) || !requirements(item.file).length)
        )
          errors.push(
            "Exemption must name a changed source file: " + item.file,
          );
        else waivers.add(item.file);
      }
    }
  }
  for (const file of changed) {
    if (
      (staged || (ci && !initial)) &&
      privateFile.test(file) &&
      files.has(file)
    )
      errors.push("Do not commit local Firebase or environment state: " + file);
    if (waivers.has(file)) {
      console.log("Documentation exemption: " + file);
      continue;
    }
    for (const doc of requirements(file)) {
      if (!changed.has(doc) || !docs.get(doc)?.trim())
        errors.push(file + " requires an update to " + doc);
    }
  }
  if (errors.length) throw Error([...new Set(errors)].join("\n"));
  console.log(
    "Documentation OK (" +
      (staged ? "index" : ci ? "commit range" : "working tree") +
      ", " +
      docs.size +
      " Markdown files).",
  );
}

function checkLinks(docs, files, deleted, errors) {
  const anchors = new Map();
  for (const [file, text] of docs) {
    const ids = new Set();
    const body = text.replace(
      /^`{3}[^\n]*\n[\s\S]*?^`{3,}.*$|^~~~[^\n]*\n[\s\S]*?^~~~.*$/gm,
      "",
    );
    docs.set(file, body);
    for (const match of body.matchAll(/^ {0,3}#{1,6}\s+(.+?)\s*#*$/gm)) {
      const slug = match[1]
        .trim()
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s_-]/gu, "")
        .replace(/\s/g, "-");
      let id = slug;
      for (let n = 1; ids.has(id); n++) id = slug + "-" + n;
      ids.add(id);
    }
    for (const m of body.matchAll(
      /<(?:a|h[1-6])\s+[^>]*(?:id|name)=["']([^"']+)/gi,
    ))
      ids.add(m[1]);
    anchors.set(file, ids);
  }
  const folders = new Set(["."]);
  for (const f of files)
    for (let d = path.dirname(f); d !== "."; d = path.dirname(d))
      folders.add(d);
  for (const [file, text] of docs) {
    const resolve = (target) =>
      path
        .normalize(
          target.startsWith("/")
            ? target.slice(1)
            : path.join(path.dirname(file), target),
        )
        .replace(/\/$/, "") || ".";
    const problem = (target) =>
      errors.push(file + ": broken reference " + target);
    function link(raw) {
      if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(raw)) return;
      try {
        const [before, fragment] = raw.split("#");
        const target = decodeURIComponent(before.split("?")[0]);
        const dest = target ? resolve(target) : file;
        if (!files.has(dest) && !folders.has(dest)) problem(raw);
        else if (
          fragment &&
          anchors.has(dest) &&
          !anchors.get(dest).has(decodeURIComponent(fragment))
        )
          problem(raw);
      } catch {
        problem(raw);
      }
    }
    const plain = text.replace(/`([^`\n]+)`/g, (_, ref) => {
      const local = resolve(ref);
      if (
        deleted.has(ref) ||
        deleted.has(local) ||
        (/^(?:(?:\.\.?\/|src\/|docs\/|scripts\/|tests\/|public\/|\.github\/|\.githooks\/)[^\s]+\.[\w-]+|[\w.-]+\.(?:md|tsx?|m?js|css|sh|html))$/.test(
          ref,
        ) &&
          !files.has(ref) &&
          !files.has(local))
      )
        problem(ref);
      return "code";
    });
    for (const m of plain.matchAll(
      /\]\(\s*(?:<([^>]+)>|((?:[^\s()]|\([^()]*\))+))(?:\s+["'][^\n]*?["'])?\s*\)/g,
    ))
      link(m[1] ?? m[2]);
    for (const m of plain.matchAll(/^\s*\[[^\]]+\]:\s*(?:<([^>]+)>|(\S+))/gm))
      link(m[1] ?? m[2]);
    for (const m of plain.matchAll(
      /<(?:a|img)\s+[^>]*(?:href|src)=["']([^"']+)/gi,
    ))
      link(m[1]);
    const labels = new Set(
      [...plain.matchAll(/^ {0,3}\[([^\]]+)\]:/gm)].map((m) =>
        m[1].toLowerCase(),
      ),
    );
    for (const match of plain.matchAll(/\[([^\]\n]*)\]\[([^\]\n]*)\]/g)) {
      const label = match[2] || match[1];
      if (!labels.has(label.toLowerCase()))
        problem("undefined link label " + label);
    }
    if (deleted.size) {
      for (const token of plain.split(/[\s"'()<>,;]+/)) {
        const ref = token.replace(/[.:!?]+$/, "");
        if (deleted.has(ref) || deleted.has(resolve(ref))) problem(ref);
      }
    }
  }
}

try {
  check();
} catch (error) {
  console.error(
    "Documentation validation failed:\n" + (error.stderr || error.message),
  );
  process.exitCode = 1;
}
