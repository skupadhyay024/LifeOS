# Security and publication

Use only invented examples and placeholders in code, documentation, fixtures
and commit messages. Never copy real credentials, personal addresses,
financial details, production exports or private configuration. Review Git
author metadata separately and use a provider-issued privacy address.
The [environment example](../.env.example) documents placeholder names only.
Firebase Hosting supplies the public web configuration. LifeOS does not need
Admin credentials. Client-side environment variables are public.

## Local checks

Run `npm ci` with development dependencies. The pinned open-source
[Secretlint scanner](../scripts/security.mjs) runs locally without API keys
or a hosted scan. Existing hook managers must chain both
[pre-commit](../.githooks/pre-commit) and [commit-msg](../.githooks/commit-msg)
and preserve the commit-message argument. Do not bypass these checks.

| Command | Scope |
|---|---|
| `npm run security:check` | Working tree, including nonignored untracked files |
| `npm run security:tracked` | All Git index blobs |
| `npm run security:history` | All locally reachable commits, messages and distinct file versions |
| `npm run security:assets` | Production build file allowlist and content |

The pre-commit hook scans staged bytes before checking documentation.
The message hook scans the proposed message. CI also checks introduced
commits in the comparison range. New branches with no baseline scan the tip.
Full history is a separate audit because resolved exposures remain in Git.
Exit codes are 0 for clean, 1 for findings and 2 for incomplete scans.

Detection combines provider signatures with local checks for private paths,
credential assignments, personal email, likely financial data and serialized
records. The exact installed PDF.js worker contains upstream contact metadata
and is exempt only from the email heuristic. Review diffs manually, especially
images, archives, encoded content and free text. Patterns cannot prove data
is synthetic. Never print raw matches or save reports in the repository.

## Response

Stop publication if a new finding appears. Report category and safe location
only. Preserve local files when untracking them. Revoke or rotate confirmed
credentials through the provider. Restrict access to exposed personal data.
Do not rewrite history or publish changes without separate authorization.

## Public assets

[Build configuration](../vite.config.js) explicitly includes the manifest
and three app icons. The output check permits those, the app entry point,
worker and expected hashed application bundles. [Hosting](../firebase.json)
also excludes hidden paths, documentation and private configuration. Review
both policies before intentionally adding public assets. Keep everything
private outside the public directory, including during development.
