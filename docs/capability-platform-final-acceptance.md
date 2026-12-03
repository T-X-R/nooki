# Capability platform consolidated acceptance

Status: in progress. This receipt follows the unchanged [M1–M8 design](capability-platform-design.md#12-acceptance-matrix)
and [implementation checklist](capability-platform-implementation-tasks.md). It does not replace those requirements.
Development/core delivery is separate from installed and authenticated acceptance.

## Current assembled baseline

- Application: Nooki 0.44.3, including transient execution observation recovery.
- Contract: 0.38.0; exported development kit: 0.42.3.
- Qualified runtime: macOS 15.6.1 (24G90), arm64, WebKit 20621.3.11.11.3.
- Primary independent workspace: `/private/tmp/nooki-profile-dTd99F`.
- Second empty workspace: `/private/tmp/nooki-profile-rNdd4K`.
- Local inventory, owner authorization and receipts: `/tmp/nooki-final-acceptance-17__b279/`.

The preceding documentation delivery rebuilt and reinstalled 0.44.1 as required by the repository workflow.
Strict deep signing verification and built/installed normalized identity passed; the installed binary
is unchanged from `5bf17cd` (`33f9adb87b9d6ae9ce72f1834d16030b274aa98172c7a6bf798d9d6e2a2a2c47`).
Logs: `/tmp/nooki-final-receipt-desktop-{build,install}.log` and
`/tmp/nooki-final-receipt-installed-identity.log`. The kit was re-exported after the build.

The 0.44.2 correction was rebuilt and reinstalled (768.29 MiB). Strict deep signing and
built/installed normalized identity passed. The installed raw application SHA-256 is
`d722a50becaf074c4d51fb6e34010c6ae502b1c312fd0c55d3c65c2faf655c9a`; normalized identity is
`0b296728f51b33c7c27cd5eb1f72eba04c2787010367f919b6851945987e80ea`. Both native executable
digests match the embedded distribution. Logs: `/tmp/nooki-tool-host-desktop-{build,install}.log`
and `/tmp/nooki-tool-host-installed-identity.log`. Exported kit 0.42.2 contains notes example 1.0.2.

The owner approved twelve self-built archives and their declared synthetic-data test scope, including
reviewed Codex, chat, delegation and scheduled drafts. Checkpoint rollback received separate approval
before discarding its three synthetic private-data differences. Credentials were not manually copied.
At the owner's request, the assistant operated the official Codex sign-in flow; the primary independent
directory now reports ChatGPT login. The first authenticated response could not read its source because
the code-mode tool host was absent from the app bundle. It is not counted as a successful summary.
The 0.44.2 correction bundles the pinned official helper and checks its identity before execution.
Its actual native tool/read/reconnect regression and 38 related core checks pass. The installed 0.44.2
component returned a valid structured summary of the synthetic meeting. The second workspace remains Agent-disabled.

## Observed installed flows

| Scenario | Evidence established | Remaining scope |
| --- | --- | --- |
| M1: meeting work | Native work package 1.0.2 selected the synthetic meeting, completed an authenticated Codex summary, published notes, created a non-running todo and attached a retained note copy. Host-reviewed handoff saved a chat draft without sending. Explicit delegation started an independent Codex task; after stopping the capability page, the task produced a Markdown draft and entered review. Its delivery preview and retained attachment were read in the UI. The saved chat draft was adopted and sent with synthetic sources; Codex returned three relevant review suggestions. After uninstall, the published note remained readable and the independent task remained in review. | Reconcile focused parent/child cancellation, active delegation removal, and negative-case evidence. |
| M2: retained presentations | Created and exported A; reopened its exact contents; cancelled navigation preserved unsaved B; save-and-leave retained B separately. Removed the producer, then selected A directly in the independent reader and displayed both slides and embedded image. Missing-editor fallback retained original export; cancelled export reported cancellation. | Reopen from an actual chat result and reconcile the remaining negative cases with supporting core/native evidence below. |
| M3: local music | Native synthetic WAV selection and service review; playback/pause without a Job; navigation to another capability retained playback; disable stopped the service; uninstall removed the package. Restart showed no playback or file grant and required selection/review again. | The literal chat-navigation variant and final assembled evidence reconciliation. |
| M4: game and isolation | Saved card state survived navigation and application restart. The deliberate infinite loop was stopped by the Host; the game then accepted another card click. The ordinary fixture completed checks and its red body style remained inside its page while the shell retained its appearance. | Reconcile the existing native boundary evidence; a screenshot alone does not prove every DOM/storage invariant. |
| M5: headless command | The actual chat broker invoked `count` and returned 19 characters, two lines and four words without creating a Job. The reviewed `collect` command selected two synthetic documents (including a removed producer's retained note), completed one Job with three checkpoints, published Synthetic collected notes and opened its execution record. | Cancellation/removal behavior and negative-case evidence reconciliation. |
| M6: weekly drafts | Installed the approved weekly package and selected the synthetic meeting. Two manual attempts exposed transient native busy failures; neither is counted as successful generation or cancellation. No schedule has been enabled yet. | Verify the busy correction, then authenticated scheduled generation and installed trigger/restart/revocation lifecycle. |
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

`authenticated-work-receipt.json` records the actual isolated Codex run, published workflow and
independent delegated task. The task's retained result is `笔记后续工作草稿.md`, with the requested
three-point outline and proposed validation steps. It correctly leaves actual package-removal
validation pending rather than claiming to have performed it.

Installed navigation also exposed a shell animation dependency: the sidebar accepted a route change,
but `AnimatePresence mode="wait"` kept the old page until exit animation frames resumed. A browser
regression suspends frames before navigation and failed on the old implementation. Page replacement
now unmounts/mounts synchronously; that regression passes, and installed navigation between task
board, execution chat, draft inbox and Library succeeded without waiting for exit frames. This does not claim to fix the separate
desktop-control `noWindowsAvailable` condition.

Return to the primary workspace for the remaining authenticated and headless scenarios. All original gates remain
open unless their complete requirements have direct, appropriately scoped evidence.

## Transient execution observation correction

Installed weekly attempts exposed `RESOURCE_BUSY` during runtime admission and state observation.
The Host controller treated that temporary refusal as a terminal task failure and stopped the child.
The correction keeps read-only state polling alive until cancellation or a non-transient failure;
runtime opening retries at most three times, only for the native busy refusal returned before
creation. It does not replay mutations, confirmations or uncertain outcomes. The focused command
fixture failed before the fix and now passes busy admission, outer/checkpoint polling, retained
checkpoint retry and cancellation while observation is busy. Logs: `/tmp/nooki-job-busy-{red,green}.log`.
Version 0.44.3 was rebuilt and reinstalled (768.29 MiB); strict deep signing passed. All 20 Mach-O
sections and UUID match the built artifact, allowing for installation signing changes. Installed
raw executable SHA-256: `7427add699c4862a7b375ec467a60d0bbc25d8ff4cb64fd6799bc5f167120dd9`.
Build/install logs: `/tmp/nooki-job-busy-desktop-{build,install}.log`; identity receipt:
`/tmp/nooki-job-busy-installed-identity.json`. Kit 0.42.3 was exported successfully. The same primary
profile was reopened. Actual weekly verification remains pending while the Mac is locked.

`headless-command-receipt.json` records the actual broker results above. Weekly failed attempts
`job-0fb67efc90508c32af869bda4cced3cc43b1dbde56e31e2c4fb2a6a43d3ad489` and
`job-8a011225b8b6b8adbecb6b48f0fb3530ec1d4f39082b5a341046b2118b0e01ce` remain
visible as failures. Their records are not rewritten as passes.
