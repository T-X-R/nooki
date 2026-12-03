# Capability platform consolidated acceptance

Status: in progress. This receipt follows the unchanged [M1–M8 design](capability-platform-design.md#12-acceptance-matrix)
and [implementation checklist](capability-platform-implementation-tasks.md). It does not replace those requirements.
Development/core delivery is separate from installed and authenticated acceptance.

## Current assembled baseline

- Application: Nooki 0.44.1; implementation commit `5bf17cd840543bc90773e15225b24958a8c21d75`.
- Contract: 0.38.0; exported development kit: 0.42.1.
- Qualified runtime: macOS 15.6.1 (24G90), arm64, WebKit 20621.3.11.11.3.
- Primary independent workspace: `/private/tmp/nooki-profile-dTd99F`.
- Second empty workspace: `/private/tmp/nooki-profile-rNdd4K`.
- Local inventory, owner authorization and receipts: `/tmp/nooki-final-acceptance-17__b279/`.

The documentation delivery rebuilt and reinstalled 0.44.1 as required by the repository workflow.
Strict deep signing verification and built/installed normalized identity passed; the installed binary
is unchanged from `5bf17cd` (`33f9adb87b9d6ae9ce72f1834d16030b274aa98172c7a6bf798d9d6e2a2a2c47`).
Logs: `/tmp/nooki-final-receipt-desktop-{build,install}.log` and
`/tmp/nooki-final-receipt-installed-identity.log`. The kit was re-exported after the build.

The owner approved twelve self-built archives and their declared synthetic-data test scope, including
reviewed Codex, chat, delegation and scheduled drafts. Checkpoint rollback received separate approval
before discarding its three synthetic private-data differences. No credentials were copied or exposed.
Ordinary Codex reports ChatGPT login; the primary independent directory reports `Not logged in`.
The second workspace remains Agent-disabled. No real model result is claimed.

## Observed installed flows

| Scenario | Evidence established | Remaining scope |
| --- | --- | --- |
| M1: meeting work | Work package installed through source/permission review; synthetic document selected through the Host picker. | Authenticated generation and the complete publish/task/attachment/chat/delegation/cancellation flow. |
| M2: retained presentations | Created and exported A; reopened its exact contents; cancelled navigation preserved unsaved B; save-and-leave retained B separately. Removed the producer, then selected A directly in the independent reader and displayed both slides and embedded image. Missing-editor fallback retained original export; cancelled export reported cancellation. | Reopen from an actual chat result and reconcile the remaining negative cases with supporting core/native evidence below. |
| M3: local music | Native synthetic WAV selection and service review; playback/pause without a Job; navigation to another capability retained playback; disable stopped the service; uninstall removed the package. Restart showed no playback or file grant and required selection/review again. | The literal chat-navigation variant and final assembled evidence reconciliation. |
| M4: game and isolation | Saved card state survived navigation and application restart. The deliberate infinite loop was stopped by the Host; the game then accepted another card click. The ordinary fixture completed checks and its red body style remained inside its page while the shell retained its appearance. | Reconcile the existing native boundary evidence; a screenshot alone does not prove every DOM/storage invariant. |
| M5: headless command | Development/core receipts remain in the checklist. | Real conversation-broker invocation, immediate result, observable/cancellable long work and removal behavior. |
| M6: weekly drafts | Development/core receipts remain in the checklist. | Authenticated scheduled generation and installed trigger/restart/revocation lifecycle. |
| M7: independent development | First profile installed a ZIP generated outside the checkout. A fresh project generated from exported kit 0.42.1 installed public dependencies, checked and packed successfully without checkout dependency links. The second archive's payload matches the approved checkpoint payload. The second clean native/WebKit workspace integrated kit 0.42.1, reviewed/installed that ZIP, retried its first Job to one publication and cancelled a second Job without publishing again. | Reconcile remaining phase-specific requirements and supported combinations; this repeatable checkpoint flow does not establish authenticated integrations. |
| M8: upgrade and rollback | Reviewed 1.0 → 2.0 checkpoint migration retained old code/task and copied private values. New 2.0 Job deliberately failed, then explicit retry completed on attempt 2 and published once. Approved rollback restored 1.0 and its page; published document and both task histories remained. | Reconcile source-decline, crash/stale-generation and handoff/removal race evidence; do not infer them from successful rollback alone. |

The exported `toolbox-acceptance-a.pptx` is 31,260 bytes, SHA-256
`6e0efdcb7942406fcae6797349d4f25d7c35e3efc700949ca0310ad586a9b914`.
Independent python-pptx opened both slides. LibreOffice rendered it to a two-page PDF, and both page
images were inspected: expected text and the embedded bar image are intact. Local files are under
`render/`; `presentation-receipt.json` records content and checks. `runtime-receipt.json` records the
installed loop/ordinary-page observations. `checkpoint-game-music-receipt.json` records the retained
tasks/document and absence of a music Job. `progress.json` is the current local execution receipt.

## Supporting earlier evidence, not new installed passes

These existing tests and logs were inspected for coverage rather than rerun merely for reassurance:

- `isolated_runtime::tests::published_images_survive_removal_and_old_revisions_keep_their_bytes`
  refuses a missing image before publishing anything, preserves the previous revision after invalid
  dependencies, and retains embedded image bytes/history after producer removal.
  Logs: `/tmp/nooki-dependencies-core.log`, `/tmp/nooki-dependencies-native-smoke.log` (0.27.0).
- `isolated_runtime::artifacts::tests::binary_transfers_publish_once_and_survive_producer_removal`
  covers incomplete transfer refusal, exact replay and retained original bytes.
  `/tmp/nooki-artifacts-core.log` and `/tmp/nooki-artifacts-native-smoke.log` (0.26.0).
- `isolated_runtime::artifacts::tests::selected_artifact_reads_are_recipient_revision_scoped_and_revocable`
  refuses writes by the read-only recipient, wrong recipient/revision/handle and revoked reads.
  `/tmp/nooki-artifact-selection-core.log` and `/tmp/nooki-artifact-selection-native.log` (0.28.0).
- `tests/ui/editor-reopen.mjs` exercises cancel, failed save, retry, discard and unavailable-editor
  fallback using synthetic IPC. `/tmp/nooki-editor-ui.log` passed; the corresponding native harness
  `/tmp/nooki-editor-native.log` records actual save/discard and retained original output (0.29.0).
- `/tmp/nooki-presentation-native.log` records actual editor/reader, immutable edit, native publication
  and retained text/image after removal. It does not establish an authenticated chat-result route.

Earlier versions are identified deliberately. The final audit must account for subsequent changes and
match each reused result to its actual scope. These receipts do not close unrelated acceptance gates.

## Current continuation

The second project's files are under the path recorded in `second-root.txt`; its independent npm
installation and check/pack logs are `/tmp/nooki-final-second-{install,pack}.log`. Workspace setup used
the existing desktop-profile harness only; package generation/checking/packaging used the extracted
distributed kit. Native interaction briefly reported `noWindowsAvailable`; bringing the same window
forward restored interaction without recreating the workspace. This did not establish an app defect.
`second-profile-receipt.json` records the installed Skill, one completed Job on attempt 2, another
cancelled Job on attempt 1, and exactly one published document. Native installation, run/retry and
cancellation were observed through the ordinary UI, then checked against its stored records.

Return to the primary workspace for the remaining authenticated and headless scenarios. All original gates remain
open unless their complete requirements have direct, appropriately scoped evidence.
