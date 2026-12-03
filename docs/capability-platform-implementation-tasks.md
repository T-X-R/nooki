# Capability platform task checklist

Execution rules, verification codes and code-owner map: [implementation plan](capability-platform-implementation-plan.md).
Behavior and M1–M8 acceptance definitions: [approved design](capability-platform-design.md).

Implementation is complete on the qualified matrix. Checked entries require linked evidence; writing a plan does not
complete a task. The revised execution policy below controls development order and deferred acceptance; original
dependencies still identify integration requirements. S/M are target slice sizes, not duration estimates. File lists identify the initial
footprint; apply the plan's splitting rule if inspection reveals more work. Each public change also
updates the canonical contract, exported kit/Skill and its receipt as part of the same delivery.

## Completed delivery — usable toolbox (2026-12-03 acceptance)

**State: implementation and consolidated acceptance complete on the declared macOS/Codex matrix.**
The [final acceptance receipt](capability-platform-final-acceptance.md) records all M1–M8 outcomes,
current regressions, reused evidence and explicit limitations. Nooki 0.44.4 and kit 0.42.4 are the
final assembled delivery. No scope was removed and no new preparation/checkpoint IDs were added.
PR #38 remains for human review/merge; this is not a release or cross-platform support claim.

**Final continuation (C06–C09, R15, K2–K11, T08):** authenticated meeting work, explicit independent
delegation, chat creation/continuation, actual broker invocation and result reopening, music during
chat navigation, game containment, legacy conversion/rollback, scheduled draft lifecycle and second
clean-profile development are recorded in the consolidated receipt. Active package-child cancellation
and independent work surviving active producer removal have distinct installed evidence. Current
native receiver checks close the production egress gap. The final fixes preserve captured approved
chat sources across broker calls and release a cancelled pre-turn native process without inventing
a remote outcome. JavaScript tests (291 platform + 5 capability), native suites, actual-component
interaction/cancellation/recovery cases and required build/install checks pass. Historical failed
attempts and uncertain receipts are retained, not rewritten as successful execution.

Historical delivery entries below describe their state at the time; their deferred-acceptance wording
is superseded by this final receipt and the completion notes on the original task headings.

