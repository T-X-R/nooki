# Capability platform consolidated acceptance

Status: complete on the qualified macOS/Codex matrix. Final delivery verification is recorded below. This receipt follows the unchanged [M1–M8 design](capability-platform-design.md#12-acceptance-matrix)
and [implementation checklist](capability-platform-implementation-tasks.md). It does not replace those requirements.
Development/core delivery is separate from installed and authenticated acceptance.

## Current assembled baseline

- Application: Nooki 0.44.4, including reviewed-chat captured-source forwarding.
- Contract: 0.38.0; exported development kit: 0.42.4.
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

The installed walkthrough used 0.44.1–0.44.3. Final delivery is 0.44.4: its only functional change
from 0.44.3 is the captured-source bridge described below. Unchanged native/runtime evidence is
reused explicitly; this is not a claim that every walkthrough was repeated on every patch version.

| Scenario | Evidence established | Evidence boundary |
| --- | --- | --- |
| M1: meeting work | Work 1.0.2 selected the synthetic meeting, completed authenticated structured Codex notes, published them, created an unstarted todo and attached a retained copy. Reviewed handoff created a draft without sending. Explicit delegation produced a Markdown draft and entered review. A later requested revision was still running when the originating package was uninstalled; it completed into review with three acceptance scenarios. A package-owned weekly Agent child was separately cancelled while active and its native outcome became cancelled. | Real installed flow plus current native parent/attempt, stale-result and durable handoff-order tests. The active-removal case continued an already delegated task; it did not create a second delegation. Viewing did not accept the result. |
| M2: presentations | Exported A; cancelled navigation preserved unsaved B; save-and-leave retained B. After producer removal, the independent reader selected A without re-import and displayed two slides plus its embedded image. Independent python-pptx/LibreOffice read/render passed. Actual chat invoked creation, returned an artifact card and reopened the correct editor through Host selection. | One initial chat invocation failed before creating a Job; a separately confirmed invocation succeeded. Its cause was not established. Partial transfer, read-only denial, failed save/discard and unavailable-editor variants use scoped native/core/UI evidence below. |
| M3: music | Selected synthetic audio, played/paused with no Job, navigated to actual chat while playback advanced to 19.18 seconds, and stopped it through Host service controls. Earlier disable/uninstall and restart tests stopped playback and revoked handles; restart did not autoplay. | Actual local WAV playback; no online service or other codec support claim. |
| M4: game | Packaged card game retained state over navigation/restart. Host stopped the infinite-loop fixture and another package stayed usable. Production native game fixture records unchanged shell DOM/style/storage, denied peer private state, zero native escape calls and 2 ms stop. | The final production receiver test passed HTTP/TCP denial with a working Host control. DNS/UDP and resource claims retain the exact-engine scope and explicit limits from P02; no universal network/RSS guarantee is claimed. |
| M5: headless command | Actual broker count returned 19 characters, two lines and four words without a Job. Reviewed collect selected two documents and completed one Job with three checkpoints and one publication. After disabling Text tools, four real discovery results contained no count/collect command. | Current broker/schema/authority tests and production command fixture cover rejected writes and checkpoint replay. Cancellation uses the common Job owner exercised in the installed checkpoint/weekly cases; no separate live cancellation of the short collect operation is claimed. |
| M6: weekly drafts | A reviewed Thursday 12:46 Asia/Shanghai schedule automatically generated one authenticated draft. No Library publication existed until explicit Publish. Restart retained exactly one occurrence. Disable changed the schedule to needs-review; re-enable did not resume it; uninstall removed the trigger. Published report stayed readable. | Native deterministic tests cover missed occurrences, duplicate ticks, timezone/DST and changed/revoked scope. Nooki does not run schedules while exited. |
| M7: independent development | Each phase's reference archives were built outside the checkout using the exported kit and installed into the independent primary profile. A second clean profile integrated the exported Skill and installed an independently scaffolded/checked/packed checkpoint ZIP; explicit retry completed once and a second Job was cancelled. | Kit-only generation used public npm dependencies, with no checkout links. Second profile remained Agent-disabled. OS support is limited to the qualified Mac combination. |
| M8: compatibility | Actual legacy format-1 checkpoint 1.0 → isolated format-2 2.0 migration retained old code/task and copied private values. Explicit retry completed once. Separately approved rollback restored legacy 1.0 and private data, preserving published documents and task history. | Current native source-approval, declined/stale replacement, migration failure, both journal recovery sides and handoff/removal ordering tests supply negative cases. These are deterministic faults, not every possible OS crash timing. |

Additional authenticated chat API acceptance installed Chat notes 1.1.0. Cancelling the first review
left one empty chat and zero submitted turns in the native ledger. Explicit confirmation then sent a
turn; a second reviewed message read only the selected synthetic snapshot and returned the expected
three-point summary. The reply was saved to the Library. After uninstall, both the original chat and
the saved reply were opened and read in the actual Host UI. The first prompt prohibited tools and
therefore produced a request for source text; it is not counted as a successful summary. One explicit
retry followed a pre-review `RESOURCE_BUSY` refusal. `chat-receipt.json` records this distinction.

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

The authenticated, scheduled and headless continuations are now recorded in the table above. The
production boundary qualification below closes the last K4 dependency without repeating those flows.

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
profile was reopened. The initially locked desktop was subsequently unlocked; the successful weekly
continuation is recorded above.

`headless-command-receipt.json` records the actual broker results above. Weekly failed attempts
`job-0fb67efc90508c32af869bda4cced3cc43b1dbde56e31e2c4fb2a6a43d3ad489` and
`job-8a011225b8b6b8adbecb6b48f0fb3530ec1d4f39082b5a341046b2118b0e01ce` remain
visible as failures. Their records are not rewritten as passes.

## Final regression and 0.44.4 delivery

- `npm test`: 291 platform tests and five capability tests pass. Log:
  `/tmp/nooki-final-0444-js.log`. Two outdated fixtures were corrected: the work example is 1.0.2,
  and terminal observation fixtures now include the required revision token.
- `TMPDIR=/tmp cargo test --offline --no-fail-fast -- --test-threads=1`: all native suites pass.
  `/tmp/nooki-final-0443-rust-short-tmp.log`. The initial default macOS temporary directory exceeded
  Unix socket path length in a synthetic Goal test; the short temporary root fixed the environment.
  The later cancellation-before-turn correction is covered by the affected native execution suite below.
- The five opt-in tests ran against the actual bundled Codex component on 0.44.4 and all passed:
  Host questions, structured output validation, direct/parent/revocation cancellation, startup
  recovery and tool/read/reconnect without resubmission. They use local synthetic Responses,
  separately from the authenticated walkthroughs. Log: `/tmp/nooki-final-0444-native-component.log`.
- Existing focused navigation, notes recovery, busy-observation, editor and chat UI receipts are
  retained; they are synthetic browser tests, not native containment evidence.
- The final source-forwarding regression failed before the fix and passes afterward. Native-approved
  chat sources are retained separately from composer document IDs; the broker now recognizes that
  exact task/snapshot identity. Another turn, snapshot, composer selection or handoff cannot substitute
  it. Logs: `/tmp/nooki-chat-sources-{red,green}.log`; included in the final full JavaScript pass.
- `npm run desktop:build` and `npm run desktop:install` passed. Strict deep signing passed; all
  20 executable sections and UUID match the built artifact. Installed executable SHA-256:
  `b79453cbb886b45c007285007c6569f2c4085cc5ee6cf52c85eb917f56732476`.
  Logs: `/tmp/nooki-final-0444-desktop-{build,install}.log`; identity receipt:
  `/tmp/nooki-final-0444-installed-identity.json`. Kit 0.42.4 exported to
  `/tmp/nooki-final-0444-kit.zip` with `/tmp/nooki-final-0444-kit.log`. The same test profile
  restarted successfully; the actual UI displayed 0.44.4, six retained Library documents and its
  existing chats (`/tmp/nooki-final-0444-profile.log`).

## Qualified boundary and observed limitations

K4's production receiver check passed using the existing `isolated_page_smoke` fixture, the actual
runtime and a local TCP/HTTP receiver. The unrestricted Host control reached the receiver; package
fetch, image, WebSocket and preconnect attempts produced zero connections/requests. The same run
confirmed caller/bridge denial, private-state/DOM/style/WebKit separation, reopen and 3 ms loop stop.
Commands: `cargo build --offline --example isolated_page_smoke` in `src-tauri`, then
`node tests/native/isolated-egress.mjs` from the repository root. Logs:
`/tmp/nooki-final-egress-{build,native}.log`. This complements the unchanged P02 native controls,
qualified engine and measured receive/storage/run/service budgets; it does not turn application quotas
into a hard total-RSS limit or claim new DNS packet-capture evidence.

Intermittent admission contention can still return `RESOURCE_BUSY` before review or task dispatch.
Explicit retries succeeded without duplicate work; automatic replay of unknown effects is prohibited.
The first PPT chat failure remained generic, so its underlying cause is unverified. Cancelled weekly
history retained its initial pending-cancellation message even after the native ledger confirmed
cancellation; that historical text is not a claim of a still-running child.

During final installation, an older failed weekly attempt had left a native process with cancellation
requested and no turn identity. The installer correctly refused replacement. After checking its exact
profile, run and PID, that test-only process was terminated; the uncertain receipt was preserved.
The reproduced defect was fixed in the execution owner: cancellation with no observed turn releases
its owned process while preserving the uncertain receipt. The actual native regression failed before
the fix; all five affected execution tests passed afterward, with no submitted request in the new case.
Logs: `/tmp/nooki-cancel-preturn-{red,green}.log`. Local termination still does not prove a remote
terminal outcome, and no uncertain request is automatically replayed.

The native component is a development distribution (about 766 MB before packaging), Codex/OpenAI
with native file login only. Other OS/WebKit combinations, adapters, authentication stores and public
release qualification remain outside the supported matrix. Legacy format 1 remains trusted-only.
Scheduling requires a running Host; package removal never erases independently retained user outputs.

## Requirement-to-evidence reconciliation

| Existing gate | Evidence used without duplicating walkthroughs |
| --- | --- |
| C06/K2 | Authenticated structured meeting result and native tool read; six native component cases across the final component/execution logs; current ownership, provenance, source/policy, stale/revoked and result-schema tests; Host question UI and ordered subscription tests. Synthetic question/fault fixtures remain distinct from real model calls. |
| C07–C09/K3 | Installed active weekly child cancellation versus active independent-task continuation after uninstall; native descendant/attempt checks, durable delegation replay and both handoff/removal orderings; exported work ZIP and retained Library/task/chat results. |
| K4 | Current native bridge/DOM/style/storage/stop observations plus production egress receiver qualification; preserve P02's exact-engine and resource limits rather than claim universal containment. |
| K5 | Real immediate/long-work broker calls, continuing music lifecycle, source-review tests including declined replacement and changed grants; current native source/installation generation checks. |
| K6/K7 | Actual retained PPTX cross-package read, embedded image and independent reader; dependency/transfer atomicity and revoked/read-only native checks; actual editor/save/cancel, migration/rollback and music stop/restart. |
| R15/K8 | Real no-Page count/collect and disabled discovery; invalid schema/read-effect native tests; common Job cancellation/checkpoint tests and native command timeout; M1 repeated in the isolated runtime. |
| K9 | External kit-generated archives across the phases; second clean profile install/retry/cancel; current compatibility fixtures, exported-kit build tests, profile separation, developer reload and Skill conflict/recovery tests. |
| K10 | Actual authenticated scheduled draft, single occurrence after restart, reviewed resume boundary and removal; current deterministic clock/missed/duplicate/revoked-scope tests. |
| T08/K11 | Consolidated matrix, exact final bundle/kit identity, documented limits and existing PR delivery; qualified runtime boundary passed; merge/release remains a human decision. |

Local machine receipts retain exact schedule/Job/Agent/artifact identities and archive hashes:
`weekly-receipt.json`, `authenticated-work-receipt.json`, `presentation-receipt.json`,
`headless-command-receipt.json`, `checkpoint-game-music-receipt.json`, `runtime-receipt.json`,
`chat-receipt.json` and `second-profile-receipt.json`. They contain synthetic test data, not credentials.
