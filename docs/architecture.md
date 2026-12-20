# Architecture

- [Bootstrap](../src/main.tsx) reads public Firebase configuration from
  Hosting, restores Google Auth and subscribes to the records collection.
  Only server-confirmed snapshots without pending writes populate live views.
  [Vite](../vite.config.js) proxies the configuration request locally.
- [Page](../src/page.tsx) owns tabs, forms, Firestore writes and dashboard
  projections. [Order controls](../src/ModuleOrder.tsx) edit separate
  navigation and dashboard preferences. [CSS](../src/globals.css) handles
  responsive navigation. See [business rules](features.md).
- [PDF viewer](../src/Documents.tsx) loads binary parts on demand and renders
  pages using PDF.js. Metadata and parts are written or deleted in one batch.
- [Bulk upload](../src/BulkExercises.tsx) maps [CSV rows](../src/template.ts)
  to [prepared images](../src/exercises.ts). [Workout Mode](../src/WorkoutMode.tsx)
  uses a session snapshot shared by live and [offline](../src/offline.tsx)
  views. Only Fitness records go to IndexedDB.
- The production build uses an explicit list of public assets, checks
  output against [publication rules](security.md#public-assets), hashes its shell files and emits a versioned
  [service worker](../sw.js). It caches only listed same-origin GET assets
  and public initialization data. HTML prefers network with cached fallback.
  Activation removes older LifeOS shells. The [manifest](../public/manifest.webmanifest)
  and [entry page](../index.html) support standalone launch.
- [Deployment](../deploy.sh) validates before login, renders the owner
  rules and publishes rules and the static build using
  [Firebase configuration](../firebase.json). No application server or AI
  service participates in validation.

Read [database](database.md) before changing persistence or access controls.
