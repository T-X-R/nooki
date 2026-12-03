---
name: workbench-capability-dev
description: Develop or update an installable Nooki capability package with the official Host contract, matching UI, and ZIP packaging tools. Use when asked to create a Nooki capability or a .capability.zip.
---

# Nooki capability development

Deliver an independent capability project and a `.capability.zip` for the user to import and manually install in Nooki. Development happens in the user's coding tool. Follow the user's requested scope and output location.

1. Read [the contract](references/contract.md) and [UI guidance](references/ui.md). The bundled `kit.json` identifies the kit and target Nooki versions. Use the bundled types as the interface source of truth. Read the generated [compatibility table](references/compatibility.md) for minimum versions and required permissions.
2. For a new package, run `node scripts/create-capability.mjs <new-project-directory> <reverse.domain.id>` from this skill directory. The destination must not exist. The default is an isolated format-2 page. Use `--list` for templates and `--template isolated-text` (or another listed template) for a complete starting workflow. Use `--template legacy` only for an existing trusted React integration. This copies the selected template, types, preview, and build tools; development then needs no Nooki checkout. For an existing package, preserve its identity and user changes.
3. Implement the requested behavior in that project. The starter's `package.json` declares its environment and scripts. Use `npm install`, then `npm run dev` for preview. The deterministic `preview/host.ts` simulates only permission-checked JSON storage and language/theme; each instance starts empty and reloading clears preview data. All other Host operations explicitly fail as unavailable, including task observation and grant listing. Reuse this factory in local package tests; the contract shows an example. Use the platform's task runner for long work, declared Host permissions for side effects, and explicit capability commands for operations conversations may call. Test desktop-only flows with the actual archive, not successful stubs.
4. Run `npm run check` and `npm run pack` (Python 3 is required for ZIP creation). Verify the actual page in light/dark themes, Chinese/English, and wide/narrow windows. Check empty, loading, error, and successful states relevant to the feature. Fix failures before reporting the package as built.
5. Deliver the source directory, generated archive path, requested permissions, and what was verified. Desktop installation and real Host behavior must be reported separately from browser preview. The user imports the archive and clicks Install in Nooki; producing the package does not authorize installing it.

Format-2 packages declare only the pages, jobs, commands or continuing services they need; a page is
optional. Use `IsolatedCapabilityHost` and the selected template's bundled JavaScript entry. Bundle
framework dependencies when using React; the isolated runtime does not inject the legacy React globals.
Never expose all jobs automatically: commands need schemas, an effect and a confirmation policy.
Use Host APIs instead of Nooki internals, Tauri, credentials or another package's private storage.
Keep module initialization free of business side effects. The supported isolated runtime owns the
package lifetime and authority boundary; static checks alone do not prove runtime containment.

Legacy templates use `CapabilityHost` and Nooki-provided React/JSX globals in the trusted shared
runtime. Preserve that label when maintaining an existing integration. Legacy conversation commands
can declare `acceptsConversationSources: true`; the Host supplies `input.conversationSources` from the
active turn. Do not expose that reserved field as package-controlled command input. Read the
format-specific command contract before moving an existing command to an isolated archive.

For unfamiliar coding tools, reading this file and its references directly is sufficient; no tool-specific commands or MCP connections are required. Resolve relative paths from this skill directory, and keep generated work outside the installed skill.

For task-board drafts, declare `board.create`, require Nooki 0.4.0+, and use `host.board.create(input, { idempotencyKey })`. Persist one key/input per intent before submission; retry unknown outcomes with that exact pair. Creation never starts work. For selected sources, require Nooki 0.6.0+ and `documents.read-selected`; pass unchanged references from the returned selection. New effects recheck current grant authority; committed exact retries remain metadata-only after revocation. Use the separately documented selection, attachment and reviewed delegation methods for additional board operations. The preview rejects creation with `UNSUPPORTED_SERVICE`; verify real behavior using the built archive in desktop Nooki. Do not cache a Host after its page/job ends.

