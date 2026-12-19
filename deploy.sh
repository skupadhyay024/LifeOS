#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
umask 077
die(){ printf '%s\n' "$*" >&2; exit 1; }
command -v node >/dev/null && command -v npm >/dev/null && command -v npx >/dev/null || die "Install Node.js 24 LTS (including npm) first."
node -e 'if (+process.versions.node.split(".")[0]<22 || (+process.versions.node.split(".")[0]===22 && +process.versions.node.split(".")[1]<12))process.exit(1)' || die "Use Node.js 24 LTS."
if [[ "${1:-}" == "--check" ]]; then
  npm ci --no-audit --no-fund
  npm run build
  exit
fi
[[ $# == 0 ]] || die "Usage: bash deploy.sh [--check]"
new=0
if [[ -f .lifeos.local ]]; then
  project=$(sed -n '1p' .lifeos.local)
  email=$(sed -n '2p' .lifeos.local)
else
  new=1
  echo 'Use a dedicated Firebase project. This replaces its Hosting site and default Firestore rules.'
  read -r -p 'Firebase project ID: ' project
  read -r -p 'Google email allowed to read and write LifeOS: ' email
fi
[[ "$project" =~ ^[a-z][a-z0-9-]{4,28}[a-z0-9]$ ]] || die "Invalid Firebase project ID."
[[ "$email" =~ ^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$ ]] || die "Invalid Google email."
if [[ "$new" == 1 ]]; then
  printf 'Target: %s.web.app · Owner: %s\n' "$project" "$email"
  read -r -p 'Type the dedicated project ID again to confirm: ' confirm
  [[ "$project" == "$confirm" ]] || die "Cancelled."
fi
echo "Building LifeOS for $project.web.app"
npm ci --no-audit --no-fund
npm run build
firebase_cli(){ npx --yes firebase-tools@16.0.1 "$@"; }
firebase_cli login
sed "s/__OWNER_EMAIL__/$email/g" firestore.template.rules > firestore.rules
firebase_cli deploy --project "$project" --only firestore:rules,hosting
printf '%s\n%s\n' "$project" "$email" > .lifeos.local
printf 'LifeOS: https://%s.web.app\nDatabase: https://console.firebase.google.com/project/%s/firestore/data\n' "$project" "$project"
