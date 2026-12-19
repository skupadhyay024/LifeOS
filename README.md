# LifeOS for your own Firebase account

This independent React and TypeScript app includes Fitness, Nutrition, Wealth, Expenses, Reminders and Dashboard. The old site remains separate. This project starts empty and includes no personal records, credentials or automatic migration.

## First setup on your Mac

1. Install [Node.js 24 LTS](https://nodejs.org/) including npm. Unzip the project and open the folder containing deploy.sh in Codex or a terminal.
2. In the [Firebase console](https://console.firebase.google.com/) create a **new dedicated project** using your own Google account. Use the Spark plan. Analytics is optional. Copy the project ID from Project settings → General. The project ID differs from the display name.
3. Register a Web app using the </> button in Project overview. Call it LifeOS. Skip the SDK snippet and Hosting wizard. The app reads the web configuration automatically from Firebase Hosting.
4. Under Build → Authentication → Get started → Sign-in method, enable Google, select a support email and save. Under Settings → Authorized domains, check that PROJECT_ID.web.app and PROJECT_ID.firebaseapp.com are authorized, replacing PROJECT_ID with the actual ID.
5. Under Build → Firestore Database, create the default database in Standard edition, native mode, with production rules. Choose a nearby available location such as Mumbai. The location is permanent.
6. In Terminal, change to the extracted project directory. If you unzipped in Downloads, use the following.

```bash
cd ~/Downloads/LifeOS
bash deploy.sh
```

Enter your project ID and the exact primary email returned by Google for your owner account. Confirm the ID, then complete the Firebase CLI browser login using a project administrator account. If prompted to enable an API for Hosting or Firestore, review the project ID first. No service account key is needed. The script installs locked dependencies, checks TypeScript, builds, renders owner rules and deploys the rules and static files. It prints the app and database URLs. Open the app and choose Sign in with Google. On your iPhone, open the URL in Safari and use Share → Add to Home Screen.

**This replaces the selected project's default Hosting site and default Firestore rules.** Use a dedicated project. Only dist is published. The app shell is publicly accessible. The database rules restrict client reads and writes to the configured verified Google account. Other Google users may authenticate but cannot access the records. Firebase administrators have separate privileges. Keep project membership restricted.

## Changes with Codex

Open this folder in Codex. Optionally run the following once for local version history.

```bash
git init
git add .
git commit -m "Initial LifeOS app"
```

Use a private repository if you push the code. Ask Codex to edit the project and run npm run build. After reviewing any changes, deploy from this directory with the same command each time.

```bash
bash deploy.sh
```

After success the project ID and Google email are saved locally in .lifeos.local. Review them before deploying. To change the owner or project, remove that file and rerun the command. Changing the owner grants the new account access to existing project records. The generated firestore.rules file is overwritten at deployment. Make rule changes in firestore.template.rules.

## Development and tests

- Run bash deploy.sh --check for a clean dependency install and production build without Firebase login or deployment.
- Run bash tests/deploy.sh to check first deployment, repeat deployment and invalid input using fake CLI commands. It does not test Firebase itself.
- After the initial deployment add localhost to Authentication → Settings → Authorized domains and run npm run dev. Use the localhost URL printed by Vite. The local app targets the same live database. Use a separate Firebase project and a separate copy of this folder for isolated development.
- Verify sign-in and create a small test expense. Reload on another device and mark it Complete. Confirm the dashboard total drops and remove the test entry. Test one exercise photo and a reminder. Verify that another Google account gets an access denied message.
- For auth/popup-blocked allow pop-ups in Safari. If sign-in fails from the Home Screen, try Safari directly. For permission-denied compare your exact Google email with the saved configuration. For CLI account problems run npx --yes firebase-tools@16.0.1 logout and deploy again.
- Internet is required. Reminders use local device time and appear inside the app. There are no push alerts or scheduled backups.

## Data and maintenance

Open Firebase console → Firestore Database → Data → records. Each document represents one item. The k field identifies the module. Values 1 through 5 mean Fitness, Nutrition, Wealth, Expenses and Reminders respectively. Expense months use YYYY-MM. Amounts are in rupees. A true done field means Complete. Exercise photos are compressed JPEG data URLs stored in their exercise documents. This avoids a separate file storage service. The app reads the whole collection at startup, so monitor Firestore usage as the collection grows. Never upload bank credentials or other secrets.

- src/main.tsx handles Google login and the live Firestore subscription.
- src/page.tsx contains forms, calculations, image compression and record writes.
- src/globals.css controls responsive layout.
- firebase.json and deploy.sh control publication.

See [Firebase CLI](https://firebase.google.com/docs/cli), [Hosting configuration](https://firebase.google.com/docs/hosting/reserved-urls), [Google login](https://firebase.google.com/docs/auth/web/google-signin), [Firestore rules](https://firebase.google.com/docs/firestore/security/rules-conditions) and [usage limits](https://firebase.google.com/docs/firestore/quotas).
