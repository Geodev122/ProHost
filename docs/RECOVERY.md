# Data recovery runbook (Firestore)

Written 3 Dec 2026 after the first restore drill (tracker E12). Project `prohost-f766f`, database `(default)`, location europe-west1.

## What protects the data
- **Delete protection** on the database: it cannot be deleted by mistake (switching it off is a deliberate extra step).
- **Point-in-time recovery (PITR)**: any document can be read as it was at any minute of the last 7 days.
- **Backups:** daily, kept 7 days; weekly on Sunday, kept 8 weeks. 11 backups existed on 3 Dec 2026.
- Storage files (photos, documents) are not in these backups; the bucket keeps its own lifecycle rules (`lifecycle` task).

Check all of this any time: Actions → **Maintenance** → task `backups` (read-only).

## Restore drill (proves a backup can be used)
Maintenance task `backups`, code `drill`: restores the newest backup into a temporary database `restore-drill`, waits until it can be
read, compares the number of profiles, listings and bookings with production, then deletes the temporary database. It prints counts
only, never data. First run 3 Dec 2026 (backup of 2 Dec 01:40 UTC): profiles 74 restored / 75 now (one sign-up since), listings 2 / 2,
bookings 14 / 14; the copy was readable within half an hour. Run it again after any change to backups, and once a quarter.

## If data is lost or damaged
1. **Stop the damage first:** if a function or a deploy is writing bad data, roll back (revert the commit on `main`, which redeploys)
   or pause the function. Write down the time the damage started (UTC).
2. **A few documents, within 7 days:** read them as they were before that time with PITR (`readTime` on a Firestore read, in a
   Maintenance task written for the case) and write them back. Smallest change, no downtime.
3. **Many documents or older than 7 days:** restore the newest good backup into a new database (as the drill does), then copy the
   affected collections back into `(default)` with a Maintenance task, or export the restored database and import it. Apps always read
   `(default)`, so they keep working during the copy.
4. Record what happened, the time window and what was restored in `docs/OPS_LOG.md`; tell affected users if their data changed.

Rules: never print or log restored personal data (counts and ids only); delete temporary databases when done; never switch off delete
protection on `(default)`.
