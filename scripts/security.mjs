import { execFileSync } from "node:child_process";
import { readFileSync, existsSync, lstatSync, readdirSync } from "node:fs";
import { extname } from "node:path";
import { lintSource } from "@secretlint/core";
import { recommendedRules } from "@secretlint/core/builtin";

// Do not log input, match data, Git stderr or exception messages.
const config = {
  rules: recommendedRules
    .filter((rule) => !rule.meta.id.endsWith("filter-comments"))
    .map((rule) => ({ id: rule.meta.id, rule })),
};
const git = (...args) =>
  execFileSync("git", args, {
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 128 * 1024 * 1024,
  });
const entries = (...args) =>
  git(...args)
    .toString()
    .split("\0")
    .filter(Boolean);
const email = /[\w.+%-]{1,80}@([\w.-]{1,200}\.[a-z]{2,24})\b/gi;
const dummy =
  /^(?:[\w.-]+\.)?(?:example\.(?:com|net|org)|[\w.-]+\.(?:invalid|test|example))$/i;
const privatePath =
  /(?:^|\/)(?:\.env(?:\..*)?|\.lifeos\.local.*|\.firebase|\.firebaserc|\.runtimeconfig\.json|\.npmrc|\.netrc|\.aws|\.ssh|\.gnupg|firestore\.rules|secrets|private|backups|exports|records|private-data|id_(?:rsa|ed25519).*|[^/]*(?:firebase-adminsdk|service[-_]?account|credentials|secrets)[^/]*\.json|[^/]+\.(?:pem|key|p8|p12|pfx|jks|keystore|kdbx|db|sqlite\d*|dump|sql|bak|csv|xlsx|pdf))(?:\/|$)/i;