For selected Library inputs, declare `documents.read-selected`, require Nooki 0.5.0+, and call `host.library.requestSelection({ purpose, kinds: ['document'], limit })`. Nooki owns recipient display and user confirmation. Handle explicit dismissal, then read only the returned grant's document IDs through `host.documents.readSelected`. Do not build a package-owned authorization dialog or request arbitrary document IDs. This document flow reads Markdown snapshots. For format-2 binary inputs use the separately documented artifact selection/read API; browser preview cannot grant either kind of native access. Users revoke future reads in Settings → Access management → Documents; citations remain readable.

For a chat draft, declare `conversations.handoff`, require Nooki 0.11.0+, and call `host.conversations.handoff({ title, text, sources }, { idempotencyKey })`. Sources are optional; when present they must be unchanged active Library-selection references. The Host user chooses the target and approves sharing. Handle dismissal; persist the exact key/input and retry uncertainty unchanged. The result is a retained draft receipt, not permission to read history or send. Nooki preserves unsent composer work, requires explicit adoption/send, and retains offers after package removal. A committed replay returns metadata without navigating again. Preview returns `UNSUPPORTED_SERVICE`; never call private native commands or simulate approval.

For existing-task approval on Nooki 0.8.0+, declare `board.attach-delivery` and use `host.board.requestSelection` with a purpose and `operations: ["attachDelivery"]`. Handle dismissal; preserve exact granted task revisions and never infer execution/acceptance authority. For Nooki 0.9.0+, use `host.board.attachDelivery` with the selected grant ID, exact `{id, revision}`, and own published or actively selected document references. Persist key and complete input before an effect that needs restart recovery. Retry uncertain outcomes unchanged; viewing retained results never implies acceptance. Consult the bundled contract for source permissions and retention limits.

For Agent execution, require Nooki 0.14.0+ and declare `agents.run`. Use `host.agents.listAvailable()`;
prepared Nooki 0.15.0 Apple Silicon builds include the dedicated component and reuse Codex file
login. Missing components/login or unsupported native configuration yield an empty list; handle it
explicitly. Persist the exact input/key before `start`, let the
Host obtain confirmation, and retain the returned run ID. Reopen with `get`/`subscribe`; release
subscriptions on unmount. On uncertainty, reconcile the same request instead of generating another
key. `cancel` returns observed state, not a promise that interruption already won. Check
`cancellationRequested` independently from `status`; do not publish a cancelled Job's result.
Use the Job-provided `context.host` so the Host binds child runs to the correct attempt. Do not use
`ai.invoke` or private native commands as a fallback. Read the contract for supported snapshots and
remaining structured-result/question/artifact work. Preview never fabricates a run or approval.

Nooki 0.16.0 exposes optional public `run.progress.text` and `run.progress.awaitingInput`.
Render progress without treating it as a completed result. Direct the user to Nooki's question
notice when input is needed; never implement package-owned native answers or approval controls.

Nooki 0.17.0 returns validated `run.result.data` for an approved `outputSchema` (JSON Schema 2020-12,
embedded references only). Preserve the exact schema with the saved intent. A result-format failure
is terminal `failed` with `run.error.code === 'INVALID_RESULT'`; do not silently retry or publish it.

For independent execution on Nooki 0.18.0+, declare `board.request-delegation`. Prepare a complete
unstarted todo containing the task and durable inputs, persist its exact reference/key, and call
`host.board.requestDelegation({ item, sourceRunId? }, { idempotencyKey })`. A current selected task
also needs `grantId`. Nooki owns the separate execution confirmation. Handle dismissal and persist
the returned receipt; uncertainty retries the same input/key. Optional `sourceRunId` must already be
terminal. Never migrate a live package run or assume that draft creation starts execution. The
independent task uses the existing Codex task-board worker and continues after package removal;
view progress, questions and cancellation on the task board. Preview explicitly refuses execution.

