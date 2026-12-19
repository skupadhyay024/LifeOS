# LifeOS

This repository is a standalone React Vite app hosted on Firebase. Use Node 24 and npm. Run npm ci if dependencies are missing, npm run build after app changes, and bash tests/deploy.sh after deployment changes. The tests simulate the CLI. Local development uses the configured project's real records.

Keep the single verified Google owner check in firestore.template.rules. Never commit the generated rules, local project settings, credentials or records. Keep existing records readable when adding modules. Preserve Indian currency formatting, next-calendar-month filtering, and mobile navigation. The deployment entry point is bash deploy.sh.
