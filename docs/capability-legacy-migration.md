# Legacy capability migration

The v1 installer and trusted shared runtime remain supported for existing packages. There is no
retirement date. Installing a v1 archive never labels it isolated. New development defaults to format 2.

## Inventory

This inventory covers the repository's user-facing example/catalog packages, not temporary local
acceptance fixtures or third-party installations. Inspect a user's installed registry separately.

| Package | Existing format/version | Disposition |
| --- | --- | --- |
| `com.example.checkpoint-demo` | v1 / 1.0.0 | Original fixture retained in `examples/checkpoint-demo/legacy`; 2.0.0 uses the public isolated SDK and the reviewed upgrade below |
| `example.meeting-notes` | v1 / 1.3.0 | Retained trusted reference for prior Agent/handoff behavior; isolated Codex work and chat templates provide the new development path; no automatic data conversion claimed |
| `com.personal.weekly-review` | v1 / 0.1.0 | Hidden legacy catalog entry; preserve its source, historical tasks and documents; do not re-enable or delete it as part of migration |
| Developer legacy starter | v1 / 1.0.0 template | Still available through explicit `--template legacy`; new projects default to an isolated template |

The existing weekly-review exclusions remain in `src/platform/capability-runtime.ts` and
`src/features/conversation/conversation-model.ts`. They are legacy compatibility behavior, not a pattern
for new packages. Other Host/runtime business routing must remain package-independent.

## Reviewed same-ID upgrade (Nooki 0.43+)

A format-2 archive may declare `legacyMigration: { fromVersion, entry }`, with an exact numeric legacy
package version, `storage` permission and minimum Nooki 0.43.0. Package identity is unchanged, the new
package version must increase, and the source/permission replacement review remains mandatory.
This applies only to an installed external v1 package at that exact version. Bundled packages,
uninstalled legacy data, unsupported source versions and unknown native data schemas are rejected;
reinstall a supported original package or publish a deliberate conversion release first.

The Host authorizes the exact ZIP, stops the old package's work, closes its Host invocations, then
copies only `personal-workbench:capability:<id>:` JSON values. It retains the original browser data.
Invalid JSON or values exceeding the isolated limits (256 values, 256 KiB each, 16 MiB total, keys up
to 256 UTF-8 bytes) stop migration without deleting data. The old trusted runtime is not retroactively
made a sandbox; packages must obey their Host/storage contract while being stopped.

Migration runs in the existing storage-only isolated staging runtime with `fromVersion: 0` (the legacy
sentinel) and the new positive `dataVersion`. It cannot publish, use Agents, obtain new sources or
change other packages. Success activates code/data through the existing transaction journal; failure
leaves the old installation and data authoritative. Retain the same source review after no changes;
if the installer reports a conflict, inspect the ZIP again. Reopen the old package after a failed
migration to obtain fresh Host bindings.

Historical tasks and Library documents are not rewritten or deleted. Old attempts keep their original
version and cannot be resumed by replacement code. Current-version work starts explicitly with new
intent. Read references through the ordinary Host APIs; an old grant or runtime token is not upgraded
into new authority.

## Recovery and rollback

Successful conversion retains the original legacy payload and original browser data. Rollback review
shows isolated private changes that will be discarded, verifies the original payload digest, restores
the prior registry/data pair and loads the old package normally. It does not merge newer isolated edits
into the old browser schema. Export important new results before rolling back. Data restore invalidates
rollback snapshots as before. Missing or changed original code prevents rollback; restore a known-good
backup instead. Uninstall alone does not delete historical outputs or private data.

No deletion of v1 code/data is authorized by this migration path. Retirement requires the original
design's complete inventory, supported replacement fixtures, user-visible diagnostics, documented
recovery and final installed acceptance. Runtime evidence is tracked in the implementation checklist;
static packing or synthetic tests alone do not prove a native upgrade succeeded.
