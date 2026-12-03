# Checkpoint demo 2.0

An independent format-2 page and finite Job, requiring Nooki 0.43.0. It waits ten seconds, deliberately
fails once, and publishes a Library document only after an explicit retry. Retry reuses the completed
preparation checkpoint. Cancel interrupts the wait. The page retains uncertain requests, lists history
and exposes retry only for controllable current-version attempts. No AI or special Host privileges.

Use the exported developer kit:

```sh
node scripts/create-capability.mjs ../checkpoint-demo com.example.checkpoint-demo --template isolated-checkpoint
cd ../checkpoint-demo
npm install
npm run check
npm run pack
```

For upgrade testing, the original 1.0.0 source remains in `legacy/`. Build that trusted legacy ZIP
from this checkout with `npm run capability:pack -- examples/checkpoint-demo/legacy`. Install and use
it in an isolated test profile, then import 2.0.0 and approve the source, permissions and data migration.
The new manifest accepts exactly legacy 1.0.0. The Host copies only this package's browser-private JSON
into staging and runs `migrate.js` with `fromVersion: 0, toVersion: 1`. Old failure markers retain their
keys/values; migration adds a marker without deleting old values. Fresh installations do not run the
legacy migration. Unsupported old versions must be handled by a package-specific migration release.

Original browser data, historical tasks and Library documents remain. Old task attempts are readable
but cannot resume under new code; start a new run. On migration failure the old package remains
installed. After successful conversion the Host offers rollback to the retained legacy code; it uses
the original browser data and discards newer isolated private edits only after rollback review. Back up
user data before intentionally discarding such edits. No v1 retirement date is set.

Core development checks use synthetic storage and the real task runner. Installed migration execution,
restart/restore combinations and the complete final upgrade walkthrough are recorded separately.
