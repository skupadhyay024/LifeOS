# LifeOS

## Mandatory on every development task

1. Before editing code, read this file, the [project guide](README.md) and the
   relevant guides below. Trace the affected code, architecture and business
   rules. Check Git status and preserve unrelated work.
2. After every code change, identify all affected docs. Update each relevant
   Markdown file in the same change and remove obsolete or conflicting text.
   Record functional changes in the [changelog](CHANGELOG.md), schema changes
   in [database](docs/database.md) and design changes in
   [architecture](docs/architecture.md). Keep guides short and linked.
3. Add or update relevant automated tests. Follow the
   [validation and exemption rules](docs/development.md). Run `npm run validate`
   and fix failures before completion. Never use live records for tests.
4. Never finish with missing documentation. Record an explicit, specific
   exemption only if no documentation change is warranted. Passing automation
   does not replace a review for accuracy.
5. End every task by reporting code files modified, documentation updated,
   tests run and results, and remaining documentation gaps or exemptions.

## Project constraints

Use Node 24 and npm. Run `npm ci` if dependencies are missing, `npm run build`
after app changes and `bash tests/deploy.sh` after deployment changes. The
tests simulate the CLI. Local development uses the configured project's real
records. Deploy only when requested, through `bash deploy.sh`.

Keep the single verified Google owner check in
[the rules template](firestore.template.rules). Never commit generated rules,
local project settings, credentials or records. Preserve existing record
compatibility, Indian currency formatting, next-calendar-month filtering,
mobile navigation and [offline Fitness](docs/fitness.md).

## Permanent security requirements

- Before any task read [Security](docs/security.md). Use only placeholders
  and fabricated data in Markdown, source, examples, tests, logs, reports,
  branch names and commit messages. Never include actual passwords, secret API
  keys, authentication tokens, Firebase Admin credentials, private keys,
  personal email addresses, financial information or production records.
- Keep private files outside source and public assets. Maintain the ignore
  rules and the placeholder-only environment example. Never put secrets in
  Vite client variables. Only explicitly approved assets may be published.
- Run local security checks before documentation validation. Review the
  staged snapshot and commit message. Never bypass hooks, weaken scanning,
  or use a documentation exemption for a security finding.
- Report findings by category and safe location only. Never print the
  matching value, raw scan output or private file contents. Stop publication
  on a finding. Never rewrite history, delete data, push or deploy without
  explicit authorization.