Format 2 supports static authoring/inspection since Nooki 0.19.0 and independent pages on the qualified
macOS runtime since 0.20.0. Read `assets/starter/contract/archive-v2.schema.json` and the archive/page
sections of `references/contract.md`. Use separately versioned metadata and static entry maps; a page
is optional. Pages export `mount({ root, host, parameters })` and receive `IsolatedCapabilityHost`,
currently environment, private storage and (since 0.21.0) reviewed Library selection, selected-document
read, publication and asynchronous document opening. Declare the corresponding
document permissions. Only the Host picker can commit selected access. Use `assets/isolated-notes`
for the complete select/edit/publish/open flow; publication does not automatically retry an uncertain
commit. Since 0.22.0, isolated callers also receive the public `board`, `conversations` and `agents`
bindings above. Use `assets/isolated-work` for selected inputs → reviewed Codex notes → retained
publication → sourced tasks/deliveries → independent delegation or chat draft. Save exact intents
and keys before effects; reopening observes retained runs. Host review and questions remain outside
the package. Missing native Codex availability is not a successful run and has no model fallback.
Since 0.34.0, use `documents.listGrants()` to reuse current approved snapshots, and `activity.list()`
with `activity.read` to show only this package's facts. `activity.write` enables standalone facts.
Publication accepts `activity: { type, title, key? }` under `documents.publish`; declare required
service `activity` and minimum 0.34.0. If the fact write fails after publication, retry the same
document/key to repair it. Neither operation auto-replays uncertainty. Source, time and target
authority belong to the Host. Commands, Jobs and continuing services are described below; do not
imply that merely declaring an entry or permission implements a service.
The packer copies already-built JavaScript/CSS and declared passive assets without importing code.
Run `scripts/check.mjs` and `scripts/package-capability.mjs`. Never use the legacy shared-realm loader
as a fallback. Use `assets/isolated-page` as the minimal page template. Check the installation UI's runtime
availability before proposing execution.

## Commands and finite Jobs

Use `assets/isolated-text` for a format-2 package without a Page. An immediate command exports
`run(input, { host, signal })`; a declared Job exports `run(input, { host, signal, step })`.
A command with `execution: "job"` dispatches its named Job entry directly. Immediate commands
return a result without a Task record; Job commands return a running handle and expose Host task
controls. Keep immediate work under 30 seconds and each execution input/result/checkpoint under
32 KiB of JSON. Long work and user selection belong in Jobs. Side effects inside checkpoints must
be idempotent. Forced cancellation closes the native runtime; JS cleanup is not guaranteed.

A Job retains at most 128 checkpoints and 512 KiB of checkpoint JSON across retries.

## Continuing services

Use `assets/isolated-music` for a separately approved activity that outlives its starting page or
command. Declare a `services` entry, require `services`, request `services.run`, and use Nooki 0.24.0
or later. Export `start(input, { host, signal, report })`; returning from start keeps the service
alive. `report` publishes a bounded state snapshot matching the entry's output schema.

`host.services.start(id, input, { idempotencyKey })` waits for a Host decision and returns a service
snapshot or dismissal. Save the exact intent before calling; an existing key never restarts a stopped
service. `get`, `list`, `subscribe` and `stop` are installation-scoped. The Host always exposes a stop
control. Native termination owns cleanup; do not depend on a JS callback. Never autoplay on mount
or on restart. The journal restores only stopped/interrupted history, not executable activity.

The music kit asset includes an optional original WAV generator for local-file selection.
Playback uses the selected-media and immediate control contract below; no audio asset is bundled.

For local ZIP updates on Nooki 0.25.0+, keep `dataVersion` unchanged only when existing private data
remains compatible. The Host separately reviews source replacement, retained-data access and grants;
a package ID or version does not establish publisher identity. Changed ZIP bytes require renewed
manual source approval. Incompatible/unknown retained schemas and format changes require the later
migration flow and currently fail without replacing the old installation. Do not work around this by
renaming a package to claim its retained data or calling native installer commands.

