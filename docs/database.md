# Data contract

[Firestore rules](../firestore.template.rules) require the configured email,
a verified address and Google sign-in for client access. No per-user paths
in Firestore. All records belong to the single configured owner.

The default database stores items under `records/{id}`. The client supplies a
UUID except for settings. Top-level writes require a nonempty `name` of at
most 100 characters and a numeric kind `k`. The table describes client data.
Rules enforce only a subset. Preserve missing optional fields on old records.

| k | Item | Persisted fields and meaning |
|---|---|---|
| 1 | Fitness | day, image data URL, optional numeric sets, reps, rest in seconds, instructions |
| 2 | Nutrition | category, availability, dose, protein in grams per dose (form string) |
| 3 | Wealth | category, amount per month |
| 4 | Expense | category, amount, month as YYYY-MM, done |
| 5 | Reminder | at as a local date and time string, done |
| 6 | Personal | toOrder |
| 7 | Groceries | category, toOrder. Stored Must Have displays as Must Haves |
| 8 | PDF | size in bytes, 1–6,000,000. Parts below |
| 9 | Bookmark | url, optional label. Name falls back to hostname |
| 10 | Collab | amount, done means Closed. Names may repeat |
| 11 | Settings | Fixed ID module-visibility. hidden and order arrays for tabs, optional dashboard object with its own hidden and order arrays |
| 12 | Action | nextStep (1–300 characters), priority (High, Medium, Low), boolean done |

Amounts are numeric rupees. The UI calculates sums in paise. Tab IDs and
card IDs are separate, stable indexes. Append new IDs to retain saved order.
Action is tab 11 and kind 12. Missing preferences use defaults.

PDF parts use `records/{id}/pages/{index}` with zero-based indexes and
a binary content field of at most 750,000 bytes per part. Delete parts
with their parent. GIFs up to 750,000 bytes retain their original frames.
Other exercise images become JPEG data URLs.

IndexedDB database lifeos-fitness stores one workouts entry per Auth UID
with synced time, exercise IDs, names, days, images and workout fields.
Sign-out deletes that user's entry. Local storage holds the device's masking
preference. Never put private records in service-worker caches or fixtures.
