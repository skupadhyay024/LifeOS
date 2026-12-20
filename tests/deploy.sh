#!/usr/bin/env bash
# Isolated deployment smoke test. No Firebase or npm network calls.
set -euo pipefail
cd "$(dirname "$0")/.."
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cp deploy.sh firestore.template.rules "$work/"
cd "$work"
printf '#!/bin/bash\necho "$@" >> calls\n' > npm
cp npm npx
cat >> npm <<'EOF'
if [[ "$*" == "run validate" && "${FAIL_VALIDATION:-}" == 1 ]]; then exit 42; fi
EOF
chmod +x npm npx
export PATH="$work:$PATH"
if printf 'bad ID\nowner@example.org\n' | bash deploy.sh; then exit 1; fi
if printf 'life-demo-123\nowner@example.org\nwrong\n' | bash deploy.sh; then exit 1; fi
test ! -e calls
bash deploy.sh --check
grep -Fxq 'run validate' calls
if grep -Eq '^(login|deploy )' calls; then exit 1; fi
if FAIL_VALIDATION=1 bash deploy.sh --check; then exit 1; fi
if printf 'life-demo-123\nowner@example.org\nlife-demo-123\n' | FAIL_VALIDATION=1 bash deploy.sh; then exit 1; fi
test ! -e firestore.rules && test ! -e .lifeos.local
if grep -Eq '^(login|deploy )' calls; then exit 1; fi
: > calls
printf 'life-demo-123\nowner@example.org\nlife-demo-123\n' | bash deploy.sh
grep -Fq "token.email == 'owner@example.org'" firestore.rules
grep -Fq "sign_in_provider == 'google.com'" firestore.rules
bash deploy.sh </dev/null
test "$(grep -c 'deploy --project life-demo-123 --only firestore:rules,hosting' calls)" = 2
test "$(grep -c '^run validate$' calls)" = 2
echo 'Passed deployment argument and configuration checks.'