For retained binary output on Nooki 0.26.0+, declare `artifacts.publish` and require `artifacts`.
Use `host.artifacts.publish({ title, fileName, mediaType }, Uint8Array, { idempotencyKey, signal? })`.
Persist the exact input/byte recipe and key before calling; retry unknown outcomes with that intent.
Use the exported `assets/isolated-files` example for generation, cancellation and retained intent.
The Host owns complete file commits and Library export; never supply a filesystem destination or
claim that a returned reference grants another package access. Respect the 16 MiB file limit and
supported passive types. Use the dependency and selected-file bindings below for self-contained output and cross-package reuse. Preview mocks do not establish native retention or export.

For Markdown reports with bundled images on Nooki 0.27.0+, use the isolated publication's
`dependencies: { chart: 'assets/chart.png' }` and `![Chart]({{asset:chart}})` placeholder. Declare the
file in manifest assets. The Host embeds supported raster bytes before committing the document;
missing/disallowed images or expanded-size failures publish no new revision. Keep combined raw
images within 512 KiB and the expanded document within 2 MB. Use `assets/isolated-report` and run its
`create-chart.mjs` before checking/packing. Binary outputs must be self-contained (for example, embed
PPTX media in its archive); do not leave published work dependent on an installed package directory.

For selected file reuse on Nooki 0.28.0+, declare `artifacts.read-selected` and require `library` /
`artifacts`. Request `library.requestSelection({ purpose, kinds: ['artifact'], mediaTypes?, limit? })`.
After a selected result, read `grant.artifacts` through `artifacts.readSelected(grant.id, reference,
{ signal? })`. Persist only the approved grant/reference when later rereads are needed. A reference
without a grant is not authority; never enumerate files or supply filesystem paths. Surface dismissal
and revoked/inactive access so the user can select again. Use `assets/isolated-file-reader` with the
Sound files producer for independent reuse. The Host owns approval and revoke controls; packages
must not simulate either. The existing legacy preview deliberately does not claim native binary access.

For editor reopening on Nooki 0.29.0+, declare each page's parameter schema and accepted
`resourceKinds`. Publish an artifact with `editor: { page, parameters? }`, or return a grant-free
`reopen: { capabilityId, page, parameters?, resource? }` from a command/Job. Pages may request
`host.navigation.openCapability(target)`; the Host owns confirmation and access grants. Read only
`resources.artifactGrant` / `resources.documentGrant` received by mount. Store private drafts under
its stable `contextKey`, not a transient grant ID. Register `host.page.setLeaveHandler` with inspect,
save and discard before enabling editing; report dirty state truthfully and await durable saves.
Keep unknown publication outcomes on the original intent. Use `assets/isolated-editor` as the complete
reference. Missing editors must leave retained output accessible; never put grant tokens or code URLs
in reopen links, or rely on JavaScript continuing after navigation destroys a page.

For private schema changes on Nooki 0.30.0+, declare `migrations: { "<sourceDataVersion>": { entry } }`
and export `migrate({ storage, fromVersion, toVersion })`. Use only the supplied private storage,
await every write, and finish within 60 seconds. The Host stages a copy after source approval and
activates compatible code/data together; no network, Agent, board or publication effects are allowed.
Keep a key index for dynamic records. Do not transform data during page mount or fake migration
success. The Host owns rollback loss review and retains one compatible prior pair; published work
is independent. Read the contract for restored/unknown schema and concurrent-edit behavior.

For local audio on Nooki 0.31.0+, declare `media.play-local` and require `media` / `services`.
Use `media.selectAudio({ purpose })`, handle dismissal, and pass the opaque selection to an explicitly
approved continuing service. Only that service opens its scoped media URL. Treat expired/changed
files as requiring another selection; never store native paths or autoplay after restart. Declare
`controlSchema` and export `control` for immediate pause/resume through `services.control`; use absolute
states and report completion truthfully. Read/draft commands cannot control a service. Use
`assets/isolated-music` for the complete selection/play/pause/resume/stop path and the contract for
handle lifetime, limits and unknown control outcomes.