Follow the [revised execution policy](capability-platform-implementation-plan.md#current-execution-policy--revised-2026-11-27).
Develop the complete original feature set with focused core tests first. Broader installed regression,
compatibility, long-run, fault-matrix and install/upgrade/removal acceptance is consolidated after
functional development. Historical unchecked acceptance stays visible without blocking unrelated
implementation; do not relabel deferred tests as passed or add more suffixed preparation checkpoints.

**Delivered functional path:** versioned package → isolated page/command/service → private state
and Host services → independent stop/removal. Meeting work, retained results, independent delegation,
chat, presentation, music, game, headless commands, schedules and exported-kit development have the
scoped installed/native/core evidence recorded in the final receipt.

**Consolidated command/weekly continuation (R15/T08):**
The installed chat broker completed the immediate count command without a Job and the reviewed
collect command with one observable completed Job, three checkpoints and two selected synthetic
sources. The weekly package then exposed a Host-controller bug: temporary native busy refusals
ended execution and cancelled the child. The focused regression now passes with cancellation-aware
read polling and bounded pre-creation admission retries; mutations and uncertain outcomes are not
replayed. Nooki 0.44.3 was rebuilt/reinstalled; strict deep signing and all executable section/UUID
comparisons passed. Kit 0.42.3 was exported. The subsequent unlocked continuation completed scheduled generation, restart deduplication and
removal; see the consolidated receipt for exact scope and logs.

**Authenticated tool startup correction — 0.44.2 (C06e/T08):**
The owner asked the assistant to operate the official login flow. The independent workspace now
reports ChatGPT login. Its first actual model response exposed a packaging defect: the native server
was present but `codex-code-mode-host` was missing, so the model could not read approved inputs.
The official same-version helper is now integrity-pinned, bundled and checked before approval and
launch; its digest is part of the approved policy. A missing/changed-helper regression failed before
the fix and passes afterward. The native fixture now executes the actual tool against approved input
and verifies recovery without resubmitting the turn. Core checks passed (38; five opt-in tests remain
separate), and the focused native tool/reconnect test passed. Logs: `/tmp/nooki-tool-host-{red,green,core,native}.log`.
The notes example 1.0.2 can prepare a new request after a terminal outcome while retaining current
notes, published outputs and tasks. Revoked old-installation requests unlock a new request and require
fresh document selection. Its focused UI regression passed. Installed authenticated
generation completed with a valid synthetic summary, Library publication, non-running todo, attached delivery,
saved chat draft and explicitly delegated independent task. That task reached review with a Markdown
draft after the package page was stopped. Its delivery and retained attachment were inspected in the UI; the saved chat draft was sent with
synthetic sources and received three review suggestions. After package removal, Library notes and the
independent task remained available. Remaining M1–M8 gates are still in progress; the earlier unusable response is not counted as a successful summary.
The same installed pass found page replacement waiting on exit animation frames. The shell now
replaces pages immediately; the suspended-frame navigation regression failed before and passed after
the fix (`/tmp/nooki-navigation-{red,green}.log`).

**Fresh-workspace login correction — 0.44.1 (T02/T08):**
Installed acceptance found that Codex 0.170.0 rejects a nonexistent `CODEX_HOME` before login.
The copied command now creates only the empty independent directory before invoking Codex; opt-in
and merely viewing status still create no account files. A subprocess regression executes the actual
shell-quoted command against a stub CLI with an apostrophe in the profile path, verifies the separate
HOME/CODEX_HOME and login arguments, and leaves the new directory empty. It failed before the fix;
all four native profile tests pass afterward (`/tmp/nooki-login-directory-{red,green}.log`).
At this earlier checkpoint the independent directory was not logged in. The later official login
and tool-startup correction are recorded above.

The installed 0.44.0 window is responding again. Its checkpoint 2.0 page created a new Job, displayed
the deliberate first failure, and completed explicit retry on attempt 2 with both checkpoints retained.
The Library contains one published `Checkpoint demo`. After separate owner approval, native rollback
restored version 1.0 and its page; the published document remains readable and both historical tasks
remain. The game ZIP was reviewed/installed; the first revealed card survived navigation and reopening.
The work package was reviewed/installed and selected the synthetic document through the Host picker.
These are partial consolidated receipts, not completion of M1–M8 or T08. No new checkpoint tasks are added.

Music 1.1 was installed with the approved three permissions. Native selection of synthetic WAV audio
and Host service review led to playback; pause reported 5.2/8.0 seconds and created no Job. After the
0.44.1 restart, the service count was zero, playback stopped and the file had to be selected again.
A reviewed 120-second synthetic clip continued across game navigation (1.7 → 11.2 seconds, still
playing). Disabling the package changed the service count from one to zero; uninstall removed its
catalog entry while other packages remained. This records the observed M3 flow on the qualified Mac;
it does not close unrelated K7/K8 criteria. Local evidence is in the existing acceptance directory,
including `checkpoint-game-music-receipt.json` and `progress.json`.

Desktop build/install passed for 0.44.1 (700.99 MiB, native release compilation 1m 10s); strict deep
signature verification passed. Installed SHA-256:
`33f9adb87b9d6ae9ce72f1834d16030b274aa98172c7a6bf798d9d6e2a2a2c47`;
built/installed normalized code SHA-256:
`da0b24969f1c3419b16c43e807ed966f34963b018fc2d14ba6a6dfd06b70bd95`.
Logs: `/tmp/nooki-login-directory-desktop-{build,install}.log` and
`/tmp/nooki-login-directory-installed-identity.log`. Kit 0.42.1 was exported after building; the same
profile reopened and its installed UI displays the corrected command. Contract 0.38.0 is unchanged.

**Real Codex in independent test workspaces — 0.44.0 development/core fix (T02/T08):**
The assembled acceptance run confirmed that baseline test profiles rejected every ordinary Agent
launcher, preventing real chat/delegation testing even after separate login. Developer center now
requires explicit consent to enable Codex for that workspace. The choice persists in its own profile
marker; fresh profiles stay disabled. Native admission permits only the Codex launcher and the
capability Codex owner, with the original Host reviews still required. Profile ownership and separate
HOME/CODEX_HOME/CLAUDE_CONFIG_DIR are revalidated. No account files or ordinary data are copied.

The panel provides a shell-quoted, workspace-specific Codex file-login command and refreshes Agent
status after login. Codex owns authentication; Nooki does not collect credentials. This is an opt-in
for the test workspace, not a new Agent adapter or proof of a model run. Contract 0.38.0 is unchanged;
kit 0.42.0 documents the Nooki 0.44.0 workflow.

Core evidence: four native profile tests cover default refusal, explicit ownership-bound opt-in,
Codex-only launching, retained WebKit identity and separate login paths, without spawning an Agent.
The developer-center UI test covers disabled-before-consent, one enable request, copying the separate
login command, existing trial/reload flows and failure visibility with synthetic IPC. TypeScript
compilation passed. Logs: `/tmp/nooki-trial-codex-{native,types,ui}.log`. Actual account login and
installed Codex execution remain part of T08, not inferred from these checks.

**Consolidated installed acceptance in progress:** the 0.43.0 test profile completed native developer
Skill integration, reviewed checkpoint 1.0.0 installation, a failed legacy Job, and reviewed 2.0.0
migration. Native files retain the old Job/code, copied private value, migration marker and rollback
record. At that point desktop coordinate control reported `noWindowsAvailable` while the test process
stayed live; interaction subsequently recovered and the page/retry/rollback receipts are recorded above.
No navigation defect was concluded from that interaction failure. The owner approved all twelve archived
acceptance packages and their synthetic-data/Codex/chat/delegation/schedule scope. Local inventory,
authorization and progress: `/tmp/nooki-final-acceptance-17__b279/`.

Desktop build/install and strict deep signature verification passed for Nooki 0.44.0
(700.99 MiB; native release compilation 54.20s). Installed executable SHA-256:
`bdd9a455c3c19d1f1303bb68bea0d147701f6fef8359d413e6f4fc26f39984c7`. Built and installed code matches after signing normalization
(`b06f1438f842f784685b41603b06855aed1acc8f2485b4dff4d7f092d5d3f1f6`). Logs: `/tmp/nooki-trial-codex-desktop-{build,install}.log`
and `/tmp/nooki-trial-codex-installed-identity.log`. Kit 0.42.0 was exported after building.
The same acceptance profile was reopened; its 2.0.0 package and original task/data remain.

**Compatibility delivery — 0.43.0 tooling follow-up (T03):**
`npm run capability:conformance` now runs the shared versioned legacy/format-2 fixture matrix through
both public and native validators, together with the existing archive/source-review, independent-kit,
profile separation and developer-integration checks. Its JSON report records exact versions,
checkout/dirty state, fixture hashes, OS/WebKit, per-command outcomes and log paths. It explicitly
marks installed and authenticated execution as not run. The
[compatibility guide](capability-compatibility.md) documents the actual qualified macOS/WebKit pair,
Codex-only support, the distinction between minimum declarations and tested historical binaries,
legacy conversion, unsupported combinations and user-facing recovery guidance.

The matrix contains 18 version-pinned reference packages and nine refusal cases. It found an old
source-review test writing a pre-migration filename and non-JSON content; that fixture now uses the
current hashed-key JSON format. Product validation was not relaxed. This is tooling/documentation
for the existing 0.43.0 behavior; no new API or runtime version is introduced.

Verification passed: 37 public-kit/profile checks and 15 native checks, with the same 27 manifest
cases evaluated by both checkers. Result: `/tmp/nooki-conformance-20261203-final/report.json`;
logs: `public-kit.log` and `native-installer.log` in that directory. The initial failure is retained
at `/tmp/nooki-conformance-20261203/report.json`. T03 development/core delivery is complete;
K9/T08 still require the actual second-profile developer walkthrough and assembled installed flows.

Desktop build/install and strict deep signature verification passed for Nooki 0.43.0
(700.95 MiB; native release compilation 50.21s). Installed SHA-256:
`56aa4907b86ac683ca0da647ec0c78d8613763ecfc6b048c2ebef32289051802`. Built and installed code matches after signing normalization
(`10d86a1d8724abd0270b1daeb23792f82c512db4288aaea2f913f78e7f0a5fa1`). Logs: `/tmp/nooki-conformance-desktop-{build,install}.log`
and `/tmp/nooki-conformance-installed-identity.log`. The portable kit was exported after the desktop
build to `dist/workbench-capability-dev.zip`.

**Legacy conversion and checkpoint workflow — 0.43.0 development/core tests (T07):**
An installed external v1 package can now upgrade to a same-ID format-2 package with an explicit
`legacyMigration` declaration for its exact source version. Host source/replacement/permission review
precedes copying only that package's browser-private JSON. The existing storage-only migration runtime
works on staging; the existing journal activates code/data together. Failed migration preserves the
old installation. Successful migration retains the original payload and browser data for reviewed
rollback. Unknown native data schemas and unsupported legacy versions are refused. Historical tasks
and Library documents remain; old attempts cannot resume under replacement code.

Checkpoint demo 2.0 is an independent isolated page/Job using only the public SDK. It retains pending
requests, lists historical runs, supports cancellation and explicit retry, and reuses a completed
preparation checkpoint before publishing once. Its original v1 source remains in `legacy/`. The
exported kit adds `isolated-checkpoint` as its eighth isolated template. The
[legacy inventory and migration guide](capability-legacy-migration.md) explicitly retains the meeting
notes reference, hidden weekly-review package and legacy starter without claiming their conversion.

Core evidence: ten focused JavaScript/kit tests passed, including scoped JSON copy, the actual migration
module/TaskRunner and independent export/check/pack. Three native update tests passed for staging,
code/data activation, rollback and journal recovery; the legacy test was rerun after adding refusal of
unknown native values. TypeScript compilation passed. The actual checkpoint page/Job/runner passed
uncertain-start/reopen, completed-checkpoint retry, one publication and cancellation with synthetic
Host storage. The actual installer UI passed consent/cancel, scoped legacy copy and incompatibility
blocking with synthetic IPC. Logs: `/tmp/nooki-legacy-{kit,native,native-final,ui,review-ui}.log`.
Contract 0.38.0 / kit 0.41.0 target Nooki 0.43.0.

T07 development/core delivery is complete. Installed v1-to-v2 migration, authenticated Codex and the
broader compatibility/restart/restore/removal matrix remain in the consolidated T03/K9/T08 acceptance;
these checks are not prerequisites for continuing unrelated feature development.

`npm run desktop:build`, `npm run desktop:install` and strict deep signature verification passed for
installed Nooki 0.43.0 (700.95 MiB; native release compilation 49.07s). Installed executable SHA-256:
`56aa4907b86ac683ca0da647ec0c78d8613763ecfc6b048c2ebef32289051802`. Built and installed executable code matches after accounting for
installation signing (normalized code SHA-256 `10d86a1d8724abd0270b1daeb23792f82c512db4288aaea2f913f78e7f0a5fa1`).
Logs: `/tmp/nooki-legacy-desktop-{build,install}.log` and `/tmp/nooki-legacy-installed-identity.log`.
Portable kit: `dist/workbench-capability-dev.zip`. Local upgrade fixtures:
`docs/local/checkpoint-demo/com.example.checkpoint-demo-{1.0.0,2.0.0}.capability.zip`.

**Independent development kit — 0.42.0 development/core tests (T01):**
New projects now default to a format-2 page. The exported creator lists seven isolated workflow
templates: private page, Library notes, Codex work, chat replies, dependent/background Jobs, weekly
drafts and page-free commands. Explicit `--template legacy` preserves the older React starter.
All templates copy their own types, tools and preview and reject an existing destination. The isolated
preview mounts the declared page, switches language/theme/width and simulates only private storage;
other Host services fail explicitly, and headless packages show instructions instead of a dummy page.

The native format-2 installer and portable packer now consume the same compatibility data for Host API,
permission minimum versions, required-service versions and permission prerequisites. This closes the
native inspection gap for newer board/chat/schedule permissions. Numeric version syntax is consistent.
Kit assembly fails on schema/type/SDK service drift, validates offered templates and generates the
compatibility guide from that data. The canonical Skill distinguishes isolated and legacy development.
Native build dependency tracking now covers all exported examples, avoiding stale embedded templates.

Core evidence: eight JavaScript checks pass, including independent scaffold/type-check/check/pack for
all seven isolated templates and the legacy starter. Thirteen native installer/integration checks
pass, including contract permission round-trips, minimum-version refusal and preservation of modified
Skills across update/recovery. The exported default preview passes actual Chrome checks for private
state, language/theme/width switching and the advertised reload reset. These are developer-flow and
core contract checks, not a claim of authenticated runtime acceptance. Logs:
`/tmp/nooki-kit-{core,native,ui}.log`. Contract 0.37.0 / kit 0.40.0 target Nooki 0.42.0.

T01 development/core delivery is complete. All remaining reference-package installed execution,
clean-profile developer integration and supported-platform/conformance evidence stay in T03/K9/T08.

`npm run desktop:build`, `npm run desktop:install` and strict deep signature verification pass for
installed Nooki 0.42.0 (700.95 MiB; native release compilation 48.99s). Installed executable SHA-256:
`c020bed4eec63417575b39ce930fc118ae4c09da87b778ca3bf613b037c5aba7`. Built and installed executable code matches after accounting for
installation signing. Logs: `/tmp/nooki-kit-desktop-{build,install}.log` and
`/tmp/nooki-kit-installed-identity.log`. Portable kit: `dist/workbench-capability-dev.zip`.

**Resume existing work — 0.41.0 development/core tests (R02):**
Format-2 Agent, conversation, Job and service subscriptions now share serial snapshot delivery,
change suppression, scoped opaque cursors and transient read reconnection. Reopening resumes the
same run reference with a fresh `reset` snapshot; no event history or automatic execution replay is
claimed. Async consumers finish before the next read. Unsubscribe discards late reads; revoked or
unsupported access stops observation. Native Agent/conversation/Job projections carry stable content
revisions; service revisions remain numeric. Progress changes participate in the Agent revision.

Chat notes 1.1 saves its cursor, reconnects after a temporary read failure, reopens the retained
reply and publishes it explicitly. Refresh only observes the existing turn. Contract 0.36.0 / kit
0.39.0 ship this API and author guidance. Core evidence: 12 focused SDK/conversation/Job checks,
the native conversation flow, two native Agent boundary checks and two native Job admission/snapshot
flows pass. The actual page, Host review
and SDK pass a synthetic browser flow through approval, lost send reply, short read interruption,
cursor resume/reopen and publication with one send. TypeScript passes. Logs:
`/tmp/nooki-observation-{js,native,agent,jobs,types,ui,export}.log`. An independently exported kit
checks and packs Chat notes 1.1 outside the checkout. The local ZIP is
`docs/local/isolated-chat/example.chat-notes-1.1.0.capability.zip`.

R02 development/core scope is complete. Installed/authenticated observation across full restart,
revocation/restore/platform combinations and production containment remain in consolidated acceptance;
this does not mark K4 or the final toolbox acceptance passed.

`npm run desktop:build`, `npm run desktop:install` and strict deep signature verification pass for
installed Nooki 0.41.0 (700.92 MiB; native release compilation 48.03s). Installed executable SHA-256:
`ba0470fc0108014dbb643808279a4db0924f3ff6033bbe5bd743cd198a9a0349`. Built and installed executable code matches after accounting for
installation signing. Logs: `/tmp/nooki-observation-desktop-{build,install}.log` and
`/tmp/nooki-observation-installed-identity.log`.

**Authorized weekly drafts — 0.40.0 development/core tests (T04–T06):**
Weekly drafts 1.0 connects selected Library snapshots, a reviewed weekly schedule, one scoped Codex
generation, retained Job results and explicit publication to Library. The same package offers a
manual preview through the ordinary Agent review. Host Tasks shows schedules, next/missed occurrences,
pause/remove controls and a route back to the package for review/results. Resuming requires a fresh
Host review. Closing a page preserves its schedule; closing Nooki provides no scheduler service.

The native schedule store binds package/version/restore identity, declared schema-valid Job input,
fixed IANA timezone, selected-snapshot policy, skip-missed policy and draft effects. It uses the existing
Job runner with durable stable occurrence admission. First polling after downtime skips missed work;
polling discontinuities over 60 seconds, overdue and overlapping occurrences do not catch up.
The review explicitly allows brief dispatch delays within one minute while the Host is running. Device timezone changes
do not alter the stored zone. DST gaps skip that occurrence; repeated wall times use the first instant.
Disablement/version/permission/restore changes prevent admission; re-enable does not silently resume.
Uninstall prevents admission immediately and reconciliation marks schedules removed while retaining history.

An optional exact Codex proposal is approved with the schedule. Native automatic admission accepts
only that proposal on its original running root Job, binds its captured component/policy stamp and
supplies one fixed Agent key per occurrence. Caller-selected keys, changed prompts and child Jobs cannot
expand the approval. The existing native Codex owner and parent cancellation remain in use. Scheduled
Jobs inherit `draft` effects, blocking shared publication/chat/board/service effects. Their occurrences
cannot be retried as new attempts; manual regeneration gets separate review.

Core evidence: two deterministic native flows cover weekly timezone/DST rules, no schedule before
approval, exact creation/occurrence replay, admission effect checks, fixed Agent proposal/policy scope,
missed restart, reviewed resume, disable/re-enable and uninstall. Nineteen focused SDK/review/Job-runner
checks and TypeScript pass. The actual weekly page, Host review, Job module and runner pass one synthetic
browser flow for dismissal, lost confirmation reply/reopen, a single generation for duplicate triggers,
explicit publication, pause, reviewed resume and removal. No real model call is claimed by these tests.

Contract 0.35.0 / kit 0.38.0 include the APIs, policies and complete example. An exported kit independently
checks/packs the weekly ZIP outside the checkout using local dependencies. ZIP:
`docs/local/isolated-weekly-report/example.weekly-drafts-1.0.0.capability.zip`. Logs:
`/tmp/nooki-schedules-{core,js,types,ui,export}.log`. Actual installed/authenticated scheduled Codex
execution, broad restart/lifecycle/fault matrices and M6/K10 acceptance remain in the consolidated pass.
This completes the development/core portions of T04–T06, not the final scheduling gate.

`npm run desktop:build`, `npm run desktop:install` and strict deep signature verification pass for
installed Nooki 0.40.0 (700.94 MiB; native release compilation 44.63s). Installed executable SHA-256:
`73eb7d731ac4313548852dbf683c29df5b3eec7272a56fbd7a6deda46bd898d7`. Built and installed executable code
matches after accounting for installation signing. Logs: `/tmp/nooki-schedules-desktop-{build,install}.log`
and `/tmp/nooki-schedules-installed-identity.log`.

**Reviewed Codex chat and retained replies — 0.39.0 development/core tests (R02):**
Chat notes 1.0 selects Library notes, creates an empty Codex chat, requests Host confirmation for
one message, observes its reply after reopening and publishes the answer to Library. Separate
`conversations.create` / `conversations.continue` permissions and version gates keep creation,
draft handoff and sending distinct. The review identifies the actual destination and explains
that the shared reply can use existing chat context and tools.

The native receipt store captures exact selected sources and accepted intent. Creation is journaled
before remote submission; an uncertain creation never triggers automatic resubmission. Repeating
an approved send returns its existing turn. Confirmation delegates independent user-owned work
to the existing conversation task runner, with durable start admission, cancellation in Tasks and
observation-only recovery. Closing/removing the package does not cancel accepted work. Restored
pending approvals are not started. Package `get`/`subscribe` exposes only its approved turn, never
unrelated conversation history. Legacy/browser-preview hosts report these operations unavailable.

Core evidence: one native flow verifies permission checks, uncertain creation/replay, no task before
approval, exact approved send/replay, foreign result refusal, changed-intent refusal and independent
Host admission after package disable. The existing native board/handoff service flow also passes
(re-run with local socket access after sandbox denial). Twenty-two focused SDK/review/task-runner tests and TypeScript
pass. The actual reference page and Host dialog pass a synthetic-data browser flow: choose notes,
create without sending, dismiss, confirm, lose the reply, reopen/retry without another send, retain
and publish the result. This is development/core evidence, not authenticated Codex acceptance.

Contract 0.34.0 / kit 0.37.0 include the API, preview behavior, guidance and example. The exported kit
independently checks and packs Chat notes outside the checkout using local dependencies. ZIP:
`docs/local/isolated-chat/example.chat-notes-1.0.0.capability.zip`. Logs:
`/tmp/nooki-conversations-{core,js,types,ui,export}.log`. Installed/authenticated Codex calls, restart,
upgrade/removal combinations and broader concurrency remain in consolidated final acceptance.
R02 remains open for the remaining ordered subscription/recovery contract work.

`npm run desktop:build`, `npm run desktop:install` and strict deep signature verification pass for
installed Nooki 0.39.0 (699.81 MiB; native release compilation 44.89s). Installed executable SHA-256:
`98fd83ff779dc2c241a3014f4b3975bbc2463de1a34418451fe5eccb0f589944`. Built and installed executable code
matches after accounting for installation signing. Logs: `/tmp/nooki-conversations-desktop-{build,install}.log`
and `/tmp/nooki-conversations-installed-identity.log`.

**Dependent Jobs and complete parent cancellation — 0.38.0 development/core tests (R02):**
Note bundles 1.1 now runs a dependent `assemble` Job to read selected snapshots and return text;
the parent checkpoints that result and publishes the retained collection. Its page shows both
parent/child history and results. The Host task view links children to their parent and disables
independent retry after the owning parent attempt ends.

Finite Job callers can use the existing Jobs API for their direct logical children. The Host
captures the active parent attempt and inherited command effect; package input cannot supply
those fields. Native effect admission walks the active ancestry, including durable cancellation,
installation and restore identity. Cancelling a parent revokes descendant Job and Agent authority
in the same cancellation journal operation. The existing task runner aborts dependent local work;
normal parent completion/failure also stops unfinished children. Pending Agent termination stays
visible and blocks retries until reconciled.

Child start identity includes the logical parent rather than its attempt. Retrying a parent finds
the existing child/result. Only explicit retry of stopped child work binds a new child attempt to
the current parent, after reconciling the old one; live work is never reparented. Completed child
results and parent checkpoints prevent publication retries from rerunning finished preparation.
Job context now includes its Host-issued `executionId`. Immediate commands and continuing services
cannot create detached work through this API; declared finite Job entries remain their long-work path.

Core evidence: two native Jobs flows cover page regression, inherited effect/ownership, cancelled
ancestry, rejected late creation and explicit retry rebinding without a new child ID. One native
Agent-journal flow verifies grandchild revocation and retained remote uncertainty without a real
model call. Sixteen task-runner checks pass, including full-tree cancellation, late-write rejection,
normal-end cleanup and pending cancellation. SDK/command checks and TypeScript pass. The actual page,
parent/child Job code and runner pass a synthetic Host browser flow for a lost start reply, failed
child read followed by explicit parent/child retry, failed publication with checkpoint reuse, reopen
and parent cancellation while a child read is pending.

Contract 0.33.0 / kit 0.36.0 include the updated example and guidance. An exported kit independently
checks and packages version 1.1 outside the checkout using local dependencies. ZIP:
`docs/local/isolated-job-notes/example.job-notes-1.1.0.capability.zip`. Logs:
`/tmp/nooki-job-tree-{native,agents,runner,js,commands,types,ui,export,pack}.log`. Installed/authenticated Codex execution,
full lifecycle/restore combinations and broader concurrency acceptance remain deferred. R02 stays
open for conversation creation/continuation and the remaining subscription/recovery contract work.

`npm run desktop:build`, `npm run desktop:install` and strict deep signature verification pass for
installed Nooki 0.38.0 (699.33 MiB; native release compilation 40.85s). Installed executable SHA-256:
`8054f8c9d484392d6d2c9becb1036a400b181992538b04ac07cef96635e52131`. The executable matches the built
code after accounting for installation signing. Logs: `/tmp/nooki-job-tree-desktop-{build,install}.log`
and `/tmp/nooki-job-tree-installed-identity.log`.

**Page-managed background Jobs — 0.37.0 development/core tests (R02):**
The Note bundles page starts a declared Job, selects Library notes through the existing Host
picker, collects approved snapshots and publishes a retained copy. It lists execution history,
observes progress/results after reopening, cancels the observed attempt and explicitly retries
stopped work using completed checkpoints. Pending start/cancel/retry intent is stored before
submission; retrying a lost start reply reuses the same Job, and retrying an old attempt does not
create an extra attempt. A user can explicitly discard a stale request after checking history.

The isolated SDK adds `jobs.start/get/list/subscribe/cancel/retry`. A main-view pump connects native
requests to the existing task runner; there is no second execution engine or durable queue. Native
admission validates declared entry/schema, installation/restore identity and exact write intent
under the existing task-data and authority fences. Creation/retry commits before execution. An
accepted cancellation finishes if the requesting page closes. Closing a page never cancels accepted
Jobs. Old-generation history stays readable but cannot be controlled through the page API. Internal
checkpoints are excluded from snapshots. Other package Jobs are inaccessible.

Core evidence: the native flow covers declared/schema-valid starts, exact persistence/replay,
foreign reads, reopen, retry attempts and lifecycle revocation. All 12 task-runner tests pass,
including stable identity after restart and denied admission before execution. Eight SDK/packer
checks and TypeScript pass. The actual example page, Job code and task runner pass a browser flow
with synthetic Host data for lost-reply/reopen, failed publication followed by checkpoint reuse,
retained results and cancellation without late publication. This is not installed-app acceptance.

Contract 0.32.0 / kit 0.35.0 include the API, documentation and example. The exported kit independently
checks and packs Note bundles outside the checkout using local dependencies. ZIP:
`docs/local/isolated-job-notes/example.job-notes-1.0.0.capability.zip`.
Logs: `/tmp/nooki-jobs-{native,runner,sdk-kit,types,ui,export,pack}.log`.

`npm run desktop:build`, `npm run desktop:install` and strict deep signature verification pass
for installed Nooki 0.37.0 (699.24 MiB; native release compilation 1m 01s). Installed executable
SHA-256: `485ad7b4dee2305893ef498313782b190604bad1aaff0bc295903ab3c93ee370`.
Installation re-signs the binary; comparison confirms only its signing payload and signature-size
fields differ from the build. Logs: `/tmp/nooki-jobs-desktop-{build,install}.log` and
`/tmp/nooki-jobs-installed-identity.log`.

R02 remains open for conversation creation/continuation and execution-context Jobs with inherited
authority/cancellation parentage. The page API deliberately rejects execution/service callers;
command-started Jobs remain controlled in the Host UI. Snapshot polling is supported; ordered event
replay is not claimed. Installed multi-package/lifecycle/restore and real Codex acceptance remain in
the consolidated final pass. No package was installed in a personal profile.

**Scoped task viewing and draft editing — 0.36.0 development/core tests (R02):**
Isolated packages can list/read their own tasks and exact, current task revisions explicitly selected
by the user. Separate `board.read` and `board.update` permissions cover summary access and draft
editing. The Host picker displays requested read/update/attachment operations; existing grants
remain attachment-only. Task access shows each grant's scope and supports revocation. Only title and
description of unarchived, unstarted non-Goal drafts are writable. Status, execution, provenance and
acceptance remain Host-owned. Selected grants become stale after task changes; own tasks can refresh.

Updates use the existing task-data lock, authoritative board writer and native revision sequence.
Exact-intent receipts commit with the edit, survive restart/backup and protect against duplicate
writes after a lost reply. A reused key with changed input or stale revision conflicts. Legacy
whole-board saves cannot remove native receipts or bypass stale-save protection. Read/draft commands
cannot update tasks. Lists project task summaries only, without document contents or Agent history.

The independently packaged Task notes page provides create/list/open, explicit existing-task
selection, title/description editing and a private retained request for manual exact retry after
reopening. It displays running tasks read-only. Clearing an uncertain pending request is an explicit
user decision after checking the task board. Unsubmitted text is page-local. No Agent is required.

Core evidence: one native editor flow covers own/foreign scope, read-only versus update grants,
revocation, revisions, unchanged patches, failed persistence, exact replay after restart, backup and
legacy-save receipt retention. Twelve existing task-selection regressions pass; the focused command
effect check rejects updates from read/draft execution. Six SDK/exported-kit checks and TypeScript
pass. The actual Host picker and reference page pass a browser flow with synthetic IPC/Host for scope
review, create/reopen, a committed save with lost reply and retained same-intent retry, own/selected
editing and read-only display. Final review fixed overlapping read/read-update selections to prefer
a current update-capable grant when listing the same task.

Contract 0.31.0 / kit 0.34.0 include the APIs and source. An exported kit independently scaffolds,
checks and packs the example outside this checkout using local dependencies. Output:
`docs/local/isolated-task-editor/example.task-editor-1.0.0.capability.zip`.
Logs: `/tmp/nooki-board-access-{core,selection,effects,kit,pack,ui,types}.log`.

`npm run desktop:build`, `npm run desktop:install` and strict deep code-signature verification pass for installed Nooki 0.36.0. Native release compilation: 47.74s; bundle: 699.17 MiB. Installed executable SHA-256: `c9e8bb3378e5aa0db1030a6fd7ee1cfc422f9ec1124373954c26e28ba600634c`.
Build/install logs: `/tmp/nooki-board-access-desktop-{build,install}.log`.

No package was installed in a personal profile. Installed multi-package editing/upgrade/removal and
the complete concurrency/restore matrix remain in consolidated final acceptance. R02 stays open for
remaining conversation and package Job surfaces; developer conformance and scheduling also remain.

**Developer trial workspace and selected-package reload — 0.35.0 development/core tests (T02):**
Developer center now includes Trial and diagnostics. The ordinary workspace launches an independent
Nooki test process with separate native data, WebKit store and tool homes, without inherited login
or environment. A live child is not launched twice; its status is checked from the process handle.
Within the same parent session a closed trial reuses its directory. Restarting the parent creates a
new trial; old data and desktop.log remain available. Failed child exit is shown after status refresh.
The test window visibly identifies itself in the titlebar.

In the test workspace, Inspect and install ZIP opens the existing source/version/permission review;
no separate installer or approval shortcut is introduced. Developers can select one enabled isolated
package and explicitly reload its installed version. The existing lifecycle path cancels that
package's Jobs, renews its generation, invalidates clients and stops its runtimes. Saved data remains;
shared inputs require fresh selection and work never restarts automatically. Other package identities
are unchanged. Repack edited source and install an update to change code; reload is not file watching.
Diagnostics copy versions, profile paths, runtime support and process status without content or
credentials, and explicitly do not claim a verified real-Agent result. Browser preview cannot trial
install. Kit 0.33.0 and the in-app development guide explain the complete workflow.

Focused native checks pass for separate profile/store routing, actual child environment and scoped
lifecycle invalidation. The real developer panel passes a browser flow with synthetic IPC covering
launch/status, install routing, confirmation-gated reload of only one package, reopen routing,
diagnostics and a visible reload failure. The first UI fixture omitted the existing tasks-write IPC;
the fixture was corrected without changing the lifecycle implementation. Four kit/profile checks and
TypeScript pass. Logs: `/tmp/nooki-trial-{core,scope,ui,kit,types}.log`.

`npm run desktop:build`, `npm run desktop:install` and strict deep code-signature verification pass for installed Nooki 0.35.0. Native release compilation: 53.28s; bundle: 699.07 MiB. Installed executable SHA-256: `e2b4355dcf8e04fbe695fe5c1097264a67228744df2095ae3b0d9a4f45d90543`.
Build/install logs: `/tmp/nooki-trial-desktop-{build,install}.log`.

T02 development/core delivery is complete. Installed multi-window trial/update/recovery walkthroughs,
clean second-user development, compatibility and real Codex outcomes remain in consolidated final
acceptance. T01 kit consistency and T03 conformance work remain open; this increment does not claim
those tasks complete or install a test package into a personal profile.

**Approved document reuse and retained activity — 0.34.0 development/core tests (R02):**
Library notes 1.1.0 can import a previously approved, unrevoked snapshot, edit and publish a copy,
show its recent publication facts and reopen the retained result. The isolated SDK now exposes
`documents.listGrants`, `activity.write` and package-scoped, cursor-paginated `activity.list`.
Publication optionally records a canonical fact without a separate activity-write permission.
The Host sets source, time, ID and parent task; selected targets recheck grants and own-document
targets recheck ownership. Read/draft commands cannot write facts. Package removal retains shared
history and documents. Capability activity provides a Host-owned recent-history view.

Desktop activity now uses the native durable store, participates in user-data backup and imports
legacy browser facts by ID without replacing newer native facts. Existing writers await persistence.
Document publication and its fact are two durable effects: a failed fact write returns an error;
retrying the same publication/key repairs the fact without another document. The package explicitly
keeps unpublished edits and the current note key page-local; publish/repair before leaving.

Core evidence: one native production-dispatch flow covers ownership, denied/forged writes, current
and revoked document grants, stable-key retry, publication followed by failed/repaired fact write,
legacy import, backup inclusion and retained history after removal. Thirteen focused JavaScript
checks cover the SDK, bounded transfers and native client persistence; TypeScript passes. The actual
notes page passes a browser flow with synthetic Host/IPC for select/edit/publish/open, approved reuse,
recent-fact navigation and picker dismissal. Two exported-kit checks pass. Contract 0.30.0 / kit
0.32.0 include these APIs and the updated example. Packed output:
`docs/local/isolated-notes/example.isolated-notes-1.1.0.capability.zip`.
No package is installed into a personal profile. Logs: `/tmp/nooki-activity-{core,js,ui,kit,pack,types}.log`.

`npm run desktop:build`, `npm run desktop:install` and strict deep code-signature verification pass for installed Nooki 0.34.0. Native release compilation: 56.39s; bundle: 699.03 MiB. Installed executable SHA-256: `a00752526aa23d84a62229a1fff509764fc80cc47ef57b3227b807e77703e737`.
Build/install logs: `/tmp/nooki-activity-desktop-{build,install}.log`.

R02 remains open for the other planned Host service surfaces. Native installed walkthroughs,
full backup/restore/update/uninstall combinations, compatibility and authenticated Codex regression
remain in the final consolidated acceptance; no new checkpoint or standalone probe was added.

**Non-AI game, private save and independent stop — 0.33.0 development/core tests (R14):**
the independent Pairs package provides a twelve-card matching game, an original packaged card-back
PNG, exact board/revealed-card restoration, completed-round count and best score. It requests only
private storage and uses no Agent, Job, network or shared Library access. Each move writes one absolute
state before advancing the board; an unknown reply retains that same value for retry. New games keep
scores, while incompatible/malformed saves are rejected instead of silently reset. Declared private
schema version 1 uses the existing Host update/migration/uninstall lifecycle.

The separate Runtime test fixture packages the existing DOM/style/browser-storage/legacy-IPC checks
and deliberate infinite loop through the public kit. No stress entry is included in the game. A
focused production native flow runs actual game code/assets, observes a second move/save while the
other package loops, stops that page in 2 ms and reopens the unchanged saved board. Host DOM/style/
browser storage remains unchanged, the fixture cannot read the game's private value, and there are
zero legacy native escape calls. The initial harness attempted two pages from one package and was
corrected to respect the existing single-page constraint; no runtime policy was changed.

Six focused model/kit/packer tests and TypeScript pass. The actual browser page covers mismatches,
reopening, a lost-save-reply exact retry, round completion, retained best score, new game and narrow
Chinese/dark layout. Exported kit 0.31.0 independently scaffolds/checks/packs both archives outside
this checkout with local Node dependencies. Local outputs:
`docs/local/isolated-game/example.isolated-game-1.0.0.capability.zip` and
`example.runtime-fixture-1.0.0.capability.zip` in the same directory. No package was installed into a
user profile. Logs: `/tmp/nooki-game-{core-kit,ui,native,types}.log`.

`npm run desktop:build`, `npm run desktop:install` and strict deep code-signature verification pass for installed Nooki 0.33.0. Native release compilation: 55.66s; bundle: 699.03 MiB. Installed executable SHA-256: `9d12ab8d125b7475f9bbc8d14f37c4fb6c53ebfaff7f86c55be787d8e7180e2b`.
Build/install logs: `/tmp/nooki-game-desktop-{build,install}.log`. Full installed update/disable/reinstall/private-data removal,
other platform/resource budgets and the broader containment matrix remain in consolidated acceptance.
Next: remaining isolated Host service surfaces and developer/scheduled-report workflows; complete
chat-driven reference-package acceptance in the final assembled toolbox pass.

**Presentation generation, editing and retained reuse — 0.32.0 development/core tests (R13):**
the independent presentation package edits a packaged two-slide PPTX template with six text fields.
The original geometric PNG and all layout parts remain inside each exported file. The page retains
source-specific drafts, uses Host leave guards and publishes an immutable copy with an editor target.
Unknown saves retain the exact bytes/key for retry. Its conversation command uses the existing Job
checkpoints for one publication intent and returns a retained reference plus a reopen target. No
new Host API, AI dependency or online presentation service is introduced.

A separate read-only Presentation reader uses approved Library artifact selection to display slide
text and the embedded image. The production native fixture saves using the actual editor, reopens
and edits the selected original, removes the producer, and reads the original text/image through the
actual second package. Both original and edited retained files are exported for independent reading.
The browser core flow covers edit/save, a lost reply after commit with exact-byte retry, reopening,
discard, checkpointed command replay and picker dismissal/read. Native image display uses bounded
inline PNG data after the first Blob-based version failed decoding; the corrected native flow passes.
Python-pptx independently reads five generated files (three browser/command and two native exports),
checks two slides, expected editable text, identical embedded images, valid ZIP CRCs and no external
relationships. Five kit/packer tests and TypeScript pass.

Exported kit 0.30.0 includes editable sources, pinned MIT fflate 0.8.2, its license, the original
PPTX template materializer and a separate reader manifest. An external kit workspace builds/checks
and packs both ZIPs using the exported sources and local Node dependencies, without Host source
imports. Local outputs: `docs/local/isolated-presentation/example.isolated-presentation-1.0.0.capability.zip`
and `example.presentation-reader-1.0.0.capability.zip` in the same directory. No package was installed
into a user profile during this increment. The editor supports its fixed template and bounded text;
the consumer is a text/image reader, not a full PowerPoint renderer.

Logs: `/tmp/nooki-presentation-{ui,native,independent,kit,types}.log`. Installed/authenticated chat,
export-dialog cancellation, Office/viewer compatibility and the complete two-draft/removal/fault
matrix remain in consolidated acceptance.

`npm run desktop:build`, `npm run desktop:install` and strict deep code-signature verification pass for installed Nooki 0.32.0. Native release compilation: 54.80s; bundle: 699.01 MiB. Installed executable SHA-256: `9f714f1c5097830b491c343296218f7bcdcdccdeb161203e88e9c57e833f77ff`.
Build/install logs: `/tmp/nooki-presentation-desktop-{build,install}.log`. Next: R14 non-AI game, then the remaining isolated Host/developer/scheduling work and final acceptance.

**Selected local audio and immediate service controls — 0.31.0 development/core tests (R12):**
the independent music package now selects local WAV/MP3/M4A/AAC audio through the native Host picker,
starts an approved continuing service, and supports pause/resume/stop without AI or a Job. Selection
returns bounded installation-scoped handles, never filesystem paths. Only the approved service can
open a runtime-scoped range-readable URL. Changed files and stale generations/restore scopes are
rejected; the last runtime releases selections. Disable/removal destroys playback views. The generic
service control contract validates ownership, declared input schema and command effect, and awaits
bounded acknowledgement rather than starting another service.

Core evidence: two native tests cover selection ownership, changed files, handle cleanup and control
schema/acknowledgement. Eight SDK/kit cases and TypeScript pass. The browser fixture covers picker
dismissal, selection without autoplay, play, pause/resume and stop using the actual package page.
The production native fixture approves a synthetic WAV through the same native selection boundary,
runs the actual package, observes playback after page close, pauses in 433 ms, resumes, and verifies
no Job creation plus stopped views/expired handles after disable. Native OS picker interaction,
additional codecs and the broader installed lifecycle matrix remain in final acceptance. A paused
background WebKit view initially suspended control delivery; Host-owned background runtime scheduling
now keeps it responsive, while finite handlers retain native deadlines. No engine qualification
matrix was reopened for this feature.

Contract/kit 0.29.0 export the media/control interfaces and complete music package. An exported kit
outside this checkout independently checks and packs `example.isolated-music` 1.1.0 (reusing local
Node dependencies). Local ZIP: `docs/local/isolated-music/example.isolated-music-1.1.0.capability.zip`.
Logs: `/tmp/nooki-local-music-{core,sdk-kit,ui,native,types}.log`.
`npm run desktop:build`, `npm run desktop:install` and strict deep code-signature verification pass for installed Nooki 0.31.0. Native release compilation: 47.92s; bundle: 698.79 MiB. Installed executable SHA-256: `a30c390299d2865c847cfcffeef37fd697ddfd05bc414e24b501e3122dfff691`.
Build/install logs: `/tmp/nooki-local-music-desktop-{build,install}.log`. Next: R13 presentation generation/edit/export,
then the remaining game/headless/Host integration work and consolidated acceptance.

**Transactional private-data migration and compatible rollback — 0.30.0 development/core tests (R11):**
format-2 packages can declare migrations from exact source data versions. After source approval, the
Host copies private JSON values into a disposable store and runs the migration module in the existing
isolated runtime. Its native receiver permits staged storage and migration bookkeeping only; Agent,
board, publication, navigation and service operations are denied. Thrown errors, stop and the
60-second deadline preserve the installed pair. A final installation/restore/data comparison rejects
concurrent edits instead of overwriting them.

A durable journal switches the private store and registry code/source/generation together. Other
readers reject an unresolved journal; startup recovery keeps the old pair before the registry commit
or the new pair after it. Each update retains one compatible prior code/data snapshot. The package
manager displays rollback versions and private-value/edited-value loss counts, requires confirmation
and rejects a review if private data changes. Rollback consumes that snapshot, preserves enabled
state, revokes old runtime generations and never rewinds published documents/files or Host tasks.
Private schema markers survive backup/restore; mismatched restored data blocks storage access until
a compatible migration is installed. Restore invalidates local rollback authority, and a repair
update cannot offer a rollback to an already incompatible code/data pair.

Core evidence: two focused native tests cover activation, stale-data rejection, loss-review binding,
retained Host output, schema-aware restore/repair and recovery on both sides of the registry commit.
The existing scoped-storage/revocation/backup path is checked for this changed storage surface. The
production native smoke executes both a throwing migration and a successful migration in fresh
synthetic views, verifies denied non-storage effects, independently reads the unchanged original
before activation and verifies the restored original after rollback. Five kit/packer cases pass,
including static migration packaging without code execution; TypeScript passes. Contract and
exported kit 0.28.0 include the migration interface and developer guidance. Logs:
`/tmp/nooki-migration-{core,storage,native,kit,types}.log`.

`npm run desktop:build`, `npm run desktop:install` and strict deep code-signature verification pass for installed Nooki 0.30.0. Native release compilation: 48.58s; bundle: 698.58 MiB. Installed executable SHA-256: `c0854ea97dbc06c5c52c62b89b592767ff1a035e2fbfdcab4138215ff8539b45`.
Build/install logs: `/tmp/nooki-migration-desktop-{build,install}.log`. Broad installed update/reinstall,
ordered fault permutations and handoff/removal races remain in consolidated acceptance. Next:
R12 local-file music is delivered above; presentation and non-AI game workflows remain. Scope is unchanged.

**Editor reopening and draft preservation — 0.29.0 development/core tests (R10):** isolated pages
now receive schema-validated parameters, a stable private-draft context key and recipient-authorized
artifact/document resources. Artifact publication can retain a declared producer editor target.
Library files, chat invocation results and task results expose explicit page-opening actions; pages
can request the same Host-mediated flow. Public targets contain no grants or executable URLs.

The Host reviews the recipient and canonical resource title, binds opening to the current installation
and restore identity, and reuses the grant identity for that approval. Revocation cannot be bypassed
by silently reissuing a grant on reopen. A fresh explicit review can authorize access again. Document
navigation checks the selected revision inside snapshot capture. Missing/disabled/incompatible editors
offer retained export/document access and management without replacing current work. Native view
creation is the opened boundary; subsequent package mount errors expose retry/export controls.

Pages register inspect/save/discard callbacks. The Host mediates Save and leave / Discard / Cancel,
waits for completion and refuses to leave after failed or still-dirty saves. Unresponsive pages offer
an explicit stop rather than an implicit save. Matching healthy editors stay mounted; page replacement
is serialized across React remounts. App navigation keeps the source conversation/document/file-list
or page route. Packages remain responsible for persisting their own drafts and idempotent save intent;
unacknowledged writes after abrupt OS termination are not claimed recovered.

The independent [Text editor](../examples/isolated-editor/README.md) edits retained text/JSON or
selected Markdown, keeps private drafts per stable context and saves new immutable text files with
editor metadata. Original files stay unchanged. Contract/kit 0.27.0 export this complete example.
The independent kit at `/tmp/nooki-editor-kit-SwEM8z/editor` checks and creates
`docs/local/isolated-editor/example.isolated-editor-1.0.0.capability.zip` (ignored; not installed in a
user profile).

Core evidence: one native case checks target/schema/resource validation, grant-free links, changed
installation/restore review rejection, exact document revision capture, failed save replies and missing
targets. One SDK lifecycle case and four kit/packer cases pass. The browser uses the actual editor and
Host dialogs to verify cancel, failed-save retention/retry, save-before-switch, matching-editor reuse,
discard and unavailable-editor export. The production native smoke opens the actual editor with a
selected file after producer removal, exercises its save/discard callbacks, reopens the original and
independently checks both original and saved bytes. Persisted metadata includes the declared editor.
TypeScript passes. Logs: `/tmp/nooki-editor-{core,sdk-kit,ui,native,types}.log`.

`npm run desktop:build`, `npm run desktop:install` and strict deep code-signature verification pass for installed Nooki 0.29.0. Native release compilation: 50.24s; bundle: 698.40 MiB. Installed executable SHA-256: `593bbfe4d9647a38ec66087de5ccdd1443ce695249e6afb58c390451a639a630`.
Build/install logs: `/tmp/nooki-editor-desktop-{build,install}.log`. Installed chat/Codex, broad
lifecycle and return-navigation acceptance remain in the final consolidated pass. Next: R11 transactional private-data migration and compatible
rollback, then complete local-file music, PPT and game workflows. No remaining scope is removed.

**Selected cross-package file reuse — 0.28.0 development/core tests (R09):** the shared Library
picker now accepts isolated artifact selections with exact MIME filters. Host confirmation creates a
recipient-installation / restore / immutable-revision grant; the package receives only selected file
metadata. `artifacts.read-selected` is separate from publication. `artifacts.readSelected` transfers
verified original bytes through bounded chunks and checks revocation during the read. It supports
cancellation and releases its native buffer; references alone confer no authority or write access.

Library → Generated files exposes recipient/purpose records and revoke controls. Grant authority is
local and excluded from portable backups; restoring data invalidates existing access. Producer removal
keeps the output readable, while recipient lifecycle changes require a new selection. One file read
per runtime is retained with five-minute inactivity expiry and the existing 16 MiB file limit.
Document and file selection share the dialog but use separate requests; mixed-kind selection is not
supported. Existing document selection and legacy document clients retain their contracts.

The independent [File reader](../examples/isolated-file-reader/README.md) displays WAV metadata,
raster previews and bounded text/JSON excerpts. It saves the selected grant/reference for explicit
rereads, reports cancellation/revocation and never modifies the source. Contract/kit 0.26.0 include
this example alongside Sound files. The exported kit at `/tmp/nooki-artifact-selection-kit-v872em/reader`
checks and packages `docs/local/isolated-file-reader/example.isolated-file-reader-1.0.0.capability.zip`
(ignored; not installed in a user profile).

Core evidence: one native selection case covers producer removal, repeated confirmation, recipient
and revision scope, denied publication from a read-only recipient, unrelated-file denial and revocation
between chunks without changing the original. The existing native document adapter case still passes.
Twelve focused SDK/document-client cases, four kit/packer cases and TypeScript pass. A browser flow
uses the actual File reader, shared picker and revoke UI with synthetic IPC. The production native
smoke uses two independent archives: publish the original WAV, uninstall its producer, approve the
recipient and read the original 64,044 bytes through its isolated SDK. No personal data or Agent is used.
Logs: `/tmp/nooki-artifact-selection-{core,doc-regression,sdk,kit,ui,native,types}.log`.

`npm run desktop:build`, `npm run desktop:install` and strict deep code-signature verification pass for installed Nooki 0.28.0. Native release compilation: 47.01s; bundle: 698.27 MiB. Installed executable SHA-256: `eaaadc5ea60e1195808b8e6c2cb7d41a4612f6c9d23ae8a43b4790106a47745e`.
Build/install logs: `/tmp/nooki-artifact-selection-desktop-{build,install}.log`.
Broad installed/lifecycle acceptance remains in the consolidated final pass. Next: R10 editor reopening and draft preservation, then R11 migration and complete
music/PPT/game workflows. Codex remains the sole Agent adapter; no remaining feature scope is removed.

**Self-contained illustrated reports — 0.27.0 development/core tests (R08):** isolated document
publication accepts named package-image dependencies and `{{asset:name}}` placeholders. The native
Host resolves only declared package files under `assets/`, validates raster type/count/size, and
embeds the complete bytes before calling the existing document writer. Missing/disallowed images,
undeclared placeholders and oversized expansion fail before a new document revision is published.
The SDK snapshots dependency declarations before queuing work. This reuses `documents.publish` and
adds no access to other packages or arbitrary Host paths/URLs.

Images are part of the committed content, so current documents, retained history, selected-source
snapshots and backups keep their own bytes without a separate cleanup graph. The Library editor and
history/source renderer display safe raster data URLs; editing preserves them. SVG/HTML data URLs
are not enabled. There are at most 16 images / 512 KiB combined raw bytes, and expanded content remains
within the existing 2 MB document limit. Binary generators must embed required media in their own
complete files before R07 artifact publication; valid self-contained PPTX generation remains R13.

The independent [Illustrated report package](../examples/isolated-report/README.md) publishes an
original PNG chart and editable report using synthetic values. Contract/kit 0.25.0 include its source
and image generator. The independent exported kit at `/tmp/nooki-dependencies-kit-tY2ujo/report` checks
and creates `docs/local/isolated-report/example.isolated-report-1.0.0.capability.zip` (ignored; not
installed in a user profile).

Core evidence: one native publication case verifies failed dependency resolution leaves no output or
preserves the previous revision, bounded expansion, retained old/current images after producer removal
and backup inclusion. Two focused SDK/render-policy tests and four kit/packer cases pass. A browser
flow exercises the actual Library history and rich editor: embedded PNG decoding, image preservation
on edit and rejected SVG data rendering. The production native smoke publishes through the actual
isolated SDK, deletes the producer archive and decodes the retained PNG in WebKit afterward. No Agent,
network service or personal data is used. Logs:
`/tmp/nooki-dependencies-{core,sdk,kit,ui,native-smoke}.log`.

`npm run desktop:build`, `npm run desktop:install` and strict deep code-signature verification pass
for installed Nooki 0.27.0. Native release compilation: 46.60s; bundle: 698.20 MiB. Installed
executable SHA-256: `3ed23c270c8c3e21209dee49420a62c218480e17d5f447f0716106b8608c71d0`.
Build/install logs: `/tmp/nooki-dependencies-desktop-{build,install}.log`. Full installed
reference-package acceptance stays in the final pass.
Next: R09 recipient-scoped selection/read access to retained artifacts, followed by editor reopening,
private-data migration and the remaining music/PPT/game flows. No remaining scope is removed.

**Retained file output — 0.26.0 development/core tests (R07):** isolated packages publish complete
binary content into the Host Library through permission-checked, bounded transfer handles. The SDK
captures input/bytes, serializes 16 KiB chunks, supports cancellation before commit and releases the
transfer. The native owner computes the digest and atomically publishes complete metadata/content;
partial or cancelled transfers are absent from the Library. Exact-key/content retries return the same
immutable artifact reference; changed content conflicts. Native installation/restore/effect checks
apply to each operation. A reference alone grants another package no read access.

Library now has a Generated files view with title, file name, size, producer and export. The native
save dialog chooses the destination; cancellation is distinct from success. Export checks the stored
revision/digest. Outputs survive removal of their producer and join the existing user-data backup
roots; staging is excluded. Files are limited to 16 MiB, with 1,000 files / 64 MiB original content per
profile. Lossless hex storage reuses portable JSON backups and counts toward their existing 128 MB
encoded limit. Initial file types are images, audio, text/JSON, PDF and PPTX; MIME declarations are
not format/decoder certification and the Host does not execute retained content.

The independent [Sound files package](../examples/isolated-files/README.md) generates an original
one-second WAV, retains the exact save intent and directs the user to Library export. It needs no
Agent/network and does not play automatically. Contract/kit 0.24.0 include the API and example. The
exported kit at `/tmp/nooki-artifacts-kit-kq7UZH/files` checks and produces
`docs/local/isolated-files/example.isolated-files-1.0.0.capability.zip` (ignored; not installed in a
user profile).

Core evidence: one native transfer/store case covers permission/ownership denial, incomplete/aborted
writes, repeat/conflicting commit, uninstall revocation, original-byte readback and backup inclusion.
Two SDK tests cover captured metadata/bytes, bounded chunks, cancellation and no replay after a lost
commit reply. Four kit/packer cases and one browser flow pass. The browser uses synthetic IPC to
exercise the real example and Host list/export cancellation/success. The production native smoke
uploads the generated 64,044-byte WAV twice through the actual SDK, retains one output, removes its
producer and independently writes/reads back the original bytes. This native smoke uses a synthetic
export destination; actual save-dialog interaction remains in final installed acceptance. Logs:
`/tmp/nooki-artifacts-{core,sdk,kit,ui,native-smoke}.log`.

Desktop build (native release: 50.73s), required reinstall and strict deep signature verification pass.
Installed app: 0.26.0; executable SHA-256:
`ca6322ae8138ed7cff522076a6117d65316abddbc23eb1107aa435a4af8766b5`.
Build/install logs: `/tmp/nooki-artifacts-desktop-{build,install}.log`.
Dependent publication assets and selected cross-package reads remain
R08/R09; editor reopening, migration/rollback and complete music/PPT/game flows keep their scope.
Next: retain publication dependencies and make retained files available through Host selection.

**Reviewed updates and reinstalls — 0.25.0 development/core tests (R06):** the installer now records
manual local-file approval and the exact accepted ZIP digest with the native registry. A changed or
unrecorded source requires a separate replacement/retained-data decision alongside requested grants.
The UI distinguishes this manual decision from publisher authentication. Same IDs, versions, file
names or permission lists are not source proof. Exact approved bytes can be recognized on reinstall;
source records survive uninstall, while installation and grants still require confirmation.

The native review binds the file, prior approval, installation generation and restore identity. It
is checked before stopping work or importing trusted legacy code and again during activation. Source
approval and the installation pointer commit together. A changed/stale review, declined grants or
replacement, or incompatible/unknown retained schema cannot replace the old installation. Format-2
updates with the same declared data version preserve private data and enabled state, invalidate the
old generation and close that package's native runtimes. Only the main Host view can use installer
inspection/authorization/activation commands. Legacy code remains explicitly trusted-only.

Core evidence: one new native end-to-end registry/data case and six existing installer cases pass,
covering update/reinstall, rejection preserving bytes, stale approvals, changed payloads, retained
manual source records, enabled-state preservation, schema rejection and old-context revocation.
One browser flow uses the actual installer with synthetic IPC to verify separate replacement consent,
cancel, exact approval dispatch and incompatible-schema blocking. TypeScript and two exported-kit
cases pass. Logs: `/tmp/nooki-source-{core,ui,types,kit}.log`. Kit 0.23.0 targets Nooki 0.25.0; the public
package Host contract remains 0.23.0. No real user profile package was replaced for these tests.

Desktop build (native release: 47.78s), required reinstall and strict deep signature verification pass.
Installed app: 0.25.0; executable SHA-256:
`a6e79a47821baa8a8480962430d14f5bdedd2b6f02f9b7554176446789824f20`.
Build/install logs: `/tmp/nooki-source-desktop-{build,install}.log`.
R11 still owns isolated migration execution, compatible code/data
rollback pairs and recovery; these are unimplemented features, not tests relabeled as deferred.
Broader installed update/removal/reinstall and fault/platform acceptance remains in the final pass.
Next implementation follows the remaining retained-artifact, migration and full music/game flows.

**Continuing services — 0.24.0 development/core tests (R05; R12 first consumer):** a package can
request an explicitly reviewed continuing service, observe its state and stop it. A separate native
view owns its lifetime, so leaving the page or finishing the starting command does not stop playback.
The global Services control remains available across navigation. The native owner checks installation,
restore scope and `services.run`, binds receipts to the exact intent, and never automatically replays
an interrupted start. Stops close the native view; package disable/removal and Host shutdown reuse the
same cleanup path. There are at most two active services, one per entry/installation, within the existing
four-view runtime budget. Persisted receipts are observations, not restart instructions.

The independent [local music example](../examples/isolated-music/README.md) plays an original packaged
WAV with explicit Play/Stop controls and immediate commands. It is the continuing-service consumer;
user-selected local files and pause/resume remain in R12. Contract 0.23.0 and kit 0.22.0 export the service
API and music source/generator. Both music and the corrected text-collection example were scaffolded,
checked and packed using the independent kit at `/tmp/nooki-services-kit-KG9UbS`. Their ZIPs are under
`docs/local/isolated-music/` and `docs/local/isolated-text/` (ignored; not installed in a user profile).
The text example now reads each approved document using its actual document ID and grant.

Core evidence: 12 directly affected SDK/command cases and four kit/packer cases pass. One native
receipt case covers ownership, deduplication, conflicting input, interrupted restart state, stopping
and schema/size limits. A production native smoke confirms actual audio time advances, explicit Host
approval, continued playback after page closure, exact-key deduplication on reopening and view release
on Host stop. A browser flow checks approval/dismissal, native-page hiding and global stop controls
with synthetic IPC. No authenticated Agent or personal data is used. Logs:
`/tmp/nooki-services-{sdk,kit,native-core,native-smoke,ui}.log`.

Desktop build (native release: 46.89s), required reinstall and strict deep signature verification pass.
Installed app: 0.24.0; executable SHA-256:
`4070aeedacfe69bcc6dcb71a10fcb9fedaae4c0d9b9e93b98d25a1eb7dbd2f68`.
Build/install logs: `/tmp/nooki-services-desktop-{build,install}.log`.
Final installed/authenticated, lifecycle, upgrade and platform acceptance remains consolidated after
feature development. The 0.25.0 entry above supersedes this delivery's next-step note.
Remaining R02, R07–R15 and T01–T08 retain their scope.

**Commands and finite Jobs — 0.23.0 development/core tests (R04; R15 package):** chat discovers
format-2 commands from static metadata. Immediate handlers return a validated result without a Job;
long-work commands return a running task handle. The Host invocation receipt records intent before
dispatch and retains immediate results. Unknown/interrupted invocations are not automatically replayed.
The conversation card exposes results and execution navigation; execution records expose progress,
result, cancellation and checkpoint retry. Headless packages list their commands and link to chat.

Handlers run in independent native views. Immediate execution has a 30-second native deadline and a
Host stop button; timeout never converts or replays work as a Job. Jobs reuse the existing task runner,
keep their command identity across retry, and outlive page navigation. Native input/result schemas,
command effect limits, installation/restore scope and parent attempts remain authoritative. Read
commands cannot write; draft commands cannot publish shared work. Job-owned Codex starts and queued
board leases retain the parent attempt; cancellation invalidates queued effects. Failed/orphaned Job
attempts lose their runtime, while uncertain work is not restarted. Execution JSON is limited to
32 KiB per input/result/checkpoint; a Job retains at most 128 checkpoints and 512 KiB across retries.

The independent `examples/isolated-text` package and exported kit asset provide an immediate text
count and a selected-Library-note collection Job. The latter uses saved selection/preparation/publication
steps and an idempotent document key. Contract 0.22.0 and kit 0.21.0 describe both execution shapes.
The kit scaffold at `/tmp/nooki-commands-kit-0SRUPY/text` checks and produces
`docs/local/isolated-text/example.isolated-text-1.0.0.capability.zip`; this ZIP has not been installed.

Core evidence: 31 broker/receipt/runner/SDK tests, four kit/packer tests, one native execution case
and one browser flow pass. The native case covers schemas, deadlines, checkpoint sequencing and a
real board lease before/after parent cancellation. The production native smoke verifies immediate
results with no Job, denied writes from a read command, replayed Job checkpoints without repeated
side effects, and native loop termination at 30,005 ms. The browser uses synthetic IPC with the actual
execution controller/SDK/task runner and cards to verify result display, checkpoint retry, navigation
and cancellation. It is not an authenticated model or installed-chat test. Logs:
`/tmp/nooki-commands-{core,kit,native-core,native-smoke,ui}.log`.

Desktop build (native release: 45.46s), required reinstall and strict deep signature verification
pass. Installed app: 0.23.0; executable SHA-256:
`bb3c1daa2d2dcc465a4c7878caa974bbaf5467dd4ead541495b593a1d4dfcdae`.
R15's installed conversation-broker
acceptance remains in the consolidated pass; R04's implementation does not close it. The 0.24.0 entry
above supersedes this delivery's next-step note.

**Isolated notes and follow-up — 0.22.0 development/core tests (R02):** isolated pages now use
the public task-board, reviewed chat and Codex APIs through fixed native adapters. A package can
select sources, request reviewed structured notes, observe progress/questions/cancellation, retain
and publish the result, create a sourced todo, attach a delivery to a Host-selected task, explicitly
delegate independent work, and hand a retained draft to chat. Todo creation/attachment does not start
execution, and handoff does not send a message. Existing writers, receipts, review dialogs, Codex
execution ownership and retained results are reused. No generic native-command forwarding is added.

Native installation/restore bindings are checked when preparing authority and review; queued task
effects also check their captured restore scope at the writer. Knowing a run ID cannot adopt an
unused approval; resumption requires the exact approved intent lookup. Pending reviews and invocation
leases are released on page removal; native view closure is still attempted if cleanup reports an
error. Host dialogs/questions hide the native package view. SDK transfers are serialized, bounded
and deeply frozen; uncertain effects are not automatically replayed.

The independently exported [Notes and follow-up package](../examples/isolated-work/README.md)
(`assets/isolated-work`) retains exact intents/keys before effects, observes the same run after
reopening, and saves edited notes. It was scaffolded/checked/packed outside the repository. The ZIP
is retained at `docs/local/isolated-work/example.isolated-work-1.0.0.capability.zip` (ignored; no
installation into a user profile). Contract: 0.21.0; kit: 0.20.0.

Core evidence: four isolated-runtime cases pass. The new service case uses the real task command
handler behind a synthetic local socket, native selection/publication/handoff stores and retained
Agent approvals; it verifies idempotent todo creation, selected attachment, no implicit execution,
foreign/stale caller denial, unused-approval rejection and post-restore queued-write denial. It does
not start a model or task Agent. The 42 directly affected native review and 32 task-write regressions
pass; one existing fake-Codex test required a short temporary directory for macOS socket paths.
Ten distinct SDK/kit/packer cases pass, including large structured result transfer, immutable queued intent and
no automatic replay. Three browser flows pass: actual Host review dialogs, the complete reference
package (including uncertain start/reopen), and the affected Library picker. Browser IPC/Host results
are synthetic; previous native isolation and Codex-component evidence is reused. Logs:
`/tmp/nooki-isolated-work-{core,runtime,sdk,kit,packer,review-regression,board-regression,board-short-temp,ui-host,ui-example,ui-library}.log`.

R02 remains open for the remaining document/activity and Host service surfaces. Immediate commands,
Jobs, continuing services, transactional lifecycle, media/game/artifact packages and the remaining
R/T tasks keep their full scope. Installed/authenticated Codex and broad lifecycle/platform/fault
verification remain in the consolidated final pass. Desktop build (native release: 44.17s), required
reinstall and strict deep signature verification pass. Installed app: 0.22.0; executable SHA-256:
`f5cbbea3fd05901f8fc405aad71700948bd496237d60720223534fa1b74d372b`.
Build/install logs: `/tmp/nooki-isolated-work-desktop-{build,install}.log`.

**Isolated Library notes — 0.21.0 development/core tests (R02):** an independent package page can
request documents, wait for Host selection, read the approved snapshot, edit a copy, publish it to
the Library and open the retained result. The native child is hidden during Host review; the package
cannot submit an approval. The adapter reuses existing grant/publication owners and lock ordering,
checks installation/restore authority and grant revocation, and transfers up to 2 MB through bounded
chunks. Unknown publication commits are reported without automatic replay. Pending selection cannot
cross backup restoration. Own published documents and unchanged approved references can be opened;
arbitrary foreign document IDs are denied.

The [Library notes package](../examples/isolated-notes/README.md) is included in the exported kit as
`assets/isolated-notes`. It was scaffolded, checked and packed outside the repository using the
exported kit; the ZIP is retained locally at
`docs/local/isolated-notes/example.isolated-notes-1.0.0.capability.zip` (ignored; not installed into a
user profile). It makes no Agent/network calls. Unpublished edits remain page-local; explicit
publication retains the note in the Host Library. Contract: 0.20.0; kit: 0.19.0.

Core evidence: three native runtime cases pass, including the real document grant/read/publication
path, 2 MB readback, foreign caller/approval denial, revoked reads and restore invalidation. All 24
directly affected document selection/grant/publication regressions pass. Eight SDK/kit/packer cases
pass, including multibyte transfer and no replay of an uncertain publication. One browser flow checks
the actual Host picker hide/confirm/dismiss/return, canonical navigation, and the exported notes
editor's import/edit/publish/open behavior with synthetic IPC/Host. The native isolation evidence
from 0.20.0 is reused; this does not claim installed-app/authenticated or full lifecycle acceptance.
Logs: `/tmp/nooki-isolated-library-{core,regression,kit,ui}.log`.

R02 remains in progress: task/chat/Codex adapters and the remaining document/activity surfaces still
need to be connected to isolated callers. R04–R15 and T01–T08 retain their original feature scope.
Broad platform, lifecycle, fault and installed/authenticated checks remain in the consolidated pass.
Desktop build (native release: 49.62s), required reinstall and strict deep signature verification pass.
Installed app: 0.21.0; executable SHA-256:
`ff52d08874645218525d1c7cc0b2c0ca36d4132abeb425ac20bee9072ce177b8`.
Build/install logs: `/tmp/nooki-isolated-library-desktop-{build,install}.log`.

**Independent pages — 0.20.0 development/core tests (R02/R03):** format-2 installation now stores
an immutable archive/digest and static registry metadata, then mounts its page in a separate
nonpersistent WKWebView. The Host owns page selection, layout, environment updates, fault/unresponsive
state, Stop and Reopen. Page destruction and Host reload release the view without cancelling Jobs.
The native receiver binds the actual view to installation/version/generation, rejects arbitrary
application/core/plugin routes, bounds request copies/rate/concurrency, and rechecks authority at
effects. The qualified OS/WebKit/Tauri/Wry combination and pre-creation engine controls remain required;
there is no legacy fallback. Disabling/removing the installation revokes access and closes its page.

The injected isolated SDK currently exposes environment and private JSON storage, including bounded
256 KiB value transfer, private/profile quotas, synchronized replacement and backup inclusion. Restore
and old installation generations invalidate runtime access. Independent pages now form a usable
install → open → save → stop → reopen path. The exported kit includes the
[counter page](../examples/isolated-counter/README.md), built independently under the temporary
`nooki-isolated-page-kit-*` directory. Its ZIP is retained locally at
`docs/local/isolated-page/example.isolated-counter-1.0.0.capability.zip` (ignored, not installed into a
user profile). Contract: 0.19.0; kit: 0.18.0.

Core evidence: two native cases cover caller/permission/generation checks, 256 KiB readback,
peer separation, retained data after removal, backup/restore and bounded inputs. Ten archive/legacy
installer regressions and six SDK/kit/packer cases pass. Two browser flows cover Host Stop/Reopen,
bounds/environment changes and unsupported-system import behavior with synthetic IPC. A focused
native harness calls the **production runtime code** in a fresh synthetic profile: Host DOM/CSS and
WebKit storage separation, peer-private storage, reopen persistence, native-command denial and native
termination of an infinite-loop page pass (3 ms stop response; zero native escape calls). It makes no
Agent or credential calls and is not the full installed-app acceptance matrix. Logs:
`/tmp/nooki-isolated-{native-core,native,kit,ui,desktop-core}.log`.
The first sandboxed native launch could not access desktop services; the bounded test passed with
normal desktop permissions after correcting its synthetic Host page's startup timing.

R03's page path has development/core evidence. R02 remains in progress for the remaining isolated
Host adapters (selected Library/task access, chat handoff and Codex execution); they do not silently
fall back to shared-realm services. Command/Job/service execution, parameterized navigation and
transactional format-2 updates/rollback remain subsequent implementation. K4 and the complete
installed/platform/fault matrix stay in consolidated acceptance. Desktop build (native release: 52.83s),
required reinstall and strict deep signature verification pass. Installed app: 0.20.0, executable
SHA-256: `84c7b905a0e5fd8e4db66e1c421ea55847acfafd28b2c0311eced74c90fa66dd`.
Build/install logs: `/tmp/nooki-isolated-desktop-{build,install}.log`.

**Format-2 authoring and inspection — 0.19.0 development/core tests (R01):** the canonical schema,
native inspector, import dialog and independently exported packer now share separate archive, API,
package and data versions. Pages are optional; commands, Jobs and services have static descriptions.
Declared binary assets remain separate files. Import inspects metadata without evaluating package
code and displays unavailable activation until R02/R03 are connected. Both the native installer and
renderer reject attempts to use the legacy loader for format 2. Existing v1 installation is retained.

Core checks: four native format-2 cases and six existing installer cases pass. Coverage includes
headless/service manifests, preserved binary bytes, unsupported requirements, invalid schemas,
undeclared files, path/link/name collisions and expansion limits. A discovered ZIP-library behavior
collapsed exact duplicate names; raw central-directory counting now rejects those archives. Two
exported-kit cases and two format-2 packer cases pass. One browser flow verifies the actual import
dialog's static metadata and disabled activation using synthetic IPC; it is not native containment
evidence. Logs: `/tmp/nooki-format2-{native,kit,ui}.log`. Contract: 0.18.0; kit: 0.17.0.
Desktop build (native release: 41.75s), required reinstall and strict deep signature verification pass.
Installed app: 0.19.0; executable SHA-256:
`a0a7d2ad075d6207d2af8462a8cc44a5f082439a35ad70518d160e712b13d40c`.
Build/install logs: `/tmp/nooki-format2-desktop-{build,install}.log`.
R02/R03 production caller isolation and runtime activation are next; broad malformed-archive,
platform and lifecycle matrices remain in final acceptance.

**Independent Host delegation — 0.18.0 development/core tests:** `board.requestDelegation`
now connects the public SDK, Host review dialog and the existing native Codex Goal worker. A package
can propose its unstarted todo or a currently selected todo. Separate execution approval captures
reviewed source text, approved delivery IDs, provenance and a durable replay receipt in the task-board
commit. Repeated requests cannot queue a second execution. Pending original package runs are rejected;
no native run changes parent. Removing the package or original Library document leaves committed
inputs usable by the independent worker. A paused/busy board retains normal queue behavior.

Meeting notes 1.3.0 adds “Continue with Codex”: retained notes become a complete follow-up task,
the Host requests approval, and reopening/lost replies reconcile the same delegation. The public
contract is 0.17.0, exported kit 0.16.0, target app 0.18.0. The independent project and ZIP are built
outside the checkout at `/tmp/nooki-c09-delivery/meeting-notes`; mirrored source remains in
`examples/meeting-notes`. No authenticated model run or package installation is claimed.

Core checks: four native delegation tests cover review/commit, exact restart replay, denied/stale
input, current selected tasks, unresolved source runs and retained input after source/package removal;
three SDK tests and two exported-kit tests pass. Five meeting-package tests include one follow-up
execution after a lost reply. Focused Host and package browser flows cover dismissal, source preview,
confirmation/retry and reopening. These browser fixtures use synthetic responses, not native approvals.
Logs: `/tmp/nooki-delegation-{rust,sdk-kit,ui,package-ui,board}.log`.
The 33 directly affected task-board/attachment/revision regressions pass. Desktop build passes
(native release: 39.66s); the required reinstall and strict deep signature verification pass.
Installed app: 0.18.0, executable SHA-256:
`e5b81d576b8f2e5850bbb54fd0156a0520c7c0414434144ea4a097fccf48f395`.
Build/install logs: `/tmp/nooki-delegation-desktop-{build,install}.log`.
Archive: `docs/local/meeting-notes/example.meeting-notes-1.3.0.capability.zip` (local, ignored).
The headless browser and worker regression processes required their normal local process/socket
permissions; sandbox-only launch failures were rerun successfully with those permissions.

Remaining C08 acceptance: installed/authenticated independent execution and the consolidated lifecycle
race pass. C09 installed acceptance remains pending. Next development moves into isolated/versioned
package runtime, commands/services and the music/game packages (R01–R06, R10–R12, R14); the original
presentation/export, cross-package artifacts, schedules/reports and developer workflow remain in scope.

**Current code progress:** prepared Apple Silicon macOS builds now bundle the pinned Codex component
and construct the actual Agent execution owner at application startup. The preparation command checks
pinned patched sources, signs a separate binary and records its digest. Nooki embeds that identity
at build time and verifies the bundled file before use. Missing components or native file login,
unsupported providers/credential stores and mismatched identities stay unavailable; no ordinary
chat/CLI fallback is selected. The Host reads model/profile configuration, while Codex owns credential
reading and refresh. New model selection takes effect after restart; existing runs recover their
original model only when the complete approved policy digest still matches.

Startup captures existing run IDs before the new application lifetime can create work. Periodic
reconciliation never claims or submits another turn, excludes imported/replaced data, cancels orphaned
Job children and recovers retained results. Runs created after that inventory are not treated as
orphans. Claims lacking native provenance remain uncertain. The previous Job parentage, durable
cancellation, active-session maintenance and retry refusal are retained.

**Still in this delivery:** retained binary artifacts and remaining lifecycle ownership.
Validated structured results are implemented in the 0.17.0 increment below.
Host questions/public progress are implemented in the 0.16.0 increment below. The meeting package's save/reopen flow is implemented below; installed and
authenticated acceptance remains in the consolidated final pass. The initial component integration supports Codex's OpenAI provider and native file login;
other credential stores/providers still need integration and acceptance. Optimized release component
builds, source/dependency release audits, update/rollback, expanded platforms and broad fault/lifecycle
matrices remain pending. The current development component is about 695 MB; it is not an optimized
release distribution. This increment does not close C06/C07/C09 or the toolbox goal.

**Core evidence for this increment:** 18 native component/review/binding tests pass. Component tests
cover source/binary identity, profile selection and unavailable configuration without reading any
credential contents. The actual staged, signed component passes startup recovery in 21.91s: cold
recovery of an unretained completed result, interruption of a live orphaned Job child, changed current
model selection, and exclusion of later runs. Exactly two synthetic local Responses requests occur;
recovery adds none. No authenticated model calls or personal login inspection were performed.
Commands: `cargo test --offline --lib capability_agent_` and the existing ignored
`capability_agent_execution::tests::startup_recovers` with `NOOKI_CAPABILITY_NATIVE_BIN` pointing to
the staged component. Logs: `/tmp/nooki-component-{core,recovery,stage}.log`.
App advances to 0.15.0; the public API contract stays at 0.14.0 and kit advances to 0.13.1. Both kit
checks pass, including independent scaffold/typecheck/validation/ZIP packing. Desktop build (native
release: 41.49s), required reinstall and strict deep signature verification pass. The installed
component digest matches the staged/tested binary and embedded distribution identity:
`5a0d2c0d76437e2a60d39ae63b0ec0aa0c53701a69addcd4e8bf07bd4a73e741`.
Installed app: 0.15.0; signed executable SHA-256:
`f071f61dc0e478eb40d330c792f653d83696e434e5dd3e73caaecc5674fcd085`.
Bundle size: 689.25 MiB (development component, release optimization pending).
Logs: `/tmp/nooki-component-kit.log`, `/tmp/nooki-component-desktop-{build,install}.log`.
Previous lifecycle/SDK/input/policy checks are reused; the broader suites are deferred.

**Meeting package increment (0.15.1): development/core tests complete; final acceptance pending.**
The independent [meeting-notes project](../examples/meeting-notes/README.md) was scaffolded from
exported kit 0.13.2 and built outside the checkout before preserving its sources. It implements
approved Library input → reviewed Codex Job → retained draft → explicit Library save/open → todo
creation / selected-task attachment / reviewed chat draft. Page reopen observes the same run;
uncertain attachment retries reuse the exact persisted selection and idempotency key. Nothing
publishes, executes a todo, or sends a chat message automatically. Seven permissions are declared
in its manifest. The archive requires Nooki 0.15.1; the public contract remains 0.14.0.

The Host now lets a later Job attempt observe its prior claimed/terminal run after a lost response,
without reparenting it, dispatching again, or adopting another attempt's unused approval. The 16
focused review tests pass. Package typecheck, three behavior tests, archive build/validation, and
one synthetic browser flow pass (including cancellation, retained results, lost attachment reply
and reopening without another Agent request). The browser fixture is explicitly labeled synthetic;
it is not evidence of native installation, grants or authenticated model execution. Logs:
`/tmp/nooki-c09-{review,check,core,pack,ui}.log`; screenshot: `/tmp/nooki-c09-ui.png`.

Both kit checks pass. Required desktop build (native release: 37.95s), reinstall and strict deep
signature verification pass for installed Nooki 0.15.1. Installed executable SHA-256:
`723c9291c451b7b919f9a68f023a4c8bd604c2d7a9c08335abdc4c61814984a6`.
Logs: `/tmp/nooki-c09-kit.log`, `/tmp/nooki-c09-desktop-{build,install}.log`.

The local ZIP is `docs/local/meeting-notes/example.meeting-notes-1.0.0.capability.zip` (ignored build
artifact). Installing this new package and running a real model still require their applicable
user authorization. They are deferred to final assembled acceptance rather than adding another
standalone installation checkpoint now. C08 independent execution delegation is implemented in 0.18.0 below; retained binary artifacts remain implementation work.
Host questions were subsequently implemented in 0.16.0 below. This increment does not close C09.

**Host interaction increment (0.16.0): development/core tests complete; final acceptance pending.**
Codex native questions now appear in a global Host notice with the installed package name. The user
can choose an answer, enter text, postpone, or stop. Native permission/tool approvals outside the
approved profile cannot be accepted through this surface. Package APIs receive only bounded public
assistant progress and an `awaitingInput` hint; they have no answer/approval method. The meeting
package 1.1.0 displays those updates and points to the Host notice.

Answers are bound to the attached native thread/turn and opaque pending handle. The Host rechecks
installation, restore, source and parent authority before sending; stale/terminal/cancelled requests
are rejected. A send is claimed before transport and cannot automatically replay after an uncertain
reply. Disconnect/resolution invalidates transient handles; native resume supplies current pending
requests. New approvals enable native default-mode questions in their complete policy digest;
retained executions recover their original model and question policy unchanged.

Core verification: 20 focused native Agent tests and the retained-policy test pass; the actual signed
component's synthetic question → Host answer → same-run completion passes in 10.20s with exactly two
local Responses requests and no authenticated calls. It rejects foreign-window/package answers and
late answers. Seven SDK tests, two kit checks, three meeting tests, independent package check/pack,
and the Host dialog's postpone/reopen/answer UI test pass. The fixture is labeled synthetic. Logs:
`/tmp/nooki-interactions-{core,retained,native,sdk,kit,ui,package-test,package-pack}.log`.
App/contract/kit versions are 0.16.0 / 0.15.0 / 0.14.0. The independent archive is
`docs/local/meeting-notes/example.meeting-notes-1.1.0.capability.zip` (ignored build artifact).
Required desktop build (native release: 39.08s), reinstall and strict deep signature verification
pass for installed 0.16.0. Executable SHA-256:
`9c5112b216c2bb0f4d2593fa6366e16903e1bb8e1702d9bb981b317a015f955d`.
Bundle: 689.40 MiB (development native component). Logs:
`/tmp/nooki-interactions-desktop-{build,install}.log`.
The current result remains text; structured results/artifacts and independent execution handoff are
next implementation work. Real-login, installed-package, broader reconnect/fault and lifecycle
acceptance remains in the consolidated final pass; this increment does not close C06–C09.

**Structured result increment (0.17.0): development/core tests complete; final acceptance pending.**
The Host validates result schemas before review and validates the final native answer against the
immutable approved schema before retaining success. The pinned JSON Schema 2020-12 validator has
HTTP/file resolvers disabled, offline references and linear-time patterns. Invalid schema inputs
capture no sources. A completed structured run retains both final JSON text and validated `data`;
the SDK copies/freezes that value. Text-only runs and historical completed text remain readable.
Commentary is progress and is excluded from the final answer. Malformed JSON, schema mismatch and
empty/oversized output become terminal `failed` with `INVALID_RESULT`, never successful publication
or automatic execution retry.

Meeting package 1.2.0 requests summary, decisions, owners/dates and open questions, then renders the
validated data as readable notes for explicit save/open and downstream delivery. Its new drafts
freeze the structured format; pre-existing drafts retain their original text request for exact
retry identity. An invalid result never becomes publishable.

Core evidence: the schema-mismatch regression first failed against the previous behavior, then all
32 execution-journal tests and 21 focused native Agent tests passed. Eight SDK tests, two kit checks
and four independent meeting tests pass. The actual signed Codex component passes schema forwarding,
commentary separation, valid/invalid terminal results, retained readback and no-repeat start in
18.42s, with exactly two local synthetic Responses requests and no authenticated calls. Independent
package check/pack and the existing synthetic save/open/task/chat/reopen UI flow pass.
Logs: `/tmp/nooki-structured-{red,ledger,core,sdk,kit,native,package-test,package-pack,ui}.log`.
App/contract/kit versions: 0.17.0 / 0.16.0 / 0.15.0. Archive:
`docs/local/meeting-notes/example.meeting-notes-1.2.0.capability.zip` (ignored build artifact).
Required desktop build (native release: 1m 10s), reinstall and strict deep signature verification
pass for installed 0.17.0. Executable SHA-256:
`225c9c1a6bc1871bcb89914396fd02c19e92d179b495f0221b62687bc1b83173`.
Bundle size: 696.44 MiB. Logs: `/tmp/nooki-structured-desktop-{build,install}.log`.
Binary artifact retention and independent Host work delegation remain implementation work;
installed/authenticated and broad lifecycle acceptance remain in the final consolidated pass.

**Core checks:** normal result/save flow, denied authority/source access, no duplicate dispatch, and
relevant cancellation/restart state. Reuse existing input/sandbox/binding evidence. Fix concrete
active-path defects immediately. Real-model execution still requires its existing authorization.
**Status reporting:** record `development/core tests complete; final acceptance pending` where
appropriate. Mark original IDs complete only when their remaining acceptance is actually performed.

## Preparation: reproducible inputs and early feasibility

### [x] P00 — Establish baseline fixtures and an isolated desktop profile

**State:** complete on 2026-11-20; `codex/capability-platform-design`, [PR #38](https://github.com/T-X-R/nooki/pull/38), pending human merge.
Split into P00a and P00b below because isolation spans native and webview storage plus agent configuration.
Evidence: [P00 verification receipt](capability-platform-evidence/P00.md). The discovered WebKit
store-sharing defect was repaired and reverified with two fresh profiles, restart, uninstall/reinstall,
retained documents, independent counters and isolated Skill installation. Synthetic cleanup completed.

**Depends on:** None. **Size:** M.
**Deliver:** A repeatable test-profile launch procedure and a recorded baseline inventory of package,
board/Goals, agent, grant and data owners. Use synthetic data, not the user's ordinary Library.
**Acceptance:** Legacy ZIP import/restart/uninstall has a reproducible fixture; profile writes do not
reach ordinary app or agent configuration; current tests and any pre-existing failures are recorded.
**Likely files:** New profile helper under `scripts/`, `src-tauri/src/lib.rs` only if profile routing
needs support, profile-isolation test, baseline receipt, fixture manifest.
**Verification:** V-P, V-K, existing relevant V-B/V-A, V-N profile separation. Report real-agent setup
separately; never copy credentials into the fixture.

### [x] P00a — Establish an isolated desktop launch environment

**Depends on:** None. **Size:** M.
**State:** complete; automated and repaired native isolation/restart checks passed. See [P00 evidence](capability-platform-evidence/P00.md).
**Deliver:** A launcher that creates an empty profile, launches with isolated agent configuration,
and configures native data/log paths and a separate persistent webview store before startup.
**Acceptance:** Normal startup is unchanged; malformed profiles fail closed; profiles survive restart
without sharing native state or browser storage; no ordinary credentials/settings are copied.
**Likely files:** Profile launcher/test, native profile module/test, lib startup and pet webview wiring.
**Verification:** Launcher tests, native configuration tests, V-APP and V-N profile separation.

### [x] P00b — Record baseline owners and the real archive lifecycle

**Depends on:** P00a. **Size:** S.
**State:** complete; baseline inventory, fixture, lifecycle and cleanup evidence recorded in [P00](capability-platform-evidence/P00.md).
**Deliver:** Synthetic legacy archive fixture, owner inventory and reproducible desktop procedure.
**Acceptance:** Import/restart/uninstall preserves expected output inside the isolated profile;
focused baseline results and limitations are recorded; no mock is presented as native evidence.
**Likely files:** Fixture manifest/entry, baseline receipt and verification instructions.
**Verification:** V-P/V-K/V-B/V-A and V-N using the archive in two isolated desktop profiles.

### [x] P01 — Export the minimal public contract and development harness

**State:** complete on 2026-11-20; same branch and PR #38, pending human merge.
Evidence: [P01 verification receipt](capability-platform-evidence/P01.md). Kit 0.2.0 has a deterministic
storage/environment preview Host, explicit desktop-only errors and supported entrypoint types; the
exported ZIP scaffold passed independent dependency installation, tests, check/pack and browser checks.
Future board/chat/agent service definitions ship with C01–C08, not as successful stubs.

**Depends on:** P00. **Size:** M.
**Deliver:** Canonical definitions for the first workflow and a kit that exposes only implemented
operations, with a deterministic test Host. Reuse the existing generator and starter.
**Acceptance:** An outside-checkout project checks and packs with the exported kit; unsupported methods
are unavailable rather than successful stubs; simulated data/services are visibly labeled.
**Likely files:** `packages/capability-contract/src/index.ts`, `scripts/build-capability-kit.mjs`, starter
preview Host, starter check script, `tests/developer-kit.test.ts`.
**Verification:** V-K and independent scaffold/check/pack; document exact Host/API version in receipt.

### [x] P02 — Prove the runtime isolation approach before committing to transport

**State:** verified on 2026-11-20; [combined evidence, budget and support decision](capability-platform-evidence/P02.md),
[ADR 0007](adr/0007-capability-runtime-isolation-experiment.md), same branch and PR #38, pending human merge.
Scoped macOS feasibility is accepted; production integration and native requalification remain R02/R03/K4.
The [latest resumed native check](capability-platform-evidence/P02-resume.md) passes channel ownership,
both receive boundaries, removal during pressure, hidden playback/release and infinite-loop removal.
It preserves the prototype/production distinction and does not advance later gates.
The [latest continuation attempt](capability-platform-evidence/P02-attempt.md) could not acquire
native desktop control and ended at the probe watchdog. It adds no interactive pass and does not
change the earlier feasibility result.

**Depends on:** P00, P01. **Size:** M, bounded experiment.
**Deliver:** A disposable desktop probe and runtime ADR comparing viable isolation arrangements;
select a supported approach or record why none meets the design. Do not replace the loader yet.
**Acceptance:** Probe shell/DOM/storage/native-bridge access, spoofed caller, unapproved egress and
infinite-loop termination; measure asset/media/IPC constraints and initial budgets; record actual OS
coverage and remaining integration risks rather than claim production isolation.
**Likely files:** New isolated probe, hostile fixture, media fixture, probe test, runtime ADR.
**Verification:** V-N on the actual desktop engine; retain reproducible probe steps and results.

### [x] P02a — Measure separate-webview boundaries with a disposable desktop probe

**State:** verified on 2026-11-20; [native receipt](capability-platform-evidence/P02a.md).
The experiment passed execution/measurement acceptance, but the candidate failed UDP containment.
The baseline failure remains retained; subsequent repairs and final acceptance are linked from P02.
Same branch and PR #38, pending human merge.

**Depends on:** P00, P01. **Size:** M, bounded experiment.
**Deliver:** Standalone probe executable, hostile/static/media fixtures and local-only network receiver.
**Acceptance:** Real engine reports native caller binding, DOM/storage separation, denied native/egress
attempts and host/peer responsiveness while one fixture is unresponsive; failures stay visible.
**Likely files:** Native probe example and configuration, fixture HTML/script, focused probe tests.
**Verification:** Focused tests plus the real desktop probe, isolated data paths and synthetic inputs.

### [x] P02b — Decide topology and budgets from measured constraints

**State:** verified on 2026-11-20; [combined evidence, budget and support decision](capability-platform-evidence/P02.md),
[ADR 0007](adr/0007-capability-runtime-isolation-experiment.md), same branch and PR #38, pending human merge.
Scoped macOS feasibility is accepted; production integration and native requalification remain R02/R03/K4.

**Depends on:** P02a. **Size:** S.
**Deliver:** Runtime ADR comparing viable alternatives and evidence receipt with initial limits.
**Acceptance:** Identify a feasible approach or concrete unmet invariants; include media/assets/IPC,
termination and network results, tested OS scope, remaining production-integration risks and next step.
**Likely files:** Runtime ADR, P02 receipt, probe refinements only where needed to resolve findings.
**Verification:** V-N repeatable probes; K0 stays pending if any design invariant lacks a feasible path.

### [x] P02b1 — Reprobe native command denial and engine-level egress controls

**State:** verified on 2026-11-20; [native receipt](capability-platform-evidence/P02b1.md),
same branch and PR #38, pending human merge. The reproduced app-command and WebRTC routes are
closed in this probe; subsequent SPI/channel/budget work is reconciled in the final P02 receipt.

**Depends on:** P02a. **Size:** M, bounded experiment.
**Deliver:** Restrict package application commands at native dispatch and configure the engine before
package navigation; retain an unrestricted synthetic control and receiver positive controls.
**Acceptance:** Previously reachable app commands fail for package callers while allowed RPC works;
WebRTC receiver evidence shows whether the engine control closes UDP; unsupported native controls
prevent package loading. Record private-API and remaining network-coverage limitations explicitly.
**Likely files:** Native probe, probe policy/test, hostile fixture, evidence receipt and runtime ADR.
**Verification:** Focused policy tests and V-N on the actual desktop engine, preserving failed traces.

### [x] P02b2 — Resolve the remaining runtime arrangement and resource budgets

**State:** verified on 2026-11-20; [combined evidence, budget and support decision](capability-platform-evidence/P02.md),
[ADR 0007](adr/0007-capability-runtime-isolation-experiment.md), same branch and PR #38, pending human merge.
Scoped macOS feasibility is accepted; production integration and native requalification remain R02/R03/K4.

**Depends on:** P02b1. **Size:** M, split further if needed.
**Deliver:** Measured embedding/navigation, playback/cleanup, extended network probes and limits;
an evidence-backed topology decision with support/failure policy.
**Acceptance:** All P02 invariants have a feasible path, or each unresolved invariant is recorded with
the next experiment; private API availability alone is not a supported-platform guarantee.
**Likely files:** Probe fixtures/adapters, focused tests, P02 receipt and runtime ADR.
**Verification:** V-N including actual playback and forced termination; K0 remains pending on failure.

### [x] P02b2a — Measure additional browser channels and actual media lifecycle

**State:** measurements verified on 2026-11-20; [receipt and raw events](capability-platform-evidence/P02b2a.md),
same branch and PR #38, pending human merge. Preconnect escaped the settings measured here;
P02b2b1 closes that reproduced route while retaining this failed baseline. Playback/pause and
pending-channel scope have real desktop evidence.

**Depends on:** P02b1. **Size:** M, bounded experiment.
**Deliver:** Receiver-attributed frame/worker/form/navigation/preconnect probes and user-gesture
audio playback/pause/release controls; inspect framework-internal IPC scope and DNS-prefetch policy.
**Acceptance:** Distinguish positive controls, denied attempts and unavailable coverage; playback
advances and pause/release are observable; any newly discovered escape remains a failed invariant.
**Likely files:** Native probe, existing fixture HTML/script, extended fixture script and native tests.
**Verification:** V-N with synthetic local receivers and audio, plus focused probe tests; record exact
scope rather than claiming all network APIs from a small sample.

### [x] P02b2b — Select the supported arrangement and bounded operating limits

**State:** verified on 2026-11-20; [combined evidence, budget and support decision](capability-platform-evidence/P02.md),
[ADR 0007](adr/0007-capability-runtime-isolation-experiment.md), same branch and PR #38, pending human merge.
Scoped macOS feasibility is accepted; production integration and native requalification remain R02/R03/K4.

**Depends on:** P02b2a. **Size:** M, split experiments further only if necessary.
**Deliver:** Resolve remaining measured escapes, validate page integration and representative resource
limits, and update the runtime ADR with the selected topology and fail-closed compatibility policy.
**Acceptance:** A feasible path covers every P02 invariant, with measured limits for resource types,
explicit SPI/platform trade-offs and production-integration work assigned to R01–R03.
**Likely files:** Probe adapters/fixtures, limit tests, P02 receipt and runtime ADR.
**Verification:** V-N and representative boundary/failure loads; no unlimited defaults or unsupported
platform claims. P02 and K0 stay pending until their complete acceptance is evidenced.

### [x] P02b2b1 — Close preconnect before WebView creation

**State:** verified on 2026-11-20; [receipt and raw events](capability-platform-evidence/P02b2b1.md),
same branch and PR #38, pending human merge. Pre-creation controls close measured preconnect/HTTP/UDP
routes with and without CSP; local resources, playback, IPC and independent stop remain functional.
Private SPI support, integrated-page behavior and full resource budgets remain P02b2b2 work.

**Depends on:** P02b2a. **Size:** M, bounded experiment.
**Deliver:** Explicit per-view native configuration with isolated stores and checked network controls;
repeat the previously failing receiver probes and media/IPC/storage checks.
**Acceptance:** The restricted view has no observed preconnect escape with a working permissive
control; unavailable controls refuse package loading; record behavior with and without CSP separately.
**Likely files:** Probe native configuration module, probe executable/fixture, Cargo test dependencies
and lockfile. These dependencies are already transitive and stay outside the production dependency set.
**Verification:** Focused tests and V-N, preserving P02b2a's failed evidence; update the ADR without
claiming untested engine compatibility or a completed runtime decision.

### [x] P02b2b2 — Validate integration and resource bounds, then decide topology

**State:** verified on 2026-11-20; [combined evidence, budget and support decision](capability-platform-evidence/P02.md),
[ADR 0007](adr/0007-capability-runtime-isolation-experiment.md), same branch and PR #38, pending human merge.
Scoped macOS feasibility is accepted; production integration and native requalification remain R02/R03/K4.

**Depends on:** P02b2b1. **Size:** M, split further if actual footprint requires it.
**Deliver:** Integrated-page experiment, measured bounded resource policies and final P02 decision.
**Acceptance:** Host management remains usable with hostile package code; all required resource types
have bounded initial limits and error behavior; support and SPI failure policies match real evidence.
**Likely files:** Probe integration adapter, resource-limit fixture/tests, P02 receipt and runtime ADR.
**Verification:** V-N plus representative boundary loads; reconcile every P02 invariant before K0.

### [x] P02b2b2a — Verify isolated child views inside one host window

**State:** verified on 2026-11-20 after desktop-tool access recovered;
[receipt and raw events](capability-platform-evidence/P02b2b2a.md), same branch and PR #38,
pending human merge. Native view identity and view-scoped permissions hold inside one window;
network controls, hidden playback and independent child termination pass their measured cases.
The failed title-command positive control was corrected and rerun; its trace remains retained.
The later resource/support decision is recorded in the final P02 receipt.
Current-source revalidation after the user reported unlocking also passes: see the
[2026-11-20 unlocked-desktop receipt](capability-platform-evidence/P02-unlocked.md).
It repeats channel ownership, hidden playback/release, loop removal, receive limits and removal
during finite pressure; the first run's incomplete receive result is retained, and a separate run
provides both complete package results. Production integration remains pending.
The [subsequent same-window recheck](capability-platform-evidence/P02-recheck.md) retains two more
native runs: 124/124 peer calls around pressure removal, zero reserved receive resources afterward,
and separate uncapped evidence for hidden playback, both media releases and infinite-loop removal.
The pressure trace reaches its 256-event cap; conclusions are restricted to retained samples.
The [resumed verification](capability-platform-evidence/P02-resume.md) adds fresh 256/45-event runs:
removal 21,232 ms into pressure, 112/112 retained peer successes, zero post-removal reservations,
and uncapped hidden-media/release/loop-removal evidence. Eleven probe tests and the committed-source
desktop rebuild/reinstall pass. Unfinished C02b changes are excluded; later gates remain pending.
The [continued native acceptance](capability-platform-evidence/P02-continued.md) adds two fresh
256/45-event runs on the unchanged probe: removal 9,140 ms into pressure, 132/132 retained peer
successes, zero post-removal reservations, hidden playback/release and independent loop removal.
Eleven probe tests and the `ca1a57e` desktop rebuild/reinstall pass; unfinished C03a changes are
preserved and excluded from that build. The collector cap and production acceptance limits remain.

**Depends on:** P02b2b1. **Size:** M, bounded experiment.
**Deliver:** Opt-in embedded probe using native Webview caller identity, view-scoped core permissions,
host-controlled page switching and independent child removal. Preserve the separate-window control.
**Acceptance:** A/B share the host window but cannot use its command grants or storage; network
controls and pending-channel ownership still hold; hidden-page playback and hostile-child termination
leave host management and the other page usable. Record actual API/platform limitations.
**Likely files:** Probe executable, fixture HTML/script, probe configuration/policy, opt-in Cargo feature.
**Verification:** Focused policy tests, both probe builds, V-N including a positive shell permission
control, page switching, playback, network receiver controls and child process exit.

### [x] P02b2b2b — Measure resource bounds and record the supported topology

**State:** verified on 2026-11-20; [combined evidence, budget and support decision](capability-platform-evidence/P02.md),
[ADR 0007](adr/0007-capability-runtime-isolation-experiment.md), same branch and PR #38, pending human merge.
Scoped macOS feasibility is accepted; production integration and native requalification remain R02/R03/K4.

**Depends on:** P02b2b2a. **Size:** M; split only if the actual scope requires it.
**Deliver:** Representative boundary-load fixtures, initial limits for required resource classes,
and a supported-engine/failure policy with explicit production integration work.
**Acceptance:** Reconcile all P02 invariants with evidence; do not equate message size with memory
containment or a successful private selector with broad engine support. No unlimited defaults.
**Likely files:** Probe budget fixture/tests, P02 receipt, runtime ADR and compatibility decisions.
**Verification:** Boundary/failure loads and desktop responsiveness; complete P02/K0 only if every
parent acceptance item has a feasible and documented path.

### [x] P02c — Measure bounded IPC admission under concurrent load

**State:** verified on 2026-11-20; [receipt and raw events](capability-platform-evidence/P02c.md),
same branch and PR #38, pending human merge. Two same-window callers reach six operations and
256 KiB admitted payloads; excess work is refused, checksums and post-failure recovery pass,
and final capacity is zero. Explicit future-abort release is unit-tested, not inferred from view
closure. This admission slice alone does not bound pre-dispatch allocation or prove fairness;
P02e2/P02e3 and the final P02 receipt record the receive boundary and decision.

**Depends on:** P02b2b2a. **Size:** M, bounded experiment.
**Deliver:** Native caller-scoped admission with per-request, per-caller and aggregate in-flight
limits, immediate overload rejection, and a synthetic concurrent desktop fixture.
**Acceptance:** Boundary-sized work succeeds; oversized/over-capacity work fails without entering
the measured operation; permits release on success/error/cancellation; peers and host management
stay responsive during load. Record transport allocation limits separately from admitted work.
**Likely files:** Probe admission module/tests, native load command, load fixture, probe controls.
**Verification:** Deterministic saturation/release tests and V-N with two callers and real IPC.

### [x] P02d — Measure retained-resource budgets with representative fixtures

**State:** verified on 2026-11-20 through P02d1 and P02d2; [combined budget table and evidence](capability-platform-evidence/P02d2.md).
The scoped native experiments cover archive/byte storage, shared disk reservations, queued/delivered
events and live task/service ownership. Production adapters and durable recovery remain assigned to
their owners. The final P02 receipt reconciles transport allocation and scoped runtime support.

**Depends on:** P02c. **Size:** M; split only if actual scope requires it.
**Deliver:** Boundary-load evidence and proposed limits for archive expansion, private storage,
binary transfer, queued events, concurrent runs and live service handles, with explicit owning
production tasks. Use actual bounded data and ownership cleanup rather than counters alone.
**Acceptance:** Rejection preserves previous state; released/cancelled work returns capacity;
representative assets fit; every resource has a bounded policy and an implementation/verification owner.
**Likely files:** Resource-load fixture, probe resource owner/tests, budget evidence table.
**Verification:** Boundary and failure cases with measured data sizes; distinguish prototype
enforcement from services to be delivered in C01–T08.

### [x] P02d1 — Measure archive expansion and staged byte storage

**State:** verified on 2026-11-20; [receipt and measurements](capability-platform-evidence/P02d1.md),
same branch and PR #38, pending human merge. Real ZIP/file boundaries, byte readback, replacement
preservation and ordinary staging cleanup pass. This single-writer experiment does not establish
profile-wide reservations, crash recovery or production transfer semantics. P02d2 adds shared
reservations; the final P02 decision retains the production recovery/transfer obligations.

**Depends on:** P02c. **Size:** M.
**Deliver:** Disposable native archive reader and disk-backed private-data/transfer fixtures with
bounded entries, bytes and chunks. Record values, representative asset sizes and production owners.
**Acceptance:** Exact boundaries pass, overflow fails, failed replacement preserves old bytes,
incomplete/cancelled staging publishes nothing, and removal returns usable capacity. No whole-file
IPC or process-memory bound is inferred from a streamed file experiment.
**Verification:** Real ZIP decompression and temporary-file writes/readback, corruption/failure cases,
native tests and reproducible machine-readable measurements.

### [x] P02d2 — Measure retained execution and event ownership

**State:** verified on 2026-11-20; [receipt and raw measurements](capability-platform-evidence/P02d2.md),
same branch and PR #38, pending human merge. Shared file reservations, cross-thread contention,
charged delivered payloads, async stop and real native-service EOF/peer operation pass. Eight tests
pass; no production runtime/configuration change. The receipt records durability, authentication,
transport-memory and noncooperative-provider limits for P02e and implementation owners.

**Depends on:** P02d1. **Size:** M.
**Deliver:** Bounded real event payloads, concurrent task ownership and live service handles with
per-package/global accounting, stop cleanup and proposed limits assigned to production tasks.
Reconcile profile-wide retained-data/staging limits across the independent stores measured in P02d1;
a bound on one fixture store does not cap an arbitrary number of package stores.
**Acceptance:** Overload leaves existing work intact; cancellation/stop reclaims actual resources;
event delivery is bounded with explicit overflow semantics. Reconcile all P02d resource classes.
**Verification:** Native concurrent boundary/failure fixtures; actual data/handle ownership, not
successful counters alone. Repeat relevant desktop checks when changing the runtime integration.

### [x] P02e — Reconcile runtime evidence and decide supported topology

**State:** verified on 2026-11-20; [combined evidence, budget and support decision](capability-platform-evidence/P02.md),
[ADR 0007](adr/0007-capability-runtime-isolation-experiment.md), same branch and PR #38, pending human merge.
Scoped macOS feasibility is accepted; production integration and native requalification remain R02/R03/K4.

**Depends on:** P02c, P02d. **Size:** S.
**Deliver:** Final P02 receipt, supported OS/engine and fail-closed policy, updated runtime ADR,
and explicit production integration/compatibility requirements.
**Acceptance:** Every parent invariant has evidence and a feasible path; no hard memory-containment
claim from a payload check, no platform parity inferred, and no silent fallback to a weaker boundary.
**Likely files:** Runtime ADR, P02 receipt, checklist and support/budget decisions.
**Verification:** Audit P02 and K0 against all receipts; retain unresolved invariants as pending.

### [x] P02e1 — Audit transport allocation and reproduce pre-admission requests

**State:** verified on 2026-11-20; [audit and native evidence](capability-platform-evidence/P02e1.md).
Two same-window callers deliver 1 MiB to decoded application dispatch and to the resource-protocol
handler before command denial/HTTP 403. This is a reproduced receive-boundary gap, not an OOM test
or a runtime acceptance pass. Subsequent receive repairs and the final P02 decision preserve this failed baseline.

**Depends on:** P02c, P02d. **Deliver:** Pinned receive-path audit, finite native reproduction and
requirement/evidence matrix. **Acceptance:** Distinguish operation admission from prior framework
allocation; preserve the failed boundary and identify the next owning enforcement layer.
**Verification:** Native command/asset negative requests with recorded byte counts and final denial,
responsive host status, focused probe tests and exact engine scope.

### [x] P02e2 — Bound receiving paths before selecting the production transport

**State:** scoped experiment verified on 2026-11-20; [receipt and 110 native events](capability-platform-evidence/P02e2.md).
Pre-registered native handlers bound package IPC/resource copies before decode, with the native
post-message fallback removed. Both callers reject oversized requests, cancel safely and recover;
normal media and independent child removal pass. No dependency fork or method swizzling. This is
not a hard WebKit/native memory bound or a production transport approval; P02e3 and the final P02
receipt separately record the stop-under-pressure case and scoped feasibility selection.

**Depends on:** P02e1. **Size:** M; split if the chosen source-level change requires it.
**Deliver:** A disposable receive-boundary experiment covering native post-message and all exposed
custom protocols, or an alternative arrangement that closes their bypasses. Prefer the smallest
auditable integration; do not introduce runtime method swizzling or silently weaken isolation.
**Acceptance:** Size/rate/queue policy applies before Nooki-controlled unbounded copy or decoding;
include asset methods, URLs/headers, streamed bodies, malformed data and cancellation. Account
separately for WebKit/native allocations already made before callbacks. If that still violates the
host-availability invariant, retain the failure and evaluate a stronger arrangement.
**Verification:** Small valid calls/assets still work; oversized/overload routes fail at the intended
boundary on the desktop with source-backed instrumentation; native identity and independent stop
remain valid. Preserve P02e1's baseline. No hard RSS bound inferred from a length check.

### [x] P02e3 — Record the complete feasibility and support decision

**State:** verified on 2026-11-20; [combined evidence, budget and support decision](capability-platform-evidence/P02.md),
[ADR 0007](adr/0007-capability-runtime-isolation-experiment.md), same branch and PR #38, pending human merge.
Scoped macOS feasibility is accepted; production integration and native requalification remain R02/R03/K4.

**Depends on:** P02e2. **Size:** S.
**Deliver:** Final P02 receipt and runtime ADR, including encoding-aware wire/chunk budgets,
tested-engine support, unavailable-control behavior and production owners for each boundary.
**Acceptance:** Every P02 invariant has evidence and a feasible path. Keep K0 closed when the
receive-boundary or another required property is unresolved; unsupported engines fail closed for
the new runtime without making ordinary retained user data inaccessible.
**Verification:** Reconcile the complete P02 evidence matrix and current source before checking
P02e, its parents or K0. Production gates still require the actual application implementations.

### [x] P02e3a — Stop a sender during finite receive rejection pressure

**State:** verified on 2026-11-20; [native receipt and 190 events](capability-platform-evidence/P02e3a.md).
The shell removes A during rising refusals; B succeeds before/after removal; reservations return to zero.

**Depends on:** P02e2. **Size:** S.
**Deliver:** A finite bounded-concurrency sender, sampled refusal diagnostics with total counters,
and a peer doing valid operations while the shell independently removes the sender.
**Acceptance:** Refusal counts rise during the workload; shell disable works while pressure is active;
peer operations continue/recover and receive reservations return to zero. No OOM or hard RSS claim.
**Verification:** Native same-window run, explicit maximum duration/request count, normal quit,
focused probe tests and retained events. Correct P02e2's diagnostic-vector wording: record already
caps at 256 events; pressure sampling prevents low-value refusals exhausting that evidence capacity.

### [x] P02e3b — Select the scoped feasibility path and compose its limits

**State:** verified on 2026-11-20; [combined evidence, budget and support decision](capability-platform-evidence/P02.md),
[ADR 0007](adr/0007-capability-runtime-isolation-experiment.md), same branch and PR #38, pending human merge.
Scoped macOS feasibility is accepted; production integration and native requalification remain R02/R03/K4.

**Depends on:** P02e3a. **Size:** S.
**Deliver:** P02 receipt and updated ADR with one wire/chunk policy, exact tested engine support,
required controls, fail-closed activation and explicit production owners.
**Acceptance:** Every P02 condition has measured evidence or an identified production integration
obligation consistent with the design. Do not equate a feasibility choice with production isolation.
**Verification:** Reconcile P02 receipts and inspect native source assumptions; assert encoded chunk
plus bounded serialized envelope fits the receive limit; preserve historical failures and limits.

### [x] K0 — Preparation gate

**State:** verified on 2026-11-20; [requirement-by-requirement preparation audit](capability-platform-evidence/P02.md).
P00/P01/P02 evidence reconciled. C01 is now verified below; C02 is next. No production runtime or later gate is marked complete.

**Depends on:** P00, P01, P02.
**Verify:** Baseline is reproducible, the minimal external-project path works, and a feasible runtime
approach is recorded. No source/credential leakage between profiles. Unresolved feasibility failures
block production runtime promises; reconcile them before freezing transport-dependent contracts.

## Phase 1: one complete meeting workflow through public services

### [x] C01 — Bind a Host mutation to invocation identity and scoped authority

**State:** verified on 2026-11-20 through C01a–C01c; [public delivery and combined acceptance](capability-platform-evidence/C01c2.md).
Native authority/receipt tests and real exported archives cover creation/replay/conflict, denied
permission, lifecycle closure and restart. Legacy packages remain trusted-only. Same branch and
PR #38, pending human merge; C02/C03 and K1 remain pending.

**Depends on:** P01, P02. **Size:** M.
**Deliver:** The authority context and durable idempotency receipt used by the first board mutation,
including activation identity and operation/resource scope. Do not build unrelated policy engines.
**Acceptance:** A forged owner/scope fails at the authoritative operation; repeated key/payload returns
the same result while changed payload conflicts; revoked or old-generation calls cannot commit.
**Likely files:** New native capability-authority module and tests, `src/platform/capability-host.ts`,
`src/platform/capability-broker.ts`, canonical contract.
**Verification:** New authority/receipt tests plus V-P. Record that the legacy runtime remains trusted-only;
protocol-level checks here do not prove isolation from arbitrary same-realm code.

### [x] C01a — Bind native invocation handles to installation generations

**State:** verified on 2026-11-20; [native implementation and regression receipt](capability-platform-evidence/C01a.md).
Generation-bound handles and lifecycle invalidation are integrated. C01a added no package-callable
endpoint; C01b/C01c below now complete the public path. Same branch and PR #38, pending human merge.

**Depends on:** P02. **Size:** M.
**Deliver:** A bounded native authority store and installation-generation tracking, integrated with
install/update/disable/uninstall. This is host-controller infrastructure, not a new package API.
**Acceptance:** Handles bind actual native caller, package/version, generation and the first board
operation/resource scope; forged/unknown handles and stale generations fail; revocation is serialized
with the synchronous effect check. Restart never restores live invocation handles.
**Verification:** Native lifecycle, wrong-caller/scope, revoke/effect ordering and capacity tests.
No production isolated-transport claim; C01b/C01c remain required for the public mutation path.

### [x] C01b — Persist the first board effect and idempotency receipt atomically

**State:** verified on 2026-11-20 through C01b1 and C01b2;
[atomic worker transaction and failure/retry receipt](capability-platform-evidence/C01b2.md).
Real worker IPC, queued revocation, retained idempotency and filesystem failure cases pass.
Public Host delivery is verified through C01c below; the C01 parent is complete at trusted-legacy scope.

**Depends on:** C01a. **Size:** M.
**Deliver:** Worker-side create-item transaction with canonical payload hash and durable result,
including authority-generation validation coordinated with lifecycle changes across processes.
**Acceptance:** Same key/input returns one durable result; changed input conflicts; restart and
reply loss do not duplicate the effect; revoked/old-generation requests cannot commit. Creating an
item neither delegates nor starts an agent.
**Verification:** Actual board-file readback, concurrent/restart/failure/revoke tests through the
native owner; keep existing task-worker behavior intact.

### [x] C01b1 — Share the authorization fence with the native worker

**State:** verified on 2026-11-20; [cross-process fence and regression receipt](capability-platform-evidence/C01b1.md).
Native live-record/registry fencing and actual process-boundary tests pass. C01b2 below connects the
task-board transaction and C01c completes public delivery. Same branch and PR #38.

**Depends on:** C01a. **Size:** M.
**Deliver:** A private, bounded live-authorization record keyed by handle digest, a stable native
file lock, and a worker-side effect-boundary validator. Clear live records on host startup; never
restore authority from a previous process. No renderer issuance endpoint is added.
**Acceptance:** Wrong caller/scope, revoked handles and old installation generations fail at the
worker boundary; revoke and a committing effect are ordered across actual processes. Current
registry changes remain authoritative if record cleanup cannot occur; no stale cache revives grants.
**Verification:** Native process-boundary race, restart, digest/non-replay, legacy lifecycle and
failure tests; keep C01b pending until the real board effect and receipt pass C01b2.

### [x] C01b2 — Commit board creation and its replay receipt together

**State:** verified on 2026-11-20; [implementation and native evidence](capability-platform-evidence/C01b2.md),
same branch and PR #38, pending human merge. Creation is a todo-only native transaction with current
authority and retained receipts; stale legacy saves conflict. Nonempty sources await C02/C03.

**Depends on:** C01b1. **Size:** M.
**Deliver:** Native worker create-item path with a canonical payload hash and result in the same
atomic board file as the item. Deny access through the generic renderer worker-command escape path.
**Acceptance:** Same package/operation/key/input returns the original reference, changed input
conflicts, and receipt replay survives restart/reply loss/deletion without recreating an item.
A create operation only adds a todo item, with no execution authorization or agent side effect.
**Verification:** Real file contents, concurrent retries, injected pre/post-commit failure and
revoke/worker races, plus existing board regressions. Public Host/UI delivery remains C01c/C03.

### [x] C01c — Connect authorized Host mutation requests and document the contract

**State:** verified on 2026-11-20 through C01c1/C01c2; [public Host and desktop evidence](capability-platform-evidence/C01c2.md).
Controller, SDK, kit 0.3.0 and independently built archives ship together for Nooki 0.4.0.

**Depends on:** C01b. **Size:** M; split if public delivery requires it.
**Deliver:** Trusted-controller issuance, bounded Host adapter, canonical error/idempotency types,
kit/Skill updates and actual desktop verification. Package requests cannot choose owner or grants.
**Acceptance:** Native caller binding reaches the authoritative operation; forged input is refused;
public preview reports unsupported desktop operations; disabling invalidates the old caller.
**Verification:** V-P, exported-kit checks and native negative cases. C03 owns the completed public
board workflow/UI; do not mark C01 complete from C01a alone.

### [x] C01c1 — Enforce manifest policy and bind native board admission to the caller

**State:** verified on 2026-11-20; [native adapter and policy evidence](capability-platform-evidence/C01c1.md).
Real worker creation/replay/denial and complete regressions pass; desktop build/install verified.
Tauri injection was source-inspected in this slice; C01c2 below adds actual public desktop dispatch.
Same branch and PR #38, pending human merge; C01c/C01 are now verified through C01c2.

**Depends on:** C01b. **Size:** M.
**Deliver:** Native `board.create` permission checks at issuance and commit, a strict native adapter
using Tauri-injected caller identity, bounded request admission and structured errors.
**Acceptance:** Missing manifest permission cannot receive authority; request fields cannot choose
owner/caller/operation/grants; actual worker creation/replay works and foreign/revoked handles fail.
Transport uncertainty remains distinct from rejection and native details do not leak to packages.
**Verification:** Native policy/adapter/worker tests, existing regressions and desktop build/install.
This increment exposes no issuance endpoint or public Host method; desktop package acceptance stays C01c2.

### [x] C01c2 — Deliver the controller, public Host and exported development kit

**State:** verified on 2026-11-20; [receipt](capability-platform-evidence/C01c2.md) and
[native synthetic state/archive hashes](capability-platform-evidence/C01c2-desktop-state.json).
Real UI import/consent, page/job create, replay/conflict/forged input, missing permission,
disable/stale Host, re-enable and restart pass. Board output remains two todo drafts, with zero
live handles after page exit. Cleanup review findings were fixed and regression-tested.

**Depends on:** C01c1. **Size:** M; split only if the concrete integration requires it.
**Deliver:** Host-controlled grant issuance and release, public board adapter and canonical
permission/error/idempotency types, versioned SDK/kit/Skill and an independent package fixture.
**Acceptance:** Host-selected installation and permission approval govern issuance; the package
operation cannot select an owner or grant. Preview reports `UNSUPPORTED_SERVICE`. Actual desktop
creation/replay/conflict, denied permission, disable and stale caller cases pass through the archive.
Keep the legacy shared-realm trusted-only limitation explicit; R02 owns isolated caller containment.
**Verification:** V-P, exported-kit check/pack and V-N. Record native Tauri caller injection and
the public path, not just direct Rust calls, before closing C01c or C01.

### [x] C02 — Let a capability select and read authorized document snapshots

**State:** complete on 2026-11-24 through C02a/C02b; [final native acceptance](capability-platform-evidence/C02b-native-completion.md)
closes the remaining keyboard/layout checks. Public snapshot selection, permission/lifecycle refusal,
revocation, independent peer reads and retained user citations pass. Same PR #38, pending human merge.

**Depends on:** C01. **Size:** M.
**Deliver:** The document branch of the host Library picker, returning recipient-scoped snapshot grants.
**Acceptance:** Picker shows recipient/purpose; dismissal reads nothing; only chosen snapshots are
readable and revocation prevents later reads. Existing citations continue to resolve for the user.
**Likely files:** `src/platform/document-grants.ts`, `src/features/library/LibraryDialogs.tsx`,
`src-tauri/src/document_grants.rs`, contract, focused grant/picker test.
**Verification:** V-D, focused picker V-UI and V-N; exercise two package identities and denied sharing.

### [x] C02a — Fence selected snapshots and durable revocation against lifecycle and restore

**State:** verified on 2026-11-20; [receipt](capability-platform-evidence/C02a.md), same branch and
PR #38, pending human merge. Native grants bind to current installation generations; old authority
does not revive after re-enable, reinstall or data restore. User citation access is retained after
revocation. This adds no package-requested picker or public revocation endpoint.

**Depends on:** C01. **Size:** M, native authorization slice split from C02.
**Deliver:** Current-registry authorization, immutable snapshot replay, durable revocation markers,
shared data/lifecycle ordering and recovery guards that prevent reuse of removed grant identities.
**Acceptance:** Missing permission, foreign owner and stale installations fail; restart retains valid
snapshots; revoke survives restart/restore and preserves user citations; failed durability is not
acknowledged as success. Restore/capture/read cannot race across native processes, and an interrupted
restore blocks grant access until recovery. Restored snapshot IDs cannot silently acquire new content.
**Verification:** Fourteen document-grant test entries including a real child-process lock fixture,
the Library restore suite, complete native/JavaScript regression, desktop build/install/signature.
The receipt retains reproduced failures, the bounded review findings and the exact evidence limits.

### [x] C02b — Deliver the host-owned document picker and public selection workflow

**State:** complete on 2026-11-24. [C02b receipt](capability-platform-evidence/C02b.md) records independent archive
imports, selected snapshots, cross-package denial and positive control, missing-permission denial,
job selection, stale-Host cancellation, restart, revocation and retained user citations. The
[follow-up receipt](capability-platform-evidence/C02b-ui.md) adds the successful native post-revoke
peer read, browser keyboard/error/retry/layout checks and explicit native replacement/update/reinstall
regressions. The [0.6.0 native run](capability-platform-evidence/C03c.md) verifies picker Search
focus, Tab to a document and Escape dismissal, plus access-manager initial focus and Escape.
Both closing paths reported page focus rather than the opener. The
[focus follow-up](capability-platform-evidence/C02b-focus.md) reproduces and fixes loss of a keyboard
trigger across asynchronous issuance/cleanup and temporary disabling; real-component delayed-success,
dismissal and no-focus-stealing checks pass. [Final native acceptance](capability-platform-evidence/C02b-native-completion.md)
verifies keyboard restoration for both dialogs and the supported 980×680 minimum window in Chinese/light
and English/dark. Browser and native evidence remain distinct. C02b/C02 are complete.

**Depends on:** C02a. **Size:** M; split only if measured scope requires it.
**Deliver:** `library.requestSelection` document branch, typed dismissal/selected results, purpose and
recipient display, host-owned grant/revoke controls, canonical kit contract and exported fixture.
**Acceptance:** Dismissal reads nothing; approved selection returns only selected snapshots to its
intended installation. A pending picker cannot approve an updated/replaced installation or a disposed
caller. Revocation blocks later package reads while user citations still resolve. Neither requests
nor resource IDs confer whole-Library access or a package-selected recipient identity.
**Verification:** V-D, picker V-UI and actual V-N through an independently packaged capability;
exercise two identities, denied sharing, cancellation, lifecycle change while selecting, revocation
and restart. Reproduce the promised public flow before closing C02 or claiming its K1 conditions.

### [x] C03 — Create a task-board item without implicitly delegating it

**State:** complete on 2026-11-24 through C03a/C03b/C03c. Native source authority, retained user
snapshots, public kit and actual ZIP create/replay/revoke/restart acceptance pass; creation remains
todo-only. [Final public/native receipt](capability-platform-evidence/C03c.md). C02's subsequent native
focus/layout completion is reconciled in the [K1 audit](capability-platform-evidence/K1.md).
Same branch and PR #38, pending human merge.

**Depends on:** C01. **Size:** M.
**Deliver:** Public item creation over the native board owner, with stable result and provenance.
**Acceptance:** Authorized creation survives restart; duplicate requests create one item; creation
cannot self-authorize execution or mark a delivery accepted.
**Likely files:** `src-tauri/src/task_goals.rs`, native Host board adapter (new), contract,
`src/features/task-board/task-board.ts`, board API tests (new).
**Verification:** V-B plus receipt-failure/retry tests and V-N; verify current Goals behavior is preserved.

### [x] C03a — Validate selected references at native board creation

**State:** verified on 2026-11-20; [C03a evidence](capability-platform-evidence/C03a.md),
same branch and PR #38, pending human merge. Canonical selected references and live authority
are checked before the atomic native card/receipt effect; replay remains metadata-only.
Nineteen board tests, full native/JavaScript regression and desktop build/install pass.
Public sourced creation and retained delegation remain C03b/C03c; parent C03/K1 stay pending.

**Depends on:** C01, C02a. **Size:** M.
**Deliver:** Bounded typed source references; current selected-document permission, installation and
revocation checks under the worker data/authority locks; canonical snapshot references in the same
board/receipt commit. No document body or package-provided authority is persisted as a source.
**Acceptance:** Selected references succeed; forged, foreign, unselected, stale or revoked references
cannot create a card/receipt. Existing receipt replay returns the prior item without rereading sources;
new keys must pass current source authorization. Source-free behavior and no-delegation remain intact.
**Verification:** Native board/source tests, existing receipt durability and grant/lifecycle suites.

### [x] C03b — Preserve selected snapshots in user-owned task workflows

**State:** complete on 2026-11-24; [native snapshot/restore evidence](capability-platform-evidence/C03b1.md),
[citation/delegation implementation](capability-platform-evidence/C03b2.md) and
[installed-app acceptance](capability-platform-evidence/C03b2-native.md). Same branch and PR #38,
pending human merge. Public sourced creation C03c and parent C03/K1 remain open.

**Depends on:** C03a. **Size:** M.
**Deliver:** Task source representation and user citation opening; explicit user delegation captures
retained selected snapshots rather than silently reading changed current documents. Existing plain
Library references retain their current behavior. Restore validation covers the new reference shape.
**Acceptance:** Original edits, package disable/uninstall and grant revocation do not change an
already-created user's task citation. New package reads remain denied. Delegation is still explicit;
retries/resume keep their captured input. Malformed references fail without selecting a different input.
**Verification:** Task/Goals/source snapshot tests and focused task-reference UI verification.

### [x] C03b1 — Preserve selected inputs in native task snapshots and restore

**State:** verified on 2026-11-20; [C03b1 evidence](capability-platform-evidence/C03b1.md),
same branch and PR #38, pending human merge. Selected task inputs retain original grant bodies
after edit/delete/revoke/uninstall; changed identities and malformed restore data fail closed.
Two review findings were reproduced and fixed; the second bounded review found no further issues.
Full regression and desktop build/install pass. C03b2/C03c and parent C03/K1 remain pending.

**Depends on:** C03a. **Size:** M.
**Deliver:** Native task-source validation and capture for selected grants alongside plain Library
references; Goals add/prepare/brief paths retain the selected body, and restore rejects malformed
source references. The user-owned citation path remains independent of package read authority.
**Acceptance:** Editing/deleting the original, revoking the grant or uninstalling its package does
not substitute current content for an existing selection. Retry preserves captured inputs; changing
the selected reference with the same document ID conflicts. Missing/malformed snapshots fail closed.
**Verification:** Native Goals/board, source snapshot and backup/restore tests, full regression.

### [x] C03b2 — Connect user citation opening and explicit renderer delegation

**State:** complete on 2026-11-24; [implementation/regression](capability-platform-evidence/C03b2.md)
and [native acceptance](capability-platform-evidence/C03b2-native.md). Actual citation opening,
explicit delegation, missing-source failure, Tab/Enter, current-document contrast, restart and
withdrawal pass. Native state confirms retained original content and no agent run/thread.
Desktop build/install/signature checks pass. C03c, parent C03 and K1 remain unchecked.

**Depends on:** C03b1. **Size:** M.
**Deliver:** Typed selected references on task cards, retained-citation opening, and native capture
of full task sources when the user explicitly delegates an existing todo. Keep plain references
and conversation snapshot consumers compatible; capture alone must not authorize execution.
**Acceptance:** A real task citation opens the originally selected text after edit/revoke; explicit
delegation supplies that text rather than a fresh ID-only read. Capture errors leave the todo idle.
**Verification:** Focused adapter/store tests, task-reference UI and native citation/delegation checks.

### [x] C03c — Deliver sourced creation through the public Host and exported kit

**State:** complete on 2026-11-24; [receipt](capability-platform-evidence/C03c.md) and
[retained synthetic state](capability-platform-evidence/C03c-native-state.json). Platform/contract
0.6.0 and kit 0.5.0 expose selected sources through the existing native owner. Two independently
built ZIPs pass selection/create/replay, cross-package denial, revocation, restart and retained
task citations. Native state contains one idle todo and one receipt, with no execution authorization.
Full regression and desktop build/install/signature verification pass. C03 is complete; the K1 audit
also records the subsequent completion of C02 native acceptance.

**Depends on:** C03a, C03b. **Size:** M.
**Deliver:** Public adapter, versioned contract/kit documentation and an independent package fixture
that selects a document then creates a todo with its reference and a stable idempotency key.
**Acceptance:** Actual ZIP selection/create/replay/restart works; revoked/foreign new sources fail;
user citation survives revocation; no agent starts and no delivery is accepted by creation.
**Verification:** Host/kit tests, real archive V-N, V-B/V-D regressions and desktop build/install.
C03's child checks are complete and included in the K1 audit below.

### [x] K1 — Selected inputs and durable board creation

**State:** complete on 2026-11-24; [requirement-to-evidence audit](capability-platform-evidence/K1.md).
C01/C02/C03, outside-checkout kit archives, actual Host grant/replay refusal cases, regression and
installed-app checks pass. Trusted-only limitation and later production containment gates remain.
C04 follows this gate; its current slice status is recorded below. Same PR #38 remains open for human merge.

**Depends on:** C01, C02, C03.
**Verify:** Grant and idempotency failure cases pass through the real Host; current ZIP, document and
board regressions pass. The outside-checkout fixture uses the updated kit without private imports.

### [x] C04 — Select an existing task and attach a delivery with a scoped grant

**State:** complete on 2026-11-26 through C04a–C04c. Public task selection, scoped attachment and
retained viewing pass independent ZIP/native acceptance, including foreign/revoked authority,
user edits, exact replay, source deletion and package removal/restart. See [C04c3 evidence](capability-platform-evidence/C04c3.md).
Task status and execution authority remain unchanged. Next: C05.

**Depends on:** C02, C03. **Size:** M.
**Deliver:** Host-owned task picker and delivery attachment to an existing item.
**Acceptance:** User sees the requested operation; attachment checks item grant and expected revision;
denial/conflict preserves the item and the grant cannot accept, delegate or mutate other items.
**Likely files:** Task selection component (new), native Host board adapter, contract,
`src/features/task-board/TaskReferences.tsx`, focused selection/attachment tests.
**Verification:** V-B, focused V-UI and V-N including another user's edit between selection and write.

### [x] C04a — Make task revisions native-owned across every board writer

**State:** complete on 2026-11-24; [C04a evidence](capability-platform-evidence/C04a.md). Native-owned
versions, migration, restore, replay and all writer paths pass 210 native top-level tests plus one
nested child, 180 JavaScript tests and an isolated installed-0.7.0 worker run. Two existing native
live-agent tests remain ignored. Platform/contract 0.7.0 and kit 0.6.0 are aligned; strict desktop
signature verification passes. Next: C04b.

**Depends on:** C03. **Size:** M.
**Deliver:** One persisted board revision sequence; changed/new cards receive a new revision while
unchanged cards keep theirs. Central native persistence covers legacy UI, Goals and capability writes;
old boards migrate without changing content. Incoming renderer revision fields are not authority.
**Acceptance:** User edits and native state transitions change the affected revision; unrelated-card
edits do not. Delete/recreate never reuses an old revision, including across restart. Failed writes
do not consume committed state. Existing create receipts retain their original result on replay.
**Verification:** Native legacy/Goals/create/restart/failure and backup-validation tests, full regression,
matching contract/kit documentation and desktop build/install. Parent C04 stays pending.

### [x] C04b — Authorize and atomically attach deliveries to selected tasks

**State:** complete on 2026-11-26 via C04b1 and C04b2. Native grants, exact revision checks,
retained text and atomic attachment/replay receipts pass native and installed-worker acceptance.
The public controller, picker, kit and user-visible delivery remain C04c.

**Depends on:** C04a, C02. **Size:** M.
**Deliver:** Host-owned task selection sessions and operation-scoped grants, plus a native attachment
transaction with expected-revision checks and durable idempotency receipts. Bind current installation,
task identity and the requested attachment operation; retain delivery data as user-owned content.
**Acceptance:** Missing/foreign/stale/revoked authority or user edits reject new effects unchanged;
exact committed retries return their recorded result without duplicating delivery. Grants cannot
accept, delegate or edit other tasks. Existing agent deliveries are preserved.
**Verification:** Native transaction, lifecycle, stale-selection and reply-loss/restart tests.

#### [x] C04b1 — Persist installation-bound task selections

**State:** complete on 2026-11-24; [C04b1 evidence](capability-platform-evidence/C04b1.md). Eleven focused
authorization tests, 221 native top-level tests plus one nested child and 180 JavaScript tests pass;
two existing live-agent tests remain ignored. Rebuilt/reinstalled 0.7.0 passes strict signing and an
installed-worker ledger smoke. No public task-picker/attachment interface is exported. Next: C04b2.

Host-owned pending selection, explicit attach-only approval, durable grant/revocation, exact displayed
task revisions, bounded retained metadata and a restore epoch outside backups. Reuse the task-data and
authority fences; legacy board saves must preserve native grant records. Native permission is internal
until the public controller and kit arrive in C04c. Verify dismissal, stale approval, lifecycle,
restart, failed commits and restore/recovery; no task attachment API is claimed by this slice.

#### [x] C04b2 — Commit attachments and replay receipts together

**State:** complete on 2026-11-26; [C04b2 evidence](capability-platform-evidence/C04b2.md). Sixteen
focused native tests, 237 native top-level tests plus one nested child and 180 JavaScript tests pass;
two existing live-agent tests remain ignored. Installed 0.7.0 workers pass concurrent/lost-reply/restart,
queued-revocation and cross-process publication/edit/delete checks. Desktop build/install and strict
signature verification pass. Source snapshots, revisions and receipts commit together; no public API
is exported yet. Next: C04c; parent C04 remains open.

Consume the approved grant under the same task-data/authority fence as revision checking and the
delivery/receipt commit. Preserve native Agent deliveries and task status, retain authorized document
content for the user, and bound new records. Verify foreign/revoked/stale requests, original-result
replay, lost replies, failed writes and removal/restore behavior before closing C04b.

### [x] C04c — Ship the public task picker and independent attachment flow

**State:** complete on 2026-11-26 on the existing branch and PR #38. All three children pass;
[C04c3 evidence](capability-platform-evidence/C04c3.md) separates installed acceptance from simulated
component checks and records the real WKWebView Escape fix. PR #38 remains open for human review.

**Depends on:** C04b. **Size:** M.
**Deliver:** Host picker, public typed requestSelection/attachDelivery, canonical kit/Skill and
independent ZIP fixture, with user-visible delivery references on existing tasks.
**Acceptance:** Real ZIP selection/attachment/dismissal/retry/restart, concurrent-user-edit refusal,
keyboard/layout and retained delivery after removal pass. No execution or acceptance is inferred.
**Verification:** V-B/V-K, focused V-UI/V-N, desktop build/install; close C04 only after all child checks.

#### [x] C04c1 — Expose task selection and user access management

**State:** complete on 2026-11-26. [C04c1 evidence](capability-platform-evidence/C04c1.md) records
the implementation checks; [C04c3](capability-platform-evidence/C04c3.md) closes keyboard/focus/layout,
frozen retry, loading/error and access-state acceptance. Native search-field Escape was fixed and
verified in the rebuilt/reinstalled app.

Public typed `board.requestSelection`, host-owned picker and task-board access manager using the
C04b1 native controller. Bind the installed identity, requested attach-only operation and displayed
revisions; dismissal grants nothing and disposal rejects late results. Preserve frozen confirmation
across uncertain retries and show stale/revoked/inactive status. Include native command bindings,
permission/version gating, contract/kit/Skill updates and focused keyboard/layout verification.
Attachment effects were internal in this slice; C04c2 exports them and C04c3 verifies the complete flow.

#### [x] C04c2 — Connect attachment submission and retained delivery viewing

**State:** complete on 2026-11-26. [C04c2 evidence](capability-platform-evidence/C04c2.md) records
the implementation checks; [C04c3](capability-platform-evidence/C04c3.md) verifies public attachment,
refusal/replay, retained viewing after source deletion and package removal/restart. Platform/contract
0.9.0 and kit 0.8.0 are aligned; 197 JavaScript tests pass after the Escape fix.

Public typed `board.attachDelivery` calls the C04b2 transaction with lifetime cleanup and a bounded
frozen request. Display retained text/references on the selected task independently of its original
source or producing package, preserving Agent delivery and task status. Verify error/replay/refresh,
removed-source viewing and keyboard access; update the exported kit and Skill.

#### [x] C04c3 — Verify independent archives and the installed complete flow

**State:** complete on 2026-11-26; [C04c3 evidence](capability-platform-evidence/C04c3.md).
Reader/peer 1.0.0 independently pass exported-kit check/pack and actual ZIP installation with five
user-approved permissions. Native attachment/refusal/revoke/edit/replay/restart and retained viewing
pass. Keyboard/layout and component edge-state checks pass. Final state: two todo cards, one delivery
each, two attachment receipts, no installed packages and no queued execution. Desktop build/install
and strict signing pass; C04c and C04 are closed. Next: C05.

Build reader/peer ZIP fixtures outside the checkout with the exported kit. Verify actual installation,
selection, dismissal, attachment, replay/conflict, user-edit refusal, revoke, restart and retained
delivery after package removal. Record native state plus keyboard/focus/layout evidence separately
from simulated preview checks. Close C04c and C04 only after all child acceptance passes.

### [x] C05 — Hand selected context to a native conversation draft

**State:** complete on 2026-11-27 on the existing branch and PR #38. Native offers/receipts,
public review and composer adoption, and independent installed acceptance are complete.
[Final installed evidence](capability-platform-evidence/C05c-catalog.md). Opening an offer preserves
unsent text and does not start an Agent turn.

**Depends on:** C02. **Size:** M.
**Deliver:** Idempotent handoff returning a conversation/draft receipt with authorized input references.
**Acceptance:** Opening a draft sends no turn; existing unsent user text is not overwritten; target
and source scope cannot be chosen by an ungranted ID or replayed into another conversation.
**Likely files:** `src/features/conversation/conversation-client.ts`, conversation handoff module (new),
`src-tauri/src/conversation_host.rs`, contract, handoff tests.
**Verification:** V-A, focused V-UI and V-N; cover dismissal and repeated handoff.

#### [x] C05a — Retain approved handoff drafts and replay receipts atomically

**State:** complete on 2026-11-26; [C05a evidence](capability-platform-evidence/C05a.md). Eleven
native storage tests and full regression (249 top-level native tests plus one nested child, two
existing live-agent tests ignored; 197 JavaScript tests) pass. Desktop build/install and strict
signature verification pass. This internal store exports no capability/Tauri handoff endpoint;
public authority, navigation and installed archive acceptance remain C05b/C05c.

**Depends on:** C02. **Size:** S.
**Deliver:** An internal native store for user-owned offered drafts, exact request/target binding,
retained selected text and durable receipts. Include bounds, restart and backup/restore validation.
Keep ordinary composer drafts and Agent session owners untouched. No public capability method or
Tauri command is exported by this storage slice; its caller must supply host-approved scope.
**Acceptance:** Repeated exact input returns one draft; changed text, source or target conflicts.
Failed writes do not commit partial drafts; retained data survives source/package removal and restore.
The store cannot send turns or overwrite existing composer contents.
**Verification:** Focused native persistence/failure/replay/backup tests and V-APP. Authority and
interactive acceptance remain C05b/C05c and cannot be inferred from this storage test.

#### [x] C05b — Authorize handoff and open it safely in native chat

**State:** complete on 2026-11-26; native authority and public UI slices are verified.
See [public handoff evidence](capability-platform-evidence/C05b2b-ui.md). The package proposes content; the host
chooses the target during approval. No general conversation grant/listing API is introduced.

**Depends on:** C05a. **Size:** M; split further before implementation if needed.
**Deliver:** Host-owned review/target selection, installation and selected-source checks, lifecycle
fencing and public typed handoff with canonical kit/Skill updates. Keep offered drafts separate from
unsent composer text; only explicit user action adopts/sends a draft. Reuse existing conversation
navigation and Agent adapters; do not create a second message history or execution system.
**Acceptance:** Dismissal produces no draft. Unapproved/foreign target or source, stale installation,
revocation and changed replay target fail without effect. Unknown commit retries preserve exact
approved input. Existing unsent text is preserved, including navigation and delayed completion.
**Verification:** V-A/V-K, focused native authority/restore tests, component checks and V-APP.

##### [x] C05b1 — Bind native handoff approval to content, target and installation

**State:** complete on 2026-11-26; [C05b1 evidence](capability-platform-evidence/C05b1.md). Ten
controller tests, full regression (259 top-level native tests plus one nested child; 197 JavaScript
tests), independent exported-kit check/pack and desktop build/install pass. Platform/contract 0.10.0,
kit 0.9.0. Correlation identity is checked before receipt lookup. Real conversation-target validation,
Tauri/public method and UI remain C05b2; no handoff is exposed prematurely. The evidence records an
existing Vite development-dependency audit advisory separately from functional verification.

**Depends on:** C05a. **Size:** M.
**Deliver:** Bounded native proposal sessions, host-only approval/cancellation, frozen target retries,
current-installation/source checks, restore invalidation and original receipt replay. Declare the
handoff permission consistently; no public handoff method or UI is claimed in this increment.
**Acceptance:** Foreign caller/source, missing permission, changed approval, stale installation or
restore cannot create a draft. Exact committed requests survive restart without recapturing sources;
changing input or target conflicts. Approval commits no turn or ordinary composer edit.
**Verification:** Native controller/permission/replay/lifecycle tests, full affected regression,
contract/kit checks and V-APP. Real target discovery and interactive approval remain C05b2/C05c.

##### [x] C05b2 — Expose reviewed handoff and preserve native composer work

**State:** complete; native bindings and public UI integration below pass their gates. Ordinary
conversation targets are distinct from task execution threads; target checks must use the current
conversation owner rather than trusting a renderer-supplied conversation ID.

**Depends on:** C05b1. **Size:** M; split further if required before implementation.
**Deliver:** Public typed handoff, native command bindings and target discovery over the current
conversation owner; review dialog and safe navigation to a retained offer. Keep unsent user text
separate, requiring explicit adoption/send. Align canonical contract, preview, kit and Skill.
**Acceptance:** Native target validation precedes commit; unavailable targets fail visibly. Dismissal,
unknown-outcome retries, disposal and disabled openers preserve exact input and user drafts. No turn
is sent by handoff. Verify focus, keyboard, loading/error and language/theme/layout behavior.
**Verification:** V-A/V-K, native command checks, component UI checks and V-APP; C05c closes installed
independent archive acceptance.

###### [x] C05b2a — Connect native review to actual conversation targets

**Depends on:** C05b1. **Size:** S.
**State:** complete as the native integration slice. Nine adapter tests and one binding-error test
pass; full native regression passes 269 top-level tests plus one nested child, with two existing
live-agent tests ignored. All 197 JavaScript tests, desktop build/install and signature verification
pass. See [C05b2a evidence](capability-platform-evidence/C05b2a.md). Public SDK/UI and installed
handoff acceptance remain C05b2b/C05c.
**Deliver:** Host-only Tauri bindings, metadata-only target pages from the existing conversation owner,
current target validation and retained-draft reads for the Host UI. Freeze approval before asynchronous
target discovery and recheck installation/restore/disposal before the effect.
**Acceptance:** New drafts need no Agent connection. Existing targets must be current ordinary Nooki
conversations; missing/archived/task-owned targets fail. Foreign callers and dismissed/stale reviews
cannot inspect targets or commit. Exact replay returns its existing receipt without a target lookup.
**Verification:** Native adapter/binding tests with actual local conversation catalog and deterministic
Codex protocol fixtures, full affected regression and V-APP. No public SDK/UI acceptance is inferred.

###### [x] C05b2b — Integrate public handoff, review UI and retained draft navigation

**State:** complete on 2026-11-26; both retained inputs and public review/adoption are delivered.
Platform/contract 0.11.0 and kit 0.10.0; [UI evidence](capability-platform-evidence/C05b2b-ui.md).
**Depends on:** C05b2a. **Size:** M.
**Deliver:** Public typed handoff, immutable request/lifetime controller, Host review dialog and safe
chat offer navigation/adoption over existing composer ownership. Manual send must use the retained
source snapshots, not re-read current Library IDs. Update canonical kit/Skill/preview.
**Acceptance:** User-selected targets/sources match the receipt; cancellation/retry/disposal preserves
intent; existing unsent text remains intact and opening sends no turn. Retained drafts remain usable
without the producing package. Verify real-component keyboard/focus/error/layout behavior.
**Verification:** V-A/V-K, component UI and V-APP; C05c still owns installed archive acceptance.

1. [x] **Retained send inputs:** materialize the offered source text through the existing native
   snapshot owner and use it in explicit conversation sends. Preserve provenance, additional user
   attachments, earlier working-copy edits and retry snapshots. Verify original deletion/producer
   removal, backup/restore, conflicting inputs, foreign callers and native working-copy preparation.
   This internal path does not expose a successful public handoff before the review/adoption UI exists.
   Six native and four JavaScript additions pass; full regression passes 275 top-level native tests
   plus one nested child (two existing live-agent tests ignored) and 201 JavaScript tests. Desktop
   build/install and signature verification pass. [Evidence](capability-platform-evidence/C05b2b-sources.md)
   records working-copy preservation, snapshot reuse and the isolated process-launch fixture fix.
2. [x] **Public review and adoption:** connect the typed package client, Host approval dialog and
   retained-offer navigation to the composer without replacing unsent user work. Update kit/preview/
   Skill and verify real components. Full regression passes 275 top-level native tests plus one nested
   child (two live-agent tests ignored) and 208 JavaScript tests. Real-component handoff and existing
   reconnect checks, independent kit check/pack, desktop build/install and strict signing pass.
   [Evidence](capability-platform-evidence/C05b2b-ui.md) distinguishes component fixtures from the
   remaining C05c installed acceptance and records unrelated regression findings.

#### [x] C05c — Verify independent handoff archives and installed behavior

**State:** complete on 2026-11-27. Independent Reader/Peer 1.0.0 ZIPs built from exported kit
0.10.0 passed check/pack and the owner authorized both concrete archives/four permissions.
[Initial installed evidence](capability-platform-evidence/C05c.md) covers new-chat adoption,
unsent-text preservation, replay/conflicts, source refusal/revocation, independent authorization,
restart and Reader removal with retained original text. [Final installed follow-up](capability-platform-evidence/C05c-catalog.md)
covers ordinary-chat adoption, task-owned exclusion, disappearance after selection, loading and
localized layout. A 0.12.1 UI fix now guides definitive permission refusals to fresh review instead
of an unchanged retry. Actual WKWebView confirmation/cancellation, 208 JavaScript tests, the full
handoff component suite, build/install and strict signing pass. Final native state has five
approved drafts/five receipts, unchanged original sources and zero Agent turns. Reader remains
removed and Peer installed. C05 closes; real Agent execution is still outside this acceptance.

**Depends on:** C05b. **Size:** S.
**Deliver:** Independent reader/peer ZIP acceptance using synthetic data and the exported kit.
**Acceptance:** Actual install, review/dismissal, fresh/existing conversation targets, repeated handoff,
source/target refusal, preservation of unsent text, restart and package removal pass. Opening a draft
starts no Agent turn. Check keyboard/focus/error/layout separately from simulated authority.
**Verification:** V-N/V-UI plus final native state; close C05 only after all child acceptance passes.

### [x] C06 — Expose one observable agent-run path

**Final acceptance:** passed on the qualified matrix; see the [consolidated receipt](capability-platform-final-acceptance.md#requirement-to-evidence-reconciliation) for installed flows, native/core evidence and limitations.

**State:** in progress as the integrated meeting-notes development above. C01/C02 are complete, so this work may
proceed independently of C05, whose installed acceptance is now complete. C06 remains a required
K2 gate. The public API is not exposed until native effect policy, durable identity and Host interaction
handling are verified together.

**Depends on:** C01, C02. **Size:** M.
**Deliver:** Start/get/subscribe/cancel semantics for one supported existing agent adapter, using host
approval/question surfaces and durable run identity. No new model client or credential store.
**Acceptance:** Inputs and permitted effects are bounded; missing agent or rejected approval starts
no work; reconnect observes the same run and preserves structured result/artifact references.
**Likely files:** Native agent-run adapter (new), `src-tauri/src/conversation_host.rs`, public agent
client (new), contract, adapter/run tests.
**Verification:** V-A and deterministic transport/approval failures; V-N with one recorded real-agent run.

#### [x] C06a — Prove the bounded Codex execution policy

**State:** complete as the version-pinned policy-feasibility slice. Official CLI 0.170.0 source audit,
actual macOS read/write/symlink/deny-glob and direct-network controls, missing-profile/unsupported-version
checks and ephemeral app-server acknowledgement pass with zero model turns. The broad native
`:minimal` defaults and metadata visibility are explicitly accounted for. See
[C06a evidence](capability-platform-evidence/C06a.md). C06b is complete; production adapter/tool policy
and public API acceptance remain C06c–C06e.

**Depends on:** C01/C02. **Size:** S.
**Deliver:** Reproducible, credential-free native policy probe using the installed Codex CLI and
synthetic files. Record the current app-server schema and its named permission-profile, structured
output and stable request-ID support. Reuse the existing adapter/transport later; do not expose the
ordinary conversation path directly or create a model client.
**Acceptance:** Approved inputs can be read; run output can be written; unrelated synthetic files,
input writes and network access are denied by the native sandbox. Rejection/missing support must
fail visibly, with no fallback to unrestricted or prompt-only enforcement. No model turn is sent.
**Verification:** Actual macOS sandbox probe with both allowed and denied controls, protocol-schema
inspection and a receipt distinguishing filesystem enforcement from future tool/approval validation.

#### [x] C06b — Persist scoped run intent and approval before dispatch

**Depends on:** C06a. **Size:** M; split if the authority and storage owners exceed a focused slice.
**Deliver:** Bounded native run records tied to current installation/restore scope, immutable
instruction/source snapshots, chosen agent/policy, idempotency key and Host approval receipt.
**Acceptance:** Foreign/revoked inputs and dismissed/stale approvals start no work; changed intent
conflicts; retries preserve run identity. Persist dispatch intent before contacting an adapter and
represent uncertain submission without blindly replaying it.
**Verification:** Native authority, atomic-write failure, concurrency, lost-reply and restore tests.

##### [x] C06b1 — Retain approved intent and claim submission once

**Deliver:** Internal bounded native ledger with immutable instructions, selected-source snapshots,
agent/policy/schema selection, installation/restore scope, approval receipt and request key. An atomic
submission claim records a stable client-message identity before any adapter call. Exact retries
read the original run; a previously claimed submission requires reconciliation, never redispatch.
**Acceptance:** Restart/reply loss, concurrent claims, failed writes, changed input, mismatched
snapshots and restore/stale scopes cannot produce a second submission. Backup preserves records
without restoring execution authority. This slice adds no package endpoint or Agent dispatch.
**Verification:** 14 focused native tests plus two child-process executions; full regression passes
289 top-level native tests plus three child executions, with two existing live-agent tests ignored.
203 platform and 5 capability tests pass. V-APP build/install and strict signature verification pass.
[Evidence and boundaries](capability-platform-evidence/C06b1.md). C06b2 is complete below; C06c is next.

##### [x] C06b2 — Bind the ledger to Host review and installation authority

**Depends on:** C06b1. **Deliver:** Native Host review/controller checks current installation,
execution permission, approved policy and selected-source grants under lifecycle fences before
approval and dispatch. Dismissed/expired/changed approvals fail closed; package fields never supply
approval or owner identity. **Verification:** Native review/permission/revocation/concurrency tests.
Public bindings and interaction UI remain C06d; actual adapter dispatch remains C06c.

The distinct `agents.run` declaration/version floor is brought forward from C06d so this controller
can require an explicit manifest grant without broadening legacy `ai.invoke`. Platform/contract
0.12.0 and kit 0.11.0 declare the permission; there is still no public `host.agents` service. Native
adapter availability and policy-digest resolution are trusted internal inputs until C06c connects
the real adapter. The current shared-realm production loader remains trusted-only pending R02/R03.

**Verified:** 12 native review tests; full regression passes 301 top-level native tests plus three
child executions (two existing live-agent tests ignored), 203 platform and 5 capability tests. An
independent exported-kit project passes type/permission-floor checks and packing with its own
dependencies. V-APP build/install and strict signature verification pass.
[Evidence and remaining integration boundaries](capability-platform-evidence/C06b2.md).

#### [x] C06c — Dispatch and reconcile through the existing Codex adapter

**Final acceptance:** passed on the qualified matrix; see the [consolidated receipt](capability-platform-final-acceptance.md#requirement-to-evidence-reconciliation) for installed flows, native/core evidence and limitations.

**Next-step decision:** [ADR 0008](adr/0008-capability-agent-adapter-selection.md).
The official 0.172.0 release reproduces the same six configuration limitations. The current
Codex-first path has no verified complete policy interface. The owner explicitly retained Codex
priority on 2026-11-26; do not switch to another adapter. Integrate the supported Codex-native path with Host review, results and the package caller; verify
its relevant boundaries on that assembled path. Production dispatch remains unavailable until then.
The owner approved the bounded Codex-native component scope on 2026-11-27:
[ADR 0009](adr/0009-codex-native-policy-extension.md#owner-decision--2026-11-27). Continue Host integration and qualify the supported fixed policy on that same delivery. Codex retains native model,
authentication and execution ownership; the ordinary CLI remains unchanged. No real-model call is
authorized by this decision. C05c's two archives/four permissions were approved independently in
the same response. Existing safety requirements remain; the 2026-11-27 owner revision combines implementation and
focused acceptance into the usable workflow rather than adding standalone qualification gates.
The [materialization review and disposable experiment](capability-platform-evidence/C06c-native-prototype.md)
identify builder-callback bypasses, later plugin MCP registration and non-strict startup recovery.
The official CLI reproduced the missing refusal on both thread creation and direct session refresh.
The 2026-11-27 follow-up compiled the temporary guard and an unmodified control under matched build
conditions. The control reproduced MCP startup; the guard passed clean/disabled positive controls,
configured-MCP startup refusal, direct session-refresh refusal and strict bootstrap denial.
This qualifies only that configured-MCP path, not the complete native policy or model dispatch.
Plugin MCP, Skills/hooks, managed/cloud refresh, resume, credentials and policy mutation remain open;
no C06c acceptance item is closed by this experiment.
The [local-model fixture](capability-platform-evidence/C06c-model-fixture.md) completes ADR 0009's
disposable configured-MCP feasibility checkpoint: matched controls show clean native turn completion,
refusal before a disallowed run's MCP/model dispatch, and successful recovery. Only synthetic local
responses were used. The complete policy qualification and Host adapter integration remain open.
The [native hooks checkpoint](capability-platform-evidence/C06c-hooks.md) reproduces an additional
gap in both matched binaries: a trusted `SessionStart` hook executes after a thread re-enables
hooks, or replaces the whole `features` table while omitting hooks, despite bootstrap disable.
Explicit per-thread disable works, but is not an immutable native policy. Four runs completed 20
synthetic local turns with trust/enable/disable controls; hooks confinement remains unqualified.
The subsequent [fixed native refusal experiment](capability-platform-evidence/C06c-hooks-guard.md)
passes five hook/notify request refusals, two strict-startup refusals, configured-MCP regression and
three normal/recovery turns. Native trust preparation and the prior MCP-only failure control confirm
the synthetic commands are executable. A committed qualification patch preserves the source delta;
no modified runtime is installed. Complete native-policy qualification and Host binding remain open.
The [startup-policy follow-up](capability-platform-evidence/C06c-startup-policy.md) passes 15 strict/
non-strict and synthetic managed-requirements controls, plus the existing eight-turn local fixture
regression. Typed refusals prevent MCP/notify recovery into defaults; repair retains the native
managed-policy snapshot and refuses malformed managed requirements. Ordinary user-config repair
remains available. Real MDM/cloud behavior and complete native policy are not certified.
The [persisted-resume and plugin checkpoint](capability-platform-evidence/C06c-resume-plugin.md)
verifies native process-restart recovery on the same rollout/thread, three disallowed resume
configuration refusals and no unexpected model dispatch. Six plugin controls reproduce an open
gap: plugin MCP starts after installation refresh of an idle loaded thread, before another turn.
Both old and experimental executables exhibit it. The next enforcement point must cover the
resolved MCP catalog and refresh error propagation; a base-config or feature-flag check is insufficient.
The subsequent [native thread-MCP experiment](capability-platform-evidence/C06c-thread-mcp.md)
reuses `McpServersDisabled` at common session initialization. Installed-plugin MCP is excluded from
new threads, idle-thread refresh, continued turns and thread-scoped inventory; the prior candidate
fails the same assertions. Startup, persisted-resume and hooks regressions pass. However, global
inventory without a thread ID still starts the plugin canary, so the marker does not establish
process-wide isolation. Threadless discovery/OAuth, managed connector requirements and the other
effect paths remain open. This is a disposable qualification patch, not a production adapter change.
The [native control-plane follow-up](capability-platform-evidence/C06c-control-plane.md) refuses
connector administration before native dispatch/event reservation. Eight request checks pass;
matched controls reproduce global inventory/resource process launches and eight HTTP discovery
requests during plugin installation. The candidate produces neither effect nor the new install
state, while completing the same-thread normal turns. Scoped inventory and explicit MCP reload,
15 startup cases, persisted resume and hooks regressions pass. This closes those observed paths
only; internal callers, Skills/dynamic tools, managed connector conflicts and full Host binding
remain unqualified. C06c remains open; the later owner decision authorizes bounded component work without certifying it.
The [dynamic-tool and Skill-context checkpoint](capability-platform-evidence/C06c-dynamic-skills.md)
refuses nonempty dynamic declarations at common native session admission, including actual persisted
resume and fork. Matched controls execute synthetic native callbacks; the candidate refuses before
model dispatch/callback in ordinary read-only and C06a-scoped modes. Skills remain a verified gap:
an explicit Skill input injects the synthetic home Skill body even with catalog display disabled
and the named input/output scope selected. Native Skill discovery/read/injection, live dynamic-tool
replacement and other effect contributors still need qualification. Distinguish managed MCP
allowlists from the separate required-server setting; allowlisting does not mandate startup.
The [local Skill authority experiment](capability-platform-evidence/C06c-skills-policy.md) now
passes matched approved/denied discovery and body-read controls, cross-thread permission-cache
checks, a symlink escape check and unscoped inventory refusal. Approved repository and explicitly
permitted user Skills remain usable. The old binary fails four assertions; the candidate passes
six native turns and all five prior regression probes (29 final synthetic turns including controls
and preparation). Required Skills, persisted Skill context under narrower grants, remote/internal
paths and plugin effects remain unqualified. This closes only the tested fresh local-thread gap;
C06c remains open; the later owner decision approves scope, subject to the unchanged gates.
The [history/permission transition checkpoint](capability-platform-evidence/C06c-skill-history.md)
reproduces three remaining gaps: narrowed resume, narrowed fork and live permission replacement all
retain previously admitted Skill text in model input, even after its synthetic source is removed.
Ten native turns confirm both the fresh-read denial and original-grant resume controls, with exact
persisted permission checks. The diagnostic probe deliberately fails those three scope assertions.
C06c must bind native history to the immutable approved run and reject changed-policy reuse before
new dispatch while preserving same-run reconciliation; filtering known Skill text is insufficient.
Required environment Skills use a separate native pre-inference validator, not a guessed local
configuration field. All five provider-backed native required-Skill cases pass after explicitly
disabling hooks in their temporary test config and using a 16 MiB test stack; no assertions or
runtime restrictions are weakened. They prove catalog availability/source matching and negative
inference gating, not automatic body delivery or local Host binding. The earlier skipped/setup/
stack-failure runs are retained and excluded. No full native policy or production adapter acceptance
is closed here.
The [live-scope guard](capability-platform-evidence/C06c-live-scope.md) now refuses five running-thread
changes before model dispatch, including same-name profile content changes. Matched controls prove
actual old-build mutations; unchanged selection and post-refusal continuation retain complete native
permission snapshots and approved Skill text. The candidate completes 15 normal turns; the final
matched/regression set totals 58 synthetic turns, with startup, ordinary resume, hooks, connector,
dynamic and fresh-Skill probes passing. Cold resume/fork still lacks durable approved-run binding.
Required environments selected at creation and remote/managed transitions remain unqualified;
prior mutable-environment tests are not claimed rerun on this fixed-scope candidate. C06c remains open.

**State:** implementation remains open. The 2026-11-26 native configuration checkpoint reproduced
connector inheritance and reload gaps before any model turn. Empty MCP maps, enumerating current
servers, and `orchestrator.mcp.enabled=false` do not establish a process-startup deny-all. See
[C06c configuration evidence](capability-platform-evidence/C06c-config.md). Before dispatch, prove
configuration isolation that preserves native authentication and managed restrictions, then verify
Skills/hooks/tool startup as well as the C06a filesystem/network policy. Do not certify the complete
adapter policy from C06a or from a post-start configuration comparison.
The [native credential-link checkpoint](capability-platform-evidence/C06c-auth-link.md) proves
synthetic file-store continuity through a separate Codex home without copying credentials. It is a
candidate authentication mechanism, not complete configuration isolation: system/cloud/project
layers, OAuth refresh, keyring-backed login and the complete tool policy remain unverified.

**Depends on:** C06b. **Size:** M; separate dispatch from interaction handling if required.
**Deliver:** Dedicated package-run sessions through the existing Codex transport with verified input/
output workspace policy; no inherited capability bridge, unrelated Skills, connectors or tools.
Use native thread/turn/client-message identities and output schema. Reconnect observes the same run;
local cancellation and unknown remote outcome remain distinct. Only Host-owned surfaces resolve
questions/approvals; package calls cannot answer them or expand the approved effect scope.
**Acceptance:** Missing adapter/policy mismatch starts no turn; lost replies/restart never duplicate
an unreconciled run; stale/foreign events or replies cannot mutate another run. Terminal results keep
validated structured output and scoped artifact references, not arbitrary filesystem paths.
**Verification:** Deterministic transport/approval/question/cancellation failures and native process
checks. C07 remains responsible for deriving and propagating Job parentage across the execution tree.

##### [x] C06c1 — Persist the Host half of native run binding

**State:** complete on 2026-11-27; [Host-binding evidence](capability-platform-evidence/C06c-host-binding.md).
The approved intent pins the resolved component identity alongside policy; the existing journal
reconstructs the immutable run/input/approval/submission binding and atomically records native
thread/turn identity. Reply replay cannot change IDs or claim another dispatch. Current installation
and restore fences apply, while observing a prior submitted outcome does not require a still-live
source grant. Historical/imported records cannot gain new execution authority. No process launch,
public endpoint or actual native provenance verification is introduced.

**Acceptance:** Component changes before approval/claim and all foreign binding dimensions fail;
thread/turn association survives disk reload/reply loss without replacement; competing processes
can bind only one identity; failed writes, stale installations and restored history fail closed.
**Verification:** 23 ledger tests with four child-process executions and 14 Host review tests.
Final full regression: 312 top-level native tests plus five child executions pass (two existing
live-Agent tests ignored), as do 208 JavaScript tests. Desktop 0.12.2 build/install and strict
signing pass. Earlier parallel-run failures and non-reproducing baseline controls are retained
in the evidence; no unrelated timing fix is claimed.
Native source/runtime binding and the remaining C06c requirements below are still mandatory.

##### [x] C06c2 — Bind the native component before startup and recover the same run

**Final acceptance:** passed on the qualified matrix; see the [consolidated receipt](capability-platform-final-acceptance.md#requirement-to-evidence-reconciliation) for installed flows, native/core evidence and limitations.

**Current implementation (0.13.1):** Host launch/reconciliation and exact native policy binding are
implemented and pass the focused real-component tests in the active delivery entry. The durable
source integration is [`native/codex`](../native/codex/README.md). Historical experiment notes below
record earlier states; they do not supersede this status. Broad write/crash and bound regression
matrices remain final acceptance work. Component distribution, authenticated execution and complete
lifecycle ownership remain active development, so this parent entry stays open.

**Depends on:** C06c1 and the existing native policy qualification. **Deliver:** A verified private
launch/provenance path that agrees with the Host journal before any effect, persists native identity
before dispatch acknowledgement, and reconciles uncertain creation/start without replaying work.
**Acceptance:** Same-run restart succeeds with unchanged semantic policy despite native transient
helper allowances; changed/missing/foreign/restored provenance and fork/import refuse execution.
A supplied/echoed JSON digest or dedicated directory is insufficient. Use the actual Host/native integration to check restart and uncertain submission; reuse the existing
synthetic Responses fixture instead of adding another independent process probe.

**2026-11-27 checkpoint:** [Native run admission and cold recovery](capability-platform-evidence/C06c-native-run-binding.md)
passes 22 explicit native refusals and two synthetic turns, including restart before the first
turn and after completion. Matched previous-component controls reproduce missing binding/admission
and cold-scope restrictions; native helper paths change while legitimate recovery remains usable.
The complete eleven-file experimental patch replays exactly. A preparation-only persistence attempt
failed and was corrected to a standard native durability barrier before creation acknowledgement.
C06c2 remains open: actual Host launch/reconciliation, exact input/policy materialization, write/crash
faults and bound regression qualification are still required. No component is installed into Nooki.

**Approved-input checkpoint:** [Exact input delivery](capability-platform-evidence/C06c-approved-input.md)
exports immutable input bytes from the actual Host journal and checks launch bytes, first-turn
content, output schema and alternate context/override fields in the disposable component before
claiming submission. Rejected content can be followed by the correct input without losing its
single submission. Real Host exports also corrected the native prototype's nested installation
wire format. The 1.1 MB fixture is retained intact by the Host and explicitly refused by the native
text limit before claim. The subsequent file checkpoint below addresses that full-size input gap;
small text delivery alone did not satisfy the existing 8 MB document contract.

**Full-source file checkpoint:** [Native file input](capability-platform-evidence/C06c-file-input.md)
passes with an actual Host-approved 8,000,000-byte source. The native component materializes and
verifies its exact read-only JSON, admits only readable/nonwritable input scope, and submits a short
bound file reference. A real native tool returns the complete file digest/length; chmod, overwrite,
delete, sibling write, hard link, directory move and unrelated read controls fail while scoped output
write succeeds. File tampering and recovery refusals, prior input substitutions and bound-run restart
regressions pass (44 refusals, 12 synthetic turns, no real model calls), including same-length
content tampering and nonblocking rejection of a substituted FIFO. The Host quota now permits a
full 8 MB document plus bounded instruction overhead, retaining source, journal and run-count limits.
C06c2 remains open for actual Host/native ownership, complete policy resolution and outcome/fault
reconciliation; the experimental component is not bundled. Current dependency audit findings remain
recorded for the later release gates.

C06c also retains complete effect-policy qualification, verified native authentication ownership,
component packaging/update rollback and the existing transport/approval/question/cancellation gates.
C06c1 completion does not make the public Agent path available.

#### [x] C06d — Expose observable runs through Host UI and the exported kit

**Final acceptance:** passed on the qualified matrix; see the [consolidated receipt](capability-platform-final-acceptance.md#requirement-to-evidence-reconciliation) for installed flows, native/core evidence and limitations.

**State:** SDK/native bindings and start-review UI implemented with focused core tests (0.13.0).
See the active delivery entry above. Prepared 0.15.0 builds now enable the pinned component when
its supported native login/configuration is available. Host questions and public progress are
implemented/core-tested in 0.16.0 (active delivery above); installed acceptance remains open.

**Depends on:** C06c. **Size:** M; split native bindings and UI if required.
**Deliver:** Typed available-agent/start/get/subscribe/cancel operations, Host-owned start review and
interaction UI, ordered resumable snapshots/events and visible stop/reconciliation status. Align the
permission/version floor, contract, preview and Skill. Keep private vendor/session data out of SDK
results and never treat a status subscription as execution authority.
**Acceptance:** Only the owning current installation can observe/control its runs; reconnect uses a
cursor or fresh snapshot; package code cannot approve itself. Leaving a view cleans subscriptions
without silently detaching run ownership; explicit cancellation shows the confirmed remote outcome.
**Verification:** Client/native ownership tests, real-component interaction/accessibility checks,
independent exported-kit check/pack and V-APP.

#### [x] C06e — Verify independent archive and real-agent behavior

**Final acceptance:** passed on the qualified matrix; see the [consolidated receipt](capability-platform-final-acceptance.md#requirement-to-evidence-reconciliation) for installed flows, native/core evidence and limitations.

**Depends on:** C06d. **Size:** S.
**Deliver:** Independent package acceptance from the exported kit, deterministic denial/fault cases
and one explicitly recorded real-agent run with synthetic approved inputs.
**Acceptance:** Native installation, Host approval/question, start/observe/reconnect/cancel and
structured result/artifact references pass without duplicate work or private credential access.
**Verification:** V-N and final native state. Record package permissions and obtain any required
installation/execution authorization before the corresponding test; C06/K2 remain open until passed.

### [x] K2 — Chat and agent service gate

**Final acceptance:** passed on the qualified matrix; see the [consolidated receipt](capability-platform-final-acceptance.md#requirement-to-evidence-reconciliation) for installed flows, native/core evidence and limitations.

**Depends on:** C04, C05, C06.
**Verify:** Existing-item grants, chat drafts and observable runs work from the exported kit.
No unsolicited sends, duplicate agent runs, synthetic user approvals or private credential access.

### [x] C07 — Propagate cancellation through package-owned execution

**Final acceptance:** passed on the qualified matrix; see the [consolidated receipt](capability-platform-final-acceptance.md#requirement-to-evidence-reconciliation) for installed flows, native/core evidence and limitations.

**Development progress (0.14.0):** Job attempt parentage, durable cancellation requests, active native
interruption/reconciliation, and unresolved-child retry refusal are implemented with the focused
core evidence above. `cancellationRequested` records local intent independently of native outcome.
Parent/installation cancellation passes with the real pinned component and synthetic Responses.
Startup inventory recovery and orphaned-child interruption were added and core-tested in 0.15.0
(see the active entry). Remaining runtime ownership and installed lifecycle acceptance stay open;
this entry is not complete.

**Depends on:** C06. **Size:** M.
**Deliver:** Host-derived parentage between a package Job and its agent child, with revocation and
remote-cancellation reconciliation. Do not infer ownership solely from provenance.
**Acceptance:** Parent cancellation blocks late child writes; unknown remote outcome stays visible;
retry cannot reuse an obsolete attempt or duplicate an unreconciled external effect.
**Likely files:** `src/platform/task-runner.ts`, `src/platform/tasks.ts`, `src-tauri/src/task_execution.rs`,
native agent-run adapter, cancellation tests.
**Verification:** V-P/V-A and V-N cancellation while the agent is active, including restart/late results.

### [x] C08 — Commit explicit handoff to independent user-owned host work

**Final acceptance:** passed on the qualified matrix; see the [consolidated receipt](capability-platform-final-acceptance.md#requirement-to-evidence-reconciliation) for installed flows, native/core evidence and limitations.

**State:** board delegation is implemented and core-tested in 0.18.0 (active delivery above).
The existing explicit chat draft adoption/send path remains the chat owner. Installed/authenticated
and consolidated lifecycle acceptance are pending; this task is not marked fully accepted.

**Depends on:** C04, C05, C07.
**Size:** M; split board and chat wiring if they cannot share a small verifiable delivery.
**Deliver:** A host decision receipt and durable inputs for user-authorized board delegation/native
chat send. Start independent work through existing owners; do not migrate a live vendor run.
**Acceptance:** Opening a draft/viewing a delivery transfers nothing; explicit delegation survives
package removal without callbacks/private state; handoff versus uninstall has one durable outcome.
**Likely files:** Native Host board adapter, `src-tauri/src/conversation_host.rs`, capability authority,
`src-tauri/src/task_goals.rs`, handoff/removal race tests.
**Verification:** V-B/V-A and V-N: compare package child cancellation against independent host continuation.

### [x] C09 — Build and verify the independent meeting-notes package

**Final acceptance:** passed on the qualified matrix; see the [consolidated receipt](capability-platform-final-acceptance.md#requirement-to-evidence-reconciliation) for installed flows, native/core evidence and limitations.

**State:** independent text-note package implemented and core-tested in 0.15.1; see the active
delivery above. Installed/authenticated and removal acceptance is deferred to the consolidated
pass. Independent Host execution delegation is implemented with C08 in 0.18.0; chat draft handoff alone is not execution delegation.

**Depends on:** C02, C03, C04, C05, C07, C08. **Size:** M.
**Deliver:** A minimal reference package using only the exported SDK/Skill: selected text to notes,
existing/new board item attachment, and conversation handoff. Persist sources as an example only
after independently building the real archive outside Nooki.
**Acceptance:** M1 and phase-1 M7 pass; denied input, repeated submission and cancelled child work are
covered; uninstall retains notes/items and independently delegated work.
**Likely files:** Reference package manifest, entry, job module, package tests, desktop acceptance fixture.
**Verification:** V-K, package check/pack, V-N with a real agent and deterministic failure cases.

### [x] K3 — Phase 1 acceptance

**Final acceptance:** passed on the qualified matrix; see the [consolidated receipt](capability-platform-final-acceptance.md#requirement-to-evidence-reconciliation) for installed flows, native/core evidence and limitations.

**Depends on:** C07, C08, C09.
**Verify:** V-F and M1/M7 evidence on the assembled revision; no private SDK, renderer-only authority
or extra package-ID branch. Native board, old document references and legacy retry remain compatible.
Keep the trusted-only limitation explicit. Record the next eligible task, R01.

## Phase 2: varied forms, retained artifacts and enforceable removal

### [x] R01 — Introduce the versioned archive with optional pages and passive assets

**Development/core tests complete:** see the 0.19.0 entry in Active development above. This closes
static authoring/inspection only; isolated activation and K4 acceptance remain pending.

**Depends on:** C09, P02. **Size:** M.
**Deliver:** Separate archive/API/data versions, static entry descriptions and validated asset paths,
while retaining the v1 installer. New-format activation stays unavailable until runtime validation passes.
**Acceptance:** Inspect executes no code; a headless manifest and binary asset archive validate;
traversal, symlinks, duplicate entries, expansion limits and unsupported requirements fail early.
**Likely files:** `src-tauri/src/package_installer.rs`, `scripts/package-capability.mjs`, canonical schema,
starter checker, `src-tauri/tests/package_installer_test.rs`.
**Verification:** V-P/V-K plus malformed-archive cases and v1/new-format fixture comparisons.

### [x] R02 — Bind the isolated runtime bridge to a real caller

**In progress:** 0.20.0 implements the native caller/generation boundary and environment/private-data
adapter. 0.21.0 adds reviewed Library selection, approved reads, publication and canonical document
opening. 0.22.0 connects task selection/create/attachment/delegation, reviewed chat and Codex execution
with the complete notes/follow-up reference package. 0.34.0 completes approved document grant listing,
package-scoped activity writes/reads, publication facts and the usable notes/history path. 0.36.0
adds scoped task list/get/update and the independent Task notes flow. 0.37–0.38 add page and dependent
Jobs with cancellation lineage. 0.39 adds empty Codex chat creation, reviewed independent sends and
turn-only reply observation/publication. 0.41 completes ordered snapshot subscription and read-only
reconnection with explicit fresh-state fallback. Development/core tests are complete; consolidated
installed/authenticated and containment acceptance remains pending.

**Depends on:** R01, C01, P02. **Size:** M.
**Deliver:** The selected transport with host-issued caller/generation identity and a typed SDK adapter.
**Acceptance:** A runtime cannot impersonate another package or call native internals; revoked/old
handles fail at effects; unauthorized outbound channels are blocked by the selected runtime policy.
**Likely files:** Runtime transport and native boundary (new), SDK transport adapter (new),
capability-authority module, transport containment tests.
**Verification:** P02 probes repeated through the actual app, V-N and protocol-negative tests.

### [x] R03 — Mount and terminate an isolated capability page

**Development/core tests complete:** see the 0.20.0 independent-page entry above. Full installed-app
containment/platform/fault acceptance remains K4; R02's additional Host adapters are still in progress.

**Depends on:** R02. **Size:** M.
**Deliver:** New-format page loading, environment propagation, fault reporting and runtime destruction;
keep legacy loading separately labeled.
**Acceptance:** DOM/CSS/storage cannot affect host/another package; an infinite-loop fixture can be
stopped while host management remains usable; unmount removes view resources without cancelling Jobs.
**Likely files:** `src/platform/package-loader.ts`, `src/platform/capability-runtime.ts`,
`src/features/capabilities/CapabilityPage.tsx`, chosen runtime adapter, containment fixture/tests.
**Verification:** V-P and V-N with two packages, navigation, runtime crash and forced-stop probes.

### [x] K4 — Runtime boundary gate

**Final acceptance:** passed on the qualified matrix; see the [consolidated receipt](capability-platform-final-acceptance.md#requirement-to-evidence-reconciliation) for installed flows, native/core evidence and limitations.

**Depends on:** R01, R02, R03.
**Verify:** Actual desktop identity, native-bridge, DOM/style/storage, egress and forced-stop evidence
matches P02. A browser error boundary or mocked IPC cannot pass this checkpoint. Legacy paths work.

### [x] R04 — Support immediate command results without background Jobs

**Development/core tests complete:** see the 0.23.0 entry above, including build/install delivery.
Installed chat and full lifecycle acceptance remain in the consolidated final pass.

**Depends on:** R03. **Size:** M.
**Deliver:** Discriminated immediate-result/long-work responses in the broker and new-format contract.
**Acceptance:** A quick operation creates no Job but retains authorization and necessary invocation
receipt; long work returns an observable handle; legacy job commands preserve retry/checkpoint behavior.
**Likely files:** `src/platform/capability-broker.ts`, broker runtime adapter, contract,
`src/features/conversation/CapabilityInvocationCard.tsx`, broker/result tests.
**Verification:** V-P/V-A, bounded-handler failure tests, V-N for immediate and long-work commands.

### [x] R05 — Start and stop a visible continuing service

**Development/core tests complete:** see the 0.24.0 entry above, including build/install delivery. Full
installed disable/removal/restart and resource acceptance remains in the consolidated final pass.

**Depends on:** R03, R04. **Size:** M.
**Deliver:** Package-owned service handles and host stop controls, exercised with a packaged audio
fixture as the first consumer rather than an unused generic service framework.
**Acceptance:** Service outlives its starting command/page; repeated start is deduplicated; disable,
uninstall or forced termination releases resources and restart never autoplays.
**Likely files:** Service owner/native adapter (new), public service client (new), host running-service
control, contract, audio service fixture/tests.
**Verification:** V-N navigation/stop/restart and resource-release checks with the measured P02 budgets.

### [x] R06 — Require source continuity before an update accesses retained data

**Development/core tests complete:** see the 0.25.0 entry above, including build/install delivery. Full
installed replacement/reinstall acceptance remains in the consolidated final pass.

**Depends on:** R02, R03. **Size:** M.
**Deliver:** Approved-source/payload records and explicit replacement review in the existing installer.
**Acceptance:** Same ID plus higher version is insufficient; changed/unverifiable source cannot read
private data before approval; declining replacement or new grants preserves the old installation.
**Likely files:** `src-tauri/src/capability_runtime.rs`, `src-tauri/src/package_installer.rs`,
`src/features/capabilities/PackageImportModal.tsx`, registry schema, source-continuity tests.
**Verification:** V-P and V-N update/reinstall cases; distinguish manual source approval from signatures.

### [x] K5 — Commands, services and replacement authority

**Final acceptance:** passed on the qualified matrix; see the [consolidated receipt](capability-platform-final-acceptance.md#requirement-to-evidence-reconciliation) for installed flows, native/core evidence and limitations.

**Depends on:** R04, R05, R06.
**Verify:** Immediate commands produce no fake Jobs; service lifetime is explicit; update data access
is gated before executable/migration inspection. No unrelated package is stopped by these operations.

### [x] R07 — Commit and export a binary artifact

**Development/core tests complete:** see the 0.26.0 entry above, including build/install delivery. The actual
installed save-dialog walkthrough and broad lifecycle acceptance remain in the final pass.

**Depends on:** R02, C02. **Size:** M.
**Deliver:** Host-held transfer handles, bounded writes, atomic artifact commit, revision references
and export through host destination selection.
**Acceptance:** Partial/cancelled transfers never appear published; repeated commit returns the same
artifact; export can be cancelled without false success and original bytes survive producer uninstall.
**Likely files:** Native artifact store (new), artifact Host adapter (new), contract,
Library artifact presentation, artifact storage/export tests.
**Verification:** V-D plus new binary/partial-transfer tests and V-N with independent file-byte checks.

### [x] R08 — Retain a published output's passive dependencies

**Development/core delivery complete; final installed acceptance deferred:** see the 0.27.0 entry above. Raster
document dependencies are embedded atomically; self-contained binary generation remains with R13.

**Depends on:** R07. **Size:** M.
**Deliver:** Publication dependency declarations with embed/copy resolution and atomic retention.
**Acceptance:** A report referencing a bundled image still renders after package removal; failed
dependency copy publishes nothing; retained revisions protect dependencies from premature cleanup.
**Likely files:** Native artifact store, `src-tauri/src/document_library.rs`, publication contract,
document presentation resolver, retained-dependency tests.
**Verification:** V-D/V-N including package removal, copy failure and retained-old-revision access.

### [x] R09 — Select a retained artifact for another capability

**Development/core delivery complete; final installed acceptance deferred:** see the 0.28.0 entry above.

**Depends on:** R07, R08, C02. **Size:** M.
**Deliver:** The artifact branch of the shared Library picker with recipient/revision-scoped read grants.
**Acceptance:** Package B reads A's selected output after A is removed; a reference alone grants no
access; read-only selection cannot overwrite the original or expose unrelated files.
**Likely files:** Library picker, artifact grant/store adapter, public artifact client, contract,
cross-package selection tests.
**Verification:** V-D, focused V-UI and V-N using two independent archives without export/re-import.

### [x] K6 — Retained output and reuse

**Final acceptance:** passed on the qualified matrix; see the [consolidated receipt](capability-platform-final-acceptance.md#requirement-to-evidence-reconciliation) for installed flows, native/core evidence and limitations.

**Depends on:** R07, R08, R09.
**Verify:** Original bytes, citations and required passive assets survive producer removal; dependent
publication is atomic; a second package receives only selected read scope. Update the exported kit.

### [x] R10 — Reopen the correct editor without losing a draft

**Development/core delivery complete; final installed acceptance deferred:** see the 0.29.0 entry above.

**Depends on:** R03, R09, C05. **Size:** M.
**Deliver:** Declared page targets and host-mediated navigation with authorized resource context.
**Acceptance:** Reopen result A while B has unsaved changes without silent loss; missing/disabled/
incompatible package offers retained preview/export; links carry no grants and execute no command.
**Likely files:** `src/app/App.tsx`, `src/features/capabilities/CapabilityPage.tsx`, navigation adapter
(new), public page contract, reopen/draft tests.
**Verification:** Focused V-UI and V-N for save/discard/cancel, return navigation and removed targets.

### [x] R11 — Activate compatible code and private data transactionally

**Development/core delivery complete; final installed acceptance deferred:** see the 0.30.0 entry above.

**Depends on:** R06, R08, C08. **Size:** M.
**Deliver:** Staged private-data migration and a compatible rollback pair with explicit loss review.
**Acceptance:** Migration has no agent/network/board/publication effects; crashes before/after activation
leave a recoverable code/data pair; rollback never rewinds user artifacts or silently discards private edits.
**Likely files:** `src-tauri/src/capability_runtime.rs`, migration state/store (new), installer UI,
registry schema, crash/rollback tests.
**Verification:** Focused V-P and native migration/rollback are complete. Ordered fault permutations,
installed rollback/reinstall and handoff-versus-removal races remain in consolidated acceptance.

### [x] R12 — Play a user-selected local file through the music package

**Development/core delivery complete; final installed acceptance deferred:** see the 0.31.0 entry above.

**Depends on:** R05, R09, R10. **Size:** M.
**Deliver:** Host local-file selection with a scoped media handle, plus the minimal music reference
package using the existing continuing service. No online music backend or account system.
**Acceptance:** M3 passes without an agent; pause is immediate; navigation preserves playback while
disable/uninstall releases media and file handles.
**Likely files:** Native file-selection adapter (new), media Host client, music manifest/entry,
local-file/playback tests.
**Verification:** V-K and V-N with local synthetic audio, picker dismissal and revoked handles.

### [x] K7 — User-facing lifecycle gate

**Final acceptance:** passed on the qualified matrix; see the [consolidated receipt](capability-platform-final-acceptance.md#requirement-to-evidence-reconciliation) for installed flows, native/core evidence and limitations.

**Depends on:** R10, R11, R12.
**Verify:** Reopen paths preserve drafts, migration/rollback is recoverable, and playback stops at the
correct boundary. Independent host work still survives removal. No private SDK is needed by music.

### [x] R13 — Build the presentation and retained-output reference workflow

**Development/core delivery complete; final installed acceptance deferred:** see the 0.32.0 entry above.

**Depends on:** R08, R09, R10, R11. **Size:** M.
**Deliver:** Minimal fixed-layout PPT generation/edit-and-export example with editable text fields, a packaged
template and a second
consumer fixture. Use an existing suitable package library only after checking its contract/license.
**Acceptance:** M2 passes with an independently readable PPTX; user can reopen the selected result;
producer uninstall leaves export, required assets and recipient-authorized reuse intact.
**Likely files:** Presentation manifest, entry/job module, template asset, package tests,
second-consumer desktop fixture.
**Verification:** V-K/V-N, independent PPTX reader, failure during commit/export and bundled-image retention.

### [x] R14 — Verify a small non-AI game and hostile-runtime fixture

**Development/core delivery complete; final installed acceptance deferred:** see the 0.33.0 entry above.

**Depends on:** R03, R06, R11. **Size:** S.
**Deliver:** Small interactive game with assets and private save state, plus the existing P02/R03 hostile
fixture packaged through the public kit. Do not turn it into a full game product.
**Acceptance:** M4 passes without an agent; saved state follows declared schema/update rules;
unresponsive package code is stoppable without breaking shell management or another package.
**Likely files:** Game manifest/entry, small asset, game test, packaged containment fixture.
**Verification:** V-K and V-N with two packages, infinite loop, DOM/style attempts, disable and reinstall.

### [x] R15 — Verify headless invocation through the real conversation broker

**Final acceptance:** passed on the qualified matrix; see the [consolidated receipt](capability-platform-final-acceptance.md#requirement-to-evidence-reconciliation) for installed flows, native/core evidence and limitations.

**Package/runtime implementation available:** `examples/isolated-text` and the 0.23.0 delivery above
provide both command shapes. Real installed chat discovery/invocation remains pending final acceptance.

**Depends on:** R04, R07, C07. **Size:** S.
**Deliver:** Page-free package with one immediate operation and one long-work command.
**Acceptance:** M5 passes without a placeholder page; the immediate path creates no Job; invalid inputs,
disabled commands and writes mislabeled as reads cannot bypass checks.
**Likely files:** Headless manifest/entry, command tests, broker desktop fixture.
**Verification:** V-P/V-A/V-K and V-N through chat discovery/invocation, not only direct function calls.

### [x] K8 — Phase 2 acceptance

**Final acceptance:** passed on the qualified matrix; see the [consolidated receipt](capability-platform-final-acceptance.md#requirement-to-evidence-reconciliation) for installed flows, native/core evidence and limitations.

**Depends on:** R13, R14, R15, R12.
**Verify:** V-F; M2–M5/M8 and phase-2 M7; rerun M1 through the isolated runtime. All runtime and
resource budgets have measured limits. Legacy packages remain accurately labeled and usable.
Retain failures as blockers; no claim of untrusted-package support based only on a mock or static check.

## Phase 3: repeatability, scheduling and compatibility

### [x] T01 — Harden kit consistency and failure fixtures

**Development/core tests complete:** see 0.42.0 above. Broader independent-development and
installed reference-package acceptance remain in T03/K9/T08.

**Depends on:** R13, R14, R15. **Size:** M.
**Deliver:** Automated consistency checks among canonical schema, runtime validation, generated SDK,
Skill instructions and fixtures. Expand the already-working kit rather than create another SDK.
**Acceptance:** Unsupported API/permission drift fails a check; examples build from the exported kit;
local user edits to installed Skills remain preserved through upgrade/recovery.
**Likely files:** `scripts/build-capability-kit.mjs`, starter checker, developer Skill,
`tests/developer-kit.test.ts`, `src-tauri/tests/developer_integration_test.rs`.
**Verification:** V-K, all reference package checks and existing integration conflict/recovery tests.

### [x] T02 — Improve trial installation and package-specific reload

**Development/core delivery complete; final installed acceptance deferred:** see the 0.35.0 entry above.

**Depends on:** T01. **Size:** M.
**Deliver:** Developer controls over the existing isolated-profile workflow: inspect/trial install,
permission preview, selected-package reload and useful diagnostics.
**Acceptance:** Reload does not disturb another package or ordinary user data; failed trial leaves the
last valid package available; diagnostics distinguish simulated, desktop and real-service results.
**Likely files:** `DeveloperCenterModal.tsx`, `PackageImportModal.tsx` in capabilities,
`src-tauri/src/developer_integration.rs`, profile/reload helper, trial-install tests.
**Verification:** V-K, focused V-UI and V-N using failing and locally modified packages.

### [x] T03 — Establish the supported-version and platform compatibility matrix

**Development/core delivery complete:** see the tooling follow-up above. Installed second-profile
acceptance, authenticated Codex and all M1–M8 runtime claims remain in K9/T08.

**Depends on:** T01, T02. **Size:** M.
**Deliver:** Versioned legacy/new-format fixtures and a runnable conformance matrix with explicit
agent/OS support claims. Begin with the actual tested desktop platform, not assumed parity.
**Acceptance:** Compatible pairs pass and incompatible requirements fail before execution; a second
clean profile uses different paths/settings; missing real-adapter/platform evidence remains unverified.
**Likely files:** Conformance runner (new), compatibility fixture index, representative legacy/new
manifests, compatibility report.
**Verification:** V-P/V-K/V-N across the declared matrix; record exact versions and meaningful exclusions.

### [x] K9 — Independent development gate

**Final acceptance:** passed on the qualified matrix; see the [consolidated receipt](capability-platform-final-acceptance.md#requirement-to-evidence-reconciliation) for installed flows, native/core evidence and limitations.

**Depends on:** T01, T02, T03.
**Verify:** M7 is repeatable with only the distributed kit on a clean profile; developer reload is
isolated and compatibility claims match evidence. No broad platform support claim without a test run.

### [x] T04 — Create an authorized in-app job schedule

**Development/core tests complete:** see the 0.40.0 weekly-draft delivery above. Installed/native
clock and authenticated Codex acceptance remain in K10/T08.

**Depends on:** T03, C07. **Size:** M.
**Deliver:** Host review UI and persisted schedule binding job/version, source policy, timezone,
approved effects and stable occurrence identity. Reuse Jobs rather than add another execution engine.
**Acceptance:** No schedule exists after dismissal; repeated creation/occurrence starts one run;
trigger only executes while the host is available and under the approved scope.
**Likely files:** Native schedule store/dispatcher (new), schedule review UI (new), public schedule
contract/client, schedule persistence tests.
**Verification:** Deterministic clock/restart tests and V-N; do not use real-time waiting as the only proof.

### [x] T05 — Apply missed-run and revocation policy to schedules

**Development/core tests complete:** 0.40.0 implements pause/reviewed resume/removal, stable occurrence
identity and deterministic missed-run/timezone rules. Broad lifecycle combinations remain in K10/T08.

**Depends on:** T04, R11. **Size:** M.
**Deliver:** Pause/resume/remove, missed-occurrence handling and lifecycle integration.
**Acceptance:** Downtime/timezone changes follow the displayed policy without duplicate catch-up;
revocation/disable/uninstall prevents further triggers; changed scope/version requires the defined review.
**Likely files:** Schedule store/dispatcher, `src/platform/capability-runtime.ts`, native lifecycle owner,
schedule status UI, lifecycle/schedule tests.
**Verification:** Fault/clock tests and V-N restart, disable/re-enable, update and uninstall.

### [x] T06 — Build the scheduled weekly-report reference package

**Development/core tests complete:** Weekly drafts 1.0 uses only the exported format-2 Host contract.
Its page/review/Job flow has synthetic core evidence. The recorded real-agent generation and M6
installed acceptance remain explicitly pending in K10/T08.

**Depends on:** T05, R08, T01. **Size:** S.
**Deliver:** A small report package using selected inputs, approved scheduling and reviewable drafts.
Only add a notification primitive if the demonstrated completion flow requires it; split that addition.
**Acceptance:** M6 passes; sources and effects match the approved schedule; no automatic publication
or background execution is claimed after Nooki exits.
**Likely files:** Weekly-report reference manifest, entry/job module, package tests, acceptance fixture.
**Verification:** V-K/V-N plus deterministic missed-run checks and one recorded real-agent generation.

### [x] K10 — Scheduling gate

**Final acceptance:** passed on the qualified matrix; see the [consolidated receipt](capability-platform-final-acceptance.md#requirement-to-evidence-reconciliation) for installed flows, native/core evidence and limitations.

**Depends on:** T04, T05, T06.
**Verify:** M6, schedule failure tests and updated public kit pass. Restart catches up only as approved;
package removal leaves no executable trigger. Scheduling does not widen existing input grants.

### [x] T07 — Migrate the supported first-party example without deleting legacy data

**Development/core tests complete:** see 0.43.0 above. Installed upgrade acceptance stays in T08.

**Depends on:** T03, T06. **Size:** M.
**Deliver:** Move one supported first-party example (start with `examples/checkpoint-demo`) to the
released public path and publish the legacy package inventory/migration guide. Inventory the hidden
weekly-review package explicitly; do not resurrect or delete it merely to satisfy a sample checklist.
**Acceptance:** Migrated example needs no internal imports or special privileges; historical references
and v1 fixtures remain usable. Further supported bundled-package work stays under the existing task IDs.
**Likely files:** Example manifest/entry/tests, migration guide, legacy inventory fixture.
**Verification:** V-P/V-K/V-N with an upgrade fixture; defer v1 removal until the design's retirement criteria pass.

### [x] T08 — Record final clean-install and upgrade acceptance

**Final acceptance:** passed on the qualified matrix; see the [consolidated receipt](capability-platform-final-acceptance.md#requirement-to-evidence-reconciliation) for installed flows, native/core evidence and limitations.

**Depends on:** T07, T06. **Size:** M, acceptance delivery.
**Deliver:** M1–M8 evidence on the supported matrix, including fresh install, upgrade, uninstall and
retained output, plus user/developer troubleshooting and remaining limitations.
**Acceptance:** A second user profile can build/install/share without author settings; every required
case has real evidence or an explicit blocker; compatibility/deprecation guidance matches shipped behavior.
**Likely files:** Final acceptance runner, evidence index, compatibility guide, troubleshooting guide,
release-readiness note. No automatic release/tag/publication is part of this task.
**Verification:** V-F/V-K/V-N on the exact assembled revision and V-APP; reuse unchanged recorded evidence
where appropriate and rerun affected scenarios after new fixes.

### [x] K11 — Phase 3 and implementation completion

**Final acceptance:** passed on the qualified matrix; see the [consolidated receipt](capability-platform-final-acceptance.md#requirement-to-evidence-reconciliation) for installed flows, native/core evidence and limitations.

**Depends on:** T07, T08.
**Verify:** All task receipts and M1–M8 gates pass; updated kit and actual application agree; PRs are
delivered for human review, with merge/release status stated separately. Keep unresolved external
verification as a blocker. Do not mark implementation complete merely because documentation is finished.