const patterns = [
  [
    "github token",
    /\b(?:gh[pousr]_[a-zA-Z0-9_]{36,}|github_pat_[a-zA-Z0-9_]{40,})\b/,
  ],
  ["cloud access key", /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],
  ["secret API token", /\bsk-(?:proj-)?[a-zA-Z0-9_-]{20,}/],
  ["private key", /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/],
  ["admin credential", /["']type["']\s*:\s*["']service_account["']/i],
  ["API key", /\bAIza[\w-]{35}\b/],
  ["bearer token", /\bBearer\s+[a-z\d._~+/-]{12,}/i],
  ["signed token", /\beyJ[\w-]{8,}\.eyJ[\w-]{8,}\.[\w-]{8,}/],
  [
    "possible financial data",
    /(?:₹|\bINR\s*)\s*\d|["'](?:amount|bankAccount|accountNumber|cardNumber)["']\s*:\s*["']?\d/i,
  ],
  [
    "possible database record",
    /["']k["']\s*:\s*\d+\s*,\s*["']name["']\s*:\s*["']/,
  ],
];
const assignment =
  /\b(?:password|passwd|pwd|(?:secret[_-]?)?api[_-]?key|client[_-]?secret|secret[_-]?key|private[_-]?key|(?:auth|refresh|access|firebase|github|bearer)?[_-]?token|secret)["']?\s*[:=]\s*(?:"([^"\n]+)"|'([^'\n]+)'|([^\s,;'"{}]+))/gi;
const placeholder =
  /^(?:YOUR_[A-Z_]+|[A-Z_]+_PLACEHOLDER|<[^>]+>|\$\{?[\w.]+\}?|process\.env\.[\w]+|import\.meta\.env\.[\w]+)$/;
let findings = 0,
  scanned = 0;
function report(location, rule) {
  findings++;
  console.error(location + " — " + rule + " [redacted]");
}
function policy(text, source = false, vendorWorker = false) {
  const reasons = new Set();
  for (const m of text.matchAll(email))
    if (!vendorWorker && !dummy.test(m[1])) reasons.add("personal email");
  for (const [kind, re] of patterns) if (re.test(text)) reasons.add(kind);
  for (const m of text.replaceAll("`", '"').matchAll(assignment)) {
    const value = m[1] ?? m[2] ?? m[3];
    if (
      source &&
      ((!m[1] && !m[2]) ||
        (/[{}();]/.test(value) && value.length > 256) ||
        /^(?:text|none|null|true|false)$/.test(value))
    )
      continue;
    if (!placeholder.test(value)) reasons.add("credential assignment");
  }
  return reasons;
}
async function scan(file, bytes, ref = "") {
  scanned++;
  const location =
    ref +
    (policy(file).size || /[^a-zA-Z0-9_. /-]|[a-zA-Z0-9_-]{32}/.test(file)
      ? "[private filename]"
      : file);
  if (file !== ".env.example" && privatePath.test(file))
    report(location, "private file");
  const text = bytes.toString("utf8");
  if (
    file === ".env.example" &&
    text
      .split(/\r?\n/)
      .some(
        (line) =>
          line.trim() &&
          !line.startsWith("#") &&
          !/^[A-Z_]+=([A-Z_]+_PLACEHOLDER|YOUR_[A-Z_]+)$/.test(line),
      )
  )
    report(location, "non-placeholder environment entry");
  const binary = bytes.includes(0);
  const result = await lintSource({
    source: {
      filePath: file,
      content: text,
      contentBytes: bytes,
      contentType: binary ? "binary" : "text",
      ext: extname(file),
    },
    options: { config, maskSecrets: true },
  });
  // Upstream PDF.js includes a maintainer contact. Only recognize the exact
  // package worker, never a modified file. All credential rules still run.
  const vendorWorker =
    /^dist\/assets\/pdf\.worker\.min-[\w-]+\.mjs$/.test(file) &&
    bytes.equals(
      readFileSync(
        new URL(
          "../node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs",
          import.meta.url,
        ),
      ),
    );
  const reasons = policy(text, /\.[cm]?[jt]sx?$/.test(file), vendorWorker);
  for (const reason of policy(file)) reasons.add(reason);
  for (const message of result.messages)
    reasons.add(message.ruleId.replace("@secretlint/secretlint-rule-", ""));
  for (const rule of reasons) report(location, rule);
}

async function history(base) {
  if (git("rev-parse", "--is-shallow-repository").toString().trim() === "true")
    throw Error();
  if (base && !/^[a-f0-9]{40,64}$/.test(base)) throw Error();
  const range = base && !/^0+$/.test(base);
  const refs = range ? [base + "..HEAD"] : base ? ["-1", "HEAD"] : ["--all"];
  const commits = git("rev-list", ...refs)
    .toString()
    .trim()
    .split("\n")
    .filter(Boolean);
  const seen = new Set();
  let metadata = 0;
  for (const sha of commits) {
    const data = git("cat-file", "commit", sha).toString();
    const split = data.indexOf("\n\n");
    const ref = sha.slice(0, 10) + " ";
    if (policy(data.slice(0, split)).has("personal email")) metadata++;
    await scan("commit message", Buffer.from(data.slice(split + 2)), ref);
    // Scan each introduced blob, even if a later commit removes it. Never
    // re-introduce an old finding just because an unrelated file changed.
    const changed = range
      ? new Set(
          entries(
            "diff-tree",
            "--root",
            "-m",
            "--no-commit-id",
            "-r",
            "--no-renames",
            "--diff-filter=ACMT",
            "--name-only",
            "-z",
            sha,
          ),
        )
      : null;
    for (const line of entries("ls-tree", "-rz", sha)) {
      const [, type, oid] = line.slice(0, line.indexOf("\t")).split(" ");
      if (type !== "blob") continue;
      const file = line.slice(line.indexOf("\t") + 1);
      if (changed && !changed.has(file)) continue;
      if (seen.has(oid + file)) continue;
      seen.add(oid + file);
      await scan(file, git("cat-file", "blob", oid), ref);
    }
  }
  console.log(
    "Commits checked: " +
      commits.length +
      ". Commit headers with non-example email metadata: " +
      metadata +
      " (informational).",
  );
}

async function run() {
  const [mode, arg] = process.argv.slice(2);
  if (mode === "--history") await history();
  else if (mode === "--message")
    await scan("commit message", readFileSync(arg));
  else if (mode === "--staged" || mode === "--tracked") {
    const files =
      mode === "--staged"
        ? entries(
            "diff",
            "--cached",
            "--no-renames",
            "--diff-filter=ACMT",
            "--name-only",
            "-z",
            "--",
          )
        : entries("ls-files", "-z");
    for (const file of files) await scan(file, git("show", ":" + file));
  } else if (mode === "--worktree") {
    for (const file of entries(
      "ls-files",
      "--cached",
      "--others",
      "--exclude-standard",
      "-z",
    )) {
      if (!existsSync(file)) continue;
      if (lstatSync(file).isSymbolicLink()) {
        report("working tree", "symbolic link");
        continue;
      }
      await scan(file, readFileSync(file));
    }
    if (process.env.DOCS_BASE) await history(process.env.DOCS_BASE);
  } else if (mode === "--assets") {
    function* walk(dir) {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const file = dir + "/" + entry.name;
        if (entry.isDirectory()) yield* walk(file);
        else if (!entry.isFile()) throw Error();
        else yield file;
      }
    }
    for (const file of walk("dist")) {
      if (
        !/^dist\/(?:index\.html|manifest\.webmanifest|sw\.js|icon-(?:180|192|512)\.png|assets\/(?:index|pdf|pdf\.worker\.min)-[\w-]+\.(?:m?js|css))$/.test(
          file,
        )
      )
        report("build output", "unexpected public asset");
      await scan(file, readFileSync(file));
    }
  } else throw Error();
  console.log("Scanned " + scanned + " inputs. Findings: " + findings + ".");
  if (findings) process.exitCode = 1;
}
try {
  await run();
} catch {
  console.error(
    "Security scan could not complete. Verify Git history, inputs and installed dependencies.",
  );
  process.exitCode = 2;
}