For a complete retained PPTX workflow, use `assets/isolated-presentation`. It includes a fixed template,
editable fields, an observable generation Job with an explicit editor target, stable publication
intent, and an independent read-only consumer ZIP. Run its build before the starter check/packer;
the template materializer needs no Python. Keep dependencies inside the package and embed passive
assets in the exported PPTX. Reopening uses approved artifact grants and per-source drafts; a saved
edit creates a new file. Do not advertise this example as an arbitrary PowerPoint import/editor.


For a non-AI interactive package with private saves, use `assets/isolated-game`. It saves an absolute
board after each action, keeps an uncertain write for exact retry, and preserves a completed round
without replay on mount. Materialize its original PNG with `create-assets.mjs` before check/pack.
Keep declared `dataVersion` aligned with stored schema; use Host migrations for incompatible changes.
The separate `assets/isolated-runtime-fixture` packages the deliberate loop/DOM probes for synthetic
profiles. Never include those test entries in the ordinary game or treat their own status as Host
isolation evidence. The Host owns termination and private-data retention on uninstall.


## Trial installation and diagnostics

On Nooki 0.35.0+, open Developer center → Trial and diagnostics → Open a new test workspace.
The Host launches a separate profile without copying personal data or login. Use its Nooki — Test
Profile window to inspect a ZIP, review source/version/permissions, and approve installation through
the ordinary installer. Failed updates retain the last valid package. Repack changed source before
installing an update: Reload uses the installed bytes, not files in your project directory.

On Nooki 0.44.0+, real Codex testing is an explicit choice inside that test workspace's Trial and
diagnostics panel. It is disabled by default. After consent, copy the displayed isolated login command
and sign in through Codex; it targets only this workspace's home and uses Codex-owned file login.
Nooki 0.44.1+ creates the empty Codex directory in that command before invoking the CLI. An existing
ordinary Codex login does not authenticate this independent workspace.
Refresh status after login, then retry chat. The choice persists for that workspace and allows only
Codex; no ordinary account, history or documents are imported. Calls can use account quota. Package
permissions, selected inputs and Host reviews still apply. Enabling access is not proof of a successful
authenticated run; record the actual result separately. Do not copy personal credentials into fixtures.

In that test workspace, choose one enabled isolated package and explicitly confirm reload. It stops
that package's pages, Jobs and services, renews its installation authority and retains saved private
and shared data. Select shared inputs again; jobs/services never restart automatically. Other
packages are unchanged. Open the package again to continue. This is not live source watching.

Copy diagnostics to report platform/kit/package versions, profile paths and runtime availability.
It contains no document contents or credentials and does not claim a real Agent run passed.
Browser preview is simulated; desktop Host checks and authenticated Codex results are separate.
Within one main-app session a closed trial can be reopened. A main-app restart creates another
profile; old trial directories and their desktop.log remain for inspection. No automatic profile
cleanup or overwrite of a developer's locally edited Skill is performed.


## Task drafts and scoped summaries

On 0.36.0+, isolated packages can declare `board.read` and `board.update`. Use `board.list`/`get`
for owned tasks or current user-selected revisions. Request only the needed `read`, `update` or
`attachDelivery` selection operations; each needs its separate permission. `update` accepts a task
reference, optional grant ID, title/description patch and stable idempotency key. Only unstarted,
unarchived non-Goal drafts can be edited. It never starts work or changes acceptance/status.
Persist exact intent before writing and retry it unchanged on uncertainty. A changed task conflicts;
selected tasks need selection again after a version change. `assets/isolated-task-editor` demonstrates
the complete flow with durable pending requests, scoped summaries and explicit retry. Legacy SDK
selection remains attachment-only. Read the canonical contract for limits and receipt semantics.

