# LifeOS

A single-owner React, TypeScript and Vite planner on Firebase Hosting.
Start with [features](docs/features.md) or [Fitness](docs/fitness.md).

## Development

Use Git, Node 24 and npm. Read the [security rules](docs/security.md). Read [AGENTS.md](AGENTS.md) and the
[development workflow](docs/development.md) before contributing.
See [architecture](docs/architecture.md), [database](docs/database.md)
and [change history](CHANGELOG.md) for implementation details.

```bash
npm ci
npm run validate
```

For local development, authorize localhost in Firebase Authentication
and run `npm run dev` after configuring the project. **This connects to real
data.** Use a separate project and checkout for isolated manual testing.
The automated tests use local fixtures and fake CLI commands.

## First setup on your Mac

1. Install [Node.js 24 LTS](https://nodejs.org/) including npm. Install Git and clone the repository. Open a terminal in its root.
2. In the [Firebase console](https://console.firebase.google.com/) create a **new dedicated project** using your own Google account. Use the Spark plan. Analytics is optional. Copy the project ID from Project settings → General. The project ID differs from the display name.
3. Register a Web app using the </> button in Project overview. Call it LifeOS. Skip the SDK snippet and Hosting wizard. The app reads the web configuration automatically from Firebase Hosting.
4. Under Build → Authentication → Get started → Sign-in method, enable Google, select a support email and save. Under Settings → Authorized domains, check that PROJECT_ID.web.app and PROJECT_ID.firebaseapp.com are authorized, replacing PROJECT_ID with the actual ID.
5. Under Build → Firestore Database, create the default database in Standard edition, native mode, with production rules. Choose a nearby available location such as Mumbai. The location is permanent.
6. In Terminal, change to the extracted project directory. Validate and deploy only after reviewing the selected project.

```bash
bash deploy.sh
```

Enter your project ID and the exact primary email returned by Google for your owner account. Confirm the ID, then complete the Firebase CLI browser login using a project administrator account. If prompted to enable an API for Hosting or Firestore, review the project ID first. No service account key is needed. The script installs locked dependencies, runs the full validation suite, renders owner rules and deploys the rules and static files. It prints the app and database URLs. Open the app and choose Sign in with Google. On your iPhone, open the URL in Safari and use Share → Add to Home Screen.

**This replaces the selected project's default Hosting site and default Firestore rules.** Use a dedicated project. Only dist is published. The app shell is publicly accessible. The database rules restrict client reads and writes to the configured verified Google account. Other Google users may authenticate but cannot access the records. Firebase administrators have separate privileges. Keep project membership restricted.

## Repeat deployments

Use `bash deploy.sh` for manual deployment. To check without Firebase login
or publication, run `bash deploy.sh --check`. Both paths require validation.
CI validates only. See [deployment checks](docs/development.md#deployment).

After success, the command saves the project ID and owner email in
.lifeos.local. To change the target, move that file outside the repository
and rerun setup. Changing owners grants access to existing records.
Edit [the template](firestore.template.rules) only. Never commit local
settings, generated rules, Firebase caches, credentials or records.
Keep the repository private. Run `npm run security:history` before sharing.
Review results without copying sensitive values into issues or logs.

For sign-in problems, allow pop-ups, verify the authorized domain and
compare the verified Google account with the configured owner. See
[Firebase Authentication](https://firebase.google.com/docs/auth/web/google-signin)
and [Hosting configuration](https://firebase.google.com/docs/hosting/reserved-urls).
