# Development workflow

Read [AGENTS.md](../AGENTS.md) and [security](security.md) first. Use a Git checkout and Node 24.
Run `npm ci` to install locked dependencies and configure both local Git hooks. The [installer](../scripts/install-hooks.mjs)
preserves existing hook managers. If one is present, follow the hook instructions in the security guide.
Use `npm run prepare` to retry installation.

## Change checklist

Update relevant guides and tests together. The [checker](../scripts/docs-check.mjs)
applies these minimum paths to added, modified, renamed and deleted files.
Update other affected guides as well. Reviewers verify meaning and coverage.

| Changed files | Required guide |
|---|---|
| Page, layout and other UI source | [Features](features.md) |
| Documents component | Features and [database](database.md) |
| Exercise processing, upload, CSV, offline or workout source | [Fitness](fitness.md) |
| Entry page, bootstrap, public assets, worker or Vite | [Architecture](architecture.md) |
| Firestore rules template or migrations | Database |
| Scanner, hooks, ignore rules or example environment | [Security](security.md) and this guide |
| Other scripts, tests, CI, package and deployment | This guide |

Update [CHANGELOG.md](../CHANGELOG.md) for functional changes. The checker
requires it for application, schema, build and deployment files by default.
Review persistence changes inside UI files manually for database impact.
Use relative Markdown links for project files and ATX headings for anchors.
Keep examples in fenced code blocks. Remote URLs are not fetched.

- `npm run docs:check` compares the working tree with HEAD including untracked
  files. With no pending source or documentation changes, it checks the latest
  commit against its first parent (full snapshot for a root commit). Use `npm run docs:check -- --staged` for the index alone. Stage the
  matching docs in the same commit. Do not stage local Firebase state.
- `npm run validate` runs local secret scans, docs, automation formatting and shell syntax checks,
  [checker tests](../tests/docs.test.mjs), [simulated deployment](../tests/deploy.sh),
  TypeScript checking, a production build and a public asset audit.
  [Security tests](../tests/security.test.mjs) use synthetic fixtures. No live Firebase access needed.
- [GitHub Actions](../.github/workflows/validate.yml) uses the PR base or
  pre-push SHA as DOCS_BASE and checks the committed snapshot. New branches
  with an all-zero base use a full snapshot. Missing history fails validation.
  Only the workflow runner and npm dependencies are needed. No AI keys.

## Exemptions

When a file has no documentation impact, append a new object to the
[exemption log](exemptions.json) in the same change. Use an exact repository
path and a specific reason of at least 20 characters. Example entry:

```json
{"file":"src/globals.css","reason":"Reorders equivalent CSS declarations without changing layout or behavior."}
```

Existing entries do not cover later changes. Never exempt functional changes
that need a changelog or schema updates. Exemptions cannot bypass broken links,
security checks, missing required guides, testing or build failures.

## Deployment

Use `bash deploy.sh --check` for a clean install and validation. Only an
explicit `bash deploy.sh` deploys. Validation failures stop before login,
rule generation or publication. See [setup](../README.md#first-setup-on-your-mac).
Keep project settings, generated rules, Firebase caches and build output out
of source changes. Ignore rules do not untrack files already in Git history.