## Page-managed background Jobs

On 0.37.0+, declare the `jobs` service and call `host.jobs.start` with a declared Job,
schema-valid input and a stable key. Persist exact pending intent before submission.
Use `get`/`list`/`subscribe` to observe retained work after reopening; do not restart it
on mount. Cancel/retry takes the observed attempt number, and retry reuses completed
checkpoints. Check `controllable` before offering controls. On 0.38.0+, finite Jobs may
manage their own dependent children with the same API; immediate commands/services cannot detach
work through it. The Host derives lineage/effect authority. Use the Job context `executionId` to
distinguish an explicit parent retry, and checkpoint a completed child result before later effects.
A repeated child start key finds the same child across parent retries; retrying stopped work must
be explicit. Parent stop/end cancels dependent work and pending remote cancellation blocks retry. Host service permissions
and reviews still apply inside Jobs. `assets/isolated-job-notes` demonstrates the full
Library collection workflow. Read the canonical contract for scope and snapshot semantics.

## Reviewed chat work

On Nooki 0.39.0+, use format 2 and the separate `conversations.create` / `conversations.continue`
permissions. Creation returns an empty Codex chat and sends no turn. Continuation presents the exact
message, target and selected sources in Host review; confirmation delegates independent user-owned
chat work and shares only that turn's reply. The reply can reflect existing chat context. Closing or
removing a package does not cancel accepted chat work; Host Tasks owns stopping/recovery. Preserve
pending intent before submission and retry the exact key. Never create a replacement after an
uncertain creation without the user checking Host chats. Use `get`/`subscribe` to observe the retained
turn after reopening, and ordinary document publication to retain an answer. `assets/isolated-chat`
is the complete reference package. Read the canonical contract for limits and supported targets.

## Weekly draft schedules

On Nooki 0.40.0+, format-2 packages can declare `schedules.run` and use the `schedules` service.
Bind the declared Job/static input, IANA timezone, weekday/time, selected-snapshot source policy and
`draft` effect. The initial missed-run policy is `skip`: no OS daemon, automatic catch-up or duplicate
occurrence retry. Persist exact creation intent and key before review. An optional exact Codex
proposal authorizes one scoped request per occurrence; the Host supplies its identity and binds it to
the scheduled root Job. Do not vary the proposal, reuse this authority in children or publish from the
scheduled Job. Display retained drafts and publish only from an explicit page action. Pause/remove
stops future triggers; running Jobs have separate stop controls. Resume needs fresh Host review and
starts at the next future occurrence. `assets/isolated-weekly-report` is the complete reference flow.
Read the canonical contract for limits, daylight-saving rules and version/source/policy revalidation.

### Retain and resume observation

On Nooki 0.41+, format-2 `agents`, `conversations`, `jobs` and `services` subscriptions provide
`(snapshot, { cursor, sequence, reset })` and accept `{ after: savedCursor }` as the fourth argument.
Save the cursor with the run ID; render each delivery as a complete snapshot. `reset: true` means
fresh state replaces unavailable intermediate history. Reads reconnect automatically after transient
errors; they never start/retry execution. Await cursor persistence in the listener, unsubscribe on
page disposal, and keep new execution an explicit action. See Chat notes 1.1 for the complete flow.

### Convert an installed legacy package

Use `--template isolated-checkpoint` for a complete migration/retry example. On Nooki 0.43+, a
format-2 manifest may declare `legacyMigration: { fromVersion, entry }` for one exact installed
external v1 version with the same package ID. Increase the package version and declare `storage`.
Migration receives a staged copy and `fromVersion: 0`; preserve unknown private values and historical
references. It has only storage access. Source/replacement consent is required before the old data
is copied. The original browser data and old code remain for recovery; old task attempts do not
resume under new code. Never declare arbitrary old versions compatible without defining their data
conversion. Read the contract's legacy conversion section before implementing it.
