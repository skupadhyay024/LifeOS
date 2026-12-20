# Fitness

## Offline Fitness

Deploy with the existing `bash deploy.sh` command. On iPhone, open the hosted
site in Safari, choose Share → Add to Home Screen and open the installed app
while online. Sign in there and check Fitness for **Ready offline** and the
last sync time. The installed app may have separate storage from Safari.

With the device offline, reopen LifeOS to view saved exercises and their
photos by workout day. Editing and the other modules require a connection.
A confirmed Firestore snapshot replaces the current user's local Fitness
copy. Signing out removes that copy. Browser storage eviction or clearing
site data requires another online sync. Use a trusted device since anyone
with access to the signed-in session can view the saved workouts.

Online launches request fresh HTML. Signing out removes saved workouts and,
when online, checks for updates and reloads. The versioned service worker
keeps the app shell for offline use and removes older versions on activation.
The Vite development server does not install the worker.

## Bulk exercise upload

In Fitness → Bulk upload, download the CSV template. Replace the examples
with one exercise per line, using a full weekday and the image filename
including its extension. Add the CSV and images together or in either
order. Choose one or multiple files per selection. Review the matches and
use the image dropdown to correct a mismatch. Missing images block saving.
Unused images are skipped. Keep the dialog open until you save. You can reuse an image across days.
Selecting images alone still fills in names and days from their filenames.

## Workout Mode

Open Fitness → Workout Mode and select a workout day. Tap the image to
expand it and tap again to return. Complete set starts the rest countdown.
The next set or exercise starts when time runs out. Set rest to zero to
skip it. Previous and Next jump between exercises and reset the set count.
The session is read-only and progress lasts until you exit or reload.

Edit an exercise online to set the number of sets, repetitions, rest seconds and spoken
instructions. Existing and bulk-imported exercises default to 3 sets of
10 reps with 60 seconds of rest. Sync before heading offline.

Speech reads the exercise, set, reps and any instructions. Voice enables
microphone commands in supported browsers. Say “next”, “previous”, “done”,
“skip rest” or “repeat”. Recognition may send audio to the browser's speech
provider and may need a connection. Offline speech depends on device voices.
Touch controls, images and rest timing work without speech or connectivity.

For Siri launch, use the URL shown in Settings → Set up Siri for workouts
in an Apple Shortcut. The workout link requires a signed-in session.
See [data storage](database.md) for the cached fields and image limits.
