# Capability Contract

This package is the stable type boundary between Capability Packages and the Nooki. A capability depends on the Manifest, Host, storage, and page-entry types defined here, without depending on shell pages or the Tauri implementation.

## Shipped contract and portable verification

The exported `kit.json` records the target Nooki and kit versions. Legacy archives retain their existing Host contract. Format 2
supports independent pages with environment, private storage, reviewed Library selection and document
read/publication/open, scoped task creation/read/draft-edit/selection/attachment/delegation, reviewed chat handoff and Codex
Agent bindings, immediate commands, checkpointed Jobs and explicitly approved continuing services
on the qualified macOS runtime. Document grant listing and package-scoped activity are available since 0.34.0;
broader installed and lifecycle acceptance is deferred to the final consolidated pass.

### Reviewed legacy conversion (Nooki 0.43.0+)

A format-2 package can declare `legacyMigration: { fromVersion: '1.0.0', entry: 'migrate.js' }` for
an installed external v1 package with the same ID and exact old version. Require `storage` and
`minPlatformVersion: '0.43.0'` or later, and increase the package version. This is distinct from
numeric data-version `migrations`. Unknown versions, bundled-only packages and uninstalled legacy
stores are not silently adopted. Fresh installs skip the legacy migration.

The Host review explains the conversion and requires source/replacement/permission approval. Only
then does the Host stop the old package, copy its browser-private JSON into staging and invoke
`migrate({ storage, fromVersion: 0, toVersion })` in the existing storage-only migration runtime.
Zero identifies legacy input; active format-2 data versions remain positive. The original browser
values stay intact. Invalid JSON or isolated storage limits reject the copy before activation.
Migration failure preserves the old code/data; successful conversion retains a digest-checked old
payload for reviewed rollback. New isolated edits are not merged back into the legacy browser store.

Old tasks and published documents retain their IDs and original versions. Existing attempts are not
restarted or rebound to new code. A package migration has no special access to shared documents,
other stores or Agent execution. [Checkpoint demo 2.0](../../examples/checkpoint-demo/README.md)
demonstrates explicit retry and publication after a same-ID legacy upgrade. The migration inventory
and recovery guide are in `docs/capability-legacy-migration.md`; v1 has no retirement date.

### Create an independent project (kit 0.40.0+, Nooki 0.42.0)

From the exported Skill directory:

```sh
node scripts/create-capability.mjs --list
node scripts/create-capability.mjs ../my-package org.example.notes
node scripts/create-capability.mjs ../my-command org.example.command --template isolated-text
```

The default is a format-2 page. Templates also cover Library notes, reviewed Codex work, chat replies,
background/dependent Jobs and weekly drafts. Each copied project contains its contract, checker,
packer and preview; it needs no Nooki checkout. `npm install`, `npm run dev`, `npm run check` and
`npm run pack` work in that directory. Preview only simulates private storage and appearance; page-free
templates show instructions rather than inventing a runtime page. Desktop effects remain unavailable.
Use `--template legacy` explicitly when maintaining a trusted shared-runtime React package.
Existing destinations are never overwritten or merged.

`src/compatibility.json` is the shared format-2 Host API, permission minimum-version and required-service
contract used by the native installer and portable packer. Kit assembly checks it against the archive
schema, public permission types and actual SDK service surface and validates each offered template.
The exported `references/compatibility.md` is generated from that same data. Runtime/entry-shape rules
still enforce schema limits, migrations, control schemas and command-to-Job references. Format-2
versions use numeric `major.minor.patch` consistently; legacy version parsing remains unchanged.
The installed Skill update path preserves user edits and unrelated files instead of overwriting them.

### Page-managed Jobs (0.37.0)

Declare `jobs` in required services and use `host.jobs.start(job, input, { idempotencyKey })`
from a package page. The Host validates the declared Job and its input schema, binds the
request to the current installation/restore context, and records it through the existing
task runner before executing code. Reuse the exact key/input after a lost reply; it returns
the retained execution rather than starting it again. Input and Job result each have a 32 KiB
JSON limit. Effectful Host calls inside the Job still require their ordinary permissions and
Host reviews. Job management does not grant document, task-board or Agent access.

`list({ limit?, after? })` returns owned execution history (1–100, default 25); `get(id)`
returns progress, attempt and retained result/error without internal checkpoints. `subscribe`
polls current snapshots, delivers changed values and stops at a terminal state; after reconnect
fetch a fresh snapshot. This is snapshot observation, not an ordered event replay API.
Closing a page unsubscribes by destroying its runtime; accepted Jobs continue independently.

`cancel(id, attempt)` targets only the observed attempt. `retry(id, attempt)` explicitly
restarts a failed, cancelled or interrupted Job, reusing completed checkpoints. Repeating that
retry cannot create a third attempt. Do not change input or automatically retry uncertain work.
An app restart leaves Jobs interrupted unless their existing Host adapter supports recovery.
Installation generation changes and restores retain history but set `controllable: false` for
older page-created Jobs. Command-started Jobs are observable here; their controls remain in the
Host execution UI. Finite Job callers can manage dependent children as described below; immediate
commands and continuing services must use a declared finite Job entry instead of this surface.

See [Note bundles](../../examples/isolated-job-notes/README.md) for an installable page that
collects approved Library notes, stores the pending request, observes work after reopening and
offers explicit cancellation/retry. A rejected or stale pending request can be discarded only
through the example's explicit action after checking history; this does not cancel accepted work.

### Dependent Jobs (0.38.0)

A finite Job can use the same `host.jobs` operations for its own direct children. The Host derives
`parentExecutionId` and the inherited command effect from the active runtime; these are not request
fields. A read/draft command's child keeps that effect ceiling. Every effect checks the complete
active ancestry and the installation/restore scope; cancelled ancestors cannot be revived by a
stale renderer write. Job contexts receive their Host-issued `executionId` (including attempt).

A child's start key is scoped to the logical parent Job and installation, so a new parent attempt
finds its existing child/result instead of silently executing another copy. A failed/interrupted/
cancelled child needs explicit `retry`. That operation reconciles the old attempt before binding
its new attempt to the current live parent; it never reparents live work. A completed child stays
completed. Checkpoint the child's final result in the parent so retries after publication failures
reuse it. Do not repeatedly retry a child inside the same parent attempt.

Cancelling a parent revokes the complete descendant tree before acknowledging cancellation. Normal
completion/failure also stops unfinished children. A pending remote Agent cancellation remains
visible and prevents retries until reconciled; local cancellation does not prove remote termination.
A child cannot be retried independently after its parent ends. The Host task view links the parent
and directs the user to retry it. Package pages can observe all owned history, while finite Job
callers can only observe/control their own direct logical children. Existing runtime-count and
one-active-run-per-Job limits still apply; ancestry validation is bounded to eight Job records.

The canonical types include the current document references, selected snapshots, publications and
conversation attachment inputs and reviewed chat handoff. Reviewed observable Agent runs are available through the bindings below. `ai.invoke` is the existing model gateway, not an agent-run handle.

`agents.run` is a separate execution permission, declared since 0.12.0. The public Agent
bindings below require Nooki 0.13.0+ (cancellation state requires 0.14.0+). Prepared Nooki 0.15.0
Apple Silicon builds include the dedicated Codex component and reuse Codex file login. Check
`listAvailable()` at runtime: missing components/login or unsupported native configuration return
an empty list, and new execution fails with `UNSUPPORTED_SERVICE`. Authenticated/installed acceptance
and the complete meeting workflow remain in development. There is no ordinary chat, `ai.invoke`, or
synthetic-success fallback.

| Surface | Desktop Nooki | Portable `preview/host.ts` |
|---|---|---|
| Environment snapshot/subscription | Host language/theme | Controlled in-memory simulation |
| `storage` | Package-private persistent JSON, permission checked | Empty per instance; JSON copies and permission checks; resets on reload |
| Jobs, document grants/publication/open, activity writes, AI and Codex sources | Existing scoped Host operations | Explicit unavailable error; no empty-success responses |
| `library.requestSelection` | Host-owned document/file picker for isolated packages; explicit selection or dismissal | `UNSUPPORTED_SERVICE`; no simulated grants |
| Isolated `board.list` / `get` / `update` | Own or explicitly selected task summaries and revision-checked draft edits (0.36.0+) | Not exported by the legacy preview |
| `board.create` | Permission-checked durable draft creation with an idempotency key | `UNSUPPORTED_SERVICE`; no simulated success |
| `board.attachDelivery` | Retain authorized documents on an exact selected task revision, with idempotent replay | `UNSUPPORTED_SERVICE`; no simulated write |
| `board.requestSelection` | Host-owned approval of exact task revisions for attachment | `UNSUPPORTED_SERVICE`; no simulated approval |
| `board.requestDelegation` | Host-reviewed independent Codex Goal with retained task inputs and a replay receipt | `UNSUPPORTED_SERVICE`; no simulated approval |
| `conversations.handoff` | Host-reviewed retained draft, explicit adoption/send in native chat | `UNSUPPORTED_SERVICE`; no simulated approval |
| `agents` | Reviewed execution bindings and scoped retained snapshots; availability requires an enabled native component | Empty available list; all execution/observation methods return `UNSUPPORTED_SERVICE` |
| Isolated `artifacts` / `services` | Retained binary publication, selected revision reads, reviewed continuing services | Not exported by the legacy preview |
| Board update, other chat operations, scheduling | Not exported yet | Not exported |

### Archive format 2: static inspection and packaging (Nooki 0.19.0+)

The canonical [JSON Schema](src/archive-v2.schema.json) and `ArchiveManifestV2` describe the archive.
The four versions are independent: `version` identifies the package release, `formatVersion: 2`
identifies the archive layout, `hostApi` is the minimum compatible Host API version (currently
`1.0.0`, same major and no newer than the Host), and positive integer `dataVersion` identifies the
private-data schema. `minPlatformVersion` remains the minimum app requirement. Format 2 must not
be evaluated by the legacy loader. Nooki 0.19.0 inspected these archives without activation. Nooki 0.20.0 exposes page activation only
on the qualified runtime; unsupported systems report `activationAvailable: false` without a legacy
fallback. Nooki 0.25.0 adds same-schema updates; 0.30.0 adds isolated migration and compatible rollback.

`entries` contains one or more nonempty maps: `pages`, `commands`, `jobs`, or `services`. Map keys
are stable entry IDs. A page is optional; immediate commands need no fake page or Job, and services
are not represented as Jobs. Each entry names a built `.js` file; pages may also name `.css` and a
parameter schema. Commands declare title, description, input/output schemas, effect, confirmation and
`execution: "immediate"` or `execution: "job"` with a declared `job` ID. Jobs/services declare their
input/output schemas. All metadata is readable without importing these files. Entry schemas use
JSON Schema 2020-12, local references only, at most 16 KiB each.

`requiredServices` currently recognizes `environment`, `storage`, `library`, `documents`, `board`,
`conversations`, `agents`, `services`, `artifacts`, `page` and `navigation` for the isolated SDK;
other required services fail inspection. Unknown optional services can be declared for future fallback;
declaring an optional service does not make it available.
Permission declarations remain necessary; required storage also needs `storage` permission.

`assets` maps package-relative paths under `assets/` to validated passive MIME types: PNG/JPEG/WebP/GIF,
WAV/MP3/OGG, WOFF2, JSON/text, and PPTX templates. Assets remain separate binary files. Only declared
entry/style files, declared assets and `manifest.json` belong in the ZIP. Native inspection rejects
links/special files, unsafe paths, case-colliding or duplicate names, missing/extra files and wrong
extensions/types. No native executable or install hook is supported. Content-type declarations do
not claim a media decoder has accepted a file; actual media use is checked by its consuming service.

Limits: 32 MiB compressed, 64 MiB expanded, 16 MiB per file, 256 files and 64 KiB manifest. Native
inspection reserves the advertised expansion before decompression and allows one format-2 inspection
at a time. Its result contains archive/file digests, media types and byte counts, never executable
source or binary payloads in the main renderer. Legacy archives retain their 12 MiB limit.

To package already-built entries using the exported kit:

```sh
node scripts/check.mjs
node scripts/package-capability.mjs . dist
```

The format-2 packer validates the canonical schema and copies only the declared files without
importing code. It does not compile JSX/TypeScript. Nooki supplies the isolated page bootstrap.
A minimal headless manifest:

```json
{
  "formatVersion": 2,
  "id": "example.quick", "name": "Quick", "version": "1.0.0",
  "hostApi": "1.0.0", "dataVersion": 1, "minPlatformVersion": "0.19.0",
  "permissions": [], "requiredServices": ["environment"], "optionalServices": [],
  "entries": { "commands": { "roll": {
    "entry": "roll.js", "title": "Roll", "description": "Return a number",
    "inputSchema": { "type": "object" }, "outputSchema": { "type": "integer" },
    "effect": "read", "confirmation": "never", "execution": "immediate"
  } } },
  "assets": {}
}
```

### Independent pages (Nooki 0.20.0+)

Each declared page exports `mount({ root, host, parameters })`. `root` belongs to the independent
view; `host` implements `IsolatedCapabilityHost`, currently environment snapshot/subscription,
private JSON storage and the document operations below. Pages receive `{}` parameters in this increment; a schema requiring other
parameters is rejected before execution until parameterized navigation is connected.

```js
export async function mount({ root, host }) {
  const value = await host.storage.get('count') ?? 0
  root.textContent = String(value)
}
```

Native identity binds the view to the installed archive digest, version and activation generation.
RPC bodies cannot specify another owner, and native application/core/plugin commands are not routed
through the package receiver. Disabling/removing a package revokes access and closes its view. Leaving
or stopping a page destroys that view; reopening creates another view with the same private saved
values. Host reload also destroys old page views. A missing heartbeat is reported as unresponsive;
the Host's Stop control does not depend on the package event loop. Unmount does not cancel Jobs.

Private values support 256 KiB via bounded chunks. Each store caps at 16 MiB/256 values; the profile
caps at 64 MiB/1024 retained-and-staged files/16 stores. Replacement includes retained and staging
bytes. Writes use a synchronized temporary file and rename. Private JSON is included in user-data
backup; restoration invalidates existing runtime access. Stopping a page discards an uncommitted
write. Unknown commit outcomes are surfaced rather than automatically replayed.

The selected runtime is macOS 15.6.1 (24G90), arm64, WebKit 20621.3.11.11.3, Tauri 2.12.5 and Wry
0.57.1. Engine controls are checked before view creation. A changed/unavailable combination cannot
execute new-format packages. Each view has a separate nonpersistent WebKit store, deny-by-default
native receiver and restricted resource routes. This is the current development qualification, not
a claim of completed K4/platform/fault acceptance. The complete installed-app matrix remains pending.

Use the [counter example](../../examples/isolated-counter/README.md) as the minimal page caller.
Its package files can be built in an independently exported kit without Nooki source imports.

### Isolated Library selection and publication (Nooki 0.21.0+)

Declare `documents.read-selected` for `host.library.requestSelection` and
`host.documents.readSelected`. Selection uses the existing Host picker: the native package view is
hidden before review and restored after confirmation or dismissal. Identity, selected IDs and the
grant commit belong to the Host; the package cannot confirm its own request. One pending selection
per view expires after 15 minutes. Only Markdown documents are supported, with up to 50 selections
and the existing 8 MB total snapshot bound. Returned metadata contains no document content.

Read the selected snapshot with `readSelected(grant.id, documentId)`; content supports the existing
2 MB document limit through bounded transfers. Reads recheck native installation/restore authority
and grant revocation. Selected references may be passed unchanged to `await documents.open(ref)`.
Own published documents can also be opened; arbitrary foreign document IDs cannot be opened through
this adapter. The Host consumes canonical navigation and opens its Library view.

Declare `documents.publish` for `await host.documents.publish(document)`. The adapter uses the existing
Library publication/version owner and bounded UTF-8 transfers. Since 0.34.0, an optional
`activity: { type, title, key? }` records a publication fact with a Host-assigned source and document
target. This does not require `activity.write`. Declare `activity` in required services and a minimum
platform version of 0.34.0 when depending on this behavior. Document publication and the activity
write are separate durable effects: if the second fails, the call rejects but the document remains.
Retry the same document/key to repair the fact without another document. No uncertain effect is
replayed automatically. Uncommitted transfers disappear with the view; published documents are Host-owned.

`await host.documents.listGrants()` lists this installation's current, unrevoked document grants
without content. It requires `documents.read-selected`; every subsequent read rechecks authority.
On 0.34.0+, declare `activity.read` for `await host.activity.list({ limit?, before? })`, returning
`{ events, nextCursor }`. Limits are 1–100 (default 50); pass the returned cursor as `before`.
Only this package's facts are returned, newest first. Stable keys update a fact, so pagination is a
live view, not a snapshot. `activity.write` permits independent facts with `type`, `title`, optional
`key`, `target`, `payload`, and `sensitivity`. The Host assigns source, time, ID and parent task.
Targets must be own published documents or unchanged, currently approved selected references.
Read/draft command contexts cannot write facts. Inputs are at most 16 KiB; titles/types are at most
240/120 characters. History is bounded at 10,000 facts / 16 MiB and reports capacity errors rather
than evicting records. Shared facts survive package removal and participate in user-data backup.
The main Host imports existing browser history by ID without replacing newer native facts and shows
recent facts under Capability activity. The original browser copy remains available for migration.

Use the artifact APIs below for retained binary files. Never use the legacy bridge as a fallback.

The [Library notes example](../../examples/isolated-notes/README.md), exported as `assets/isolated-notes`,
demonstrates selection → approved read → editing → publication → opening the retained note without
any Agent or network calls. Its unpublished editor contents are page-local.

### Isolated work, chat and Codex (Nooki 0.22.0+)

`IsolatedCapabilityHost` now exposes the same public `board`, `conversations` and `agents` interfaces
described below. The native receiver chooses the caller identity and fixed operation. It binds
installation generation and restore scope before issuing authority or preparing review. It does not
forward arbitrary native commands or expose native review/execution handles to the package.

- `board.create` and `board.attachDelivery` reuse the existing task writer, selected snapshots and
  durable idempotency receipts. A todo or attachment does not start an Agent.
- `board.requestSelection`, `board.requestDelegation`, `conversations.handoff` and `agents.start`
  use the existing Host dialogs. Package views are hidden during approval and global Host questions.
  Only the main Host can select a destination, confirm execution, approve task access or delegate.
- `agents.listAvailable/get/subscribe/cancel` use the dedicated native Codex owner and retained run
  journal. Empty availability and unavailable execution remain explicit. Questions are answered in
  the Host; native session/policy/credential details never enter the package. Cancellation returns
  observed state. Reopening can observe the same run without submitting another request.
- Save exact input and an idempotency key before mutations. Repeating `agents.start` reconciles the
  same intent; only an existing unsubmitted approval may proceed to submission. Claimed runs are
  observed, never submitted again. Unknown effects are not automatically replayed by the transport.

Service results use a per-view transfer bounded to 12 MB of serialized JSON (including structured
result escaping), with 16 KiB chunks. The SDK serializes transfers and deeply freezes returned values.
Only one service review is pending per view. Pending review and board invocation leases are released
when the view is removed; stopping a page does not cancel already approved Agent or delegated work.
Independent delegated tasks retain their inputs and survive package removal.

The [Notes and follow-up example](../../examples/isolated-work/README.md), exported as
`assets/isolated-work`, connects selected documents, reviewed structured Codex notes, saved edits,
Library publication, sourced todos, selected delivery attachment, independent delegation and chat
drafts. Its durable intent survives reopening and uncertain replies. Installed/authenticated Codex
and the complete lifecycle/platform matrix remain consolidated acceptance work.

### Independent task execution (Nooki 0.18.0+)

Declare `board.request-delegation` and call:

```ts
const result = await host.board.requestDelegation(
  { item: createdTodo, sourceRunId: completedRun.id },
  { idempotencyKey: 'meeting-follow-up' },
)
if (result.status === 'delegated') retainReceipt(result.receipt)
```

`item` is the exact `{ id, revision }` returned by `board.create`. To propose another unstarted
todo, use a current `board.requestSelection` attachment grant and include its `grantId`; this only
identifies a task eligible for a new Host review and grants no execution authority. Existing runs,
archived tasks and already-delegated todos are not targets. Optional `sourceRunId` must identify
terminal, non-restored work from this installation; it is provenance, never a live-run transfer.

Nooki shows the task text, frozen document bodies and retained deliveries. Only the user's separate
confirmation queues a native Codex Goal in an independent task workspace with network access,
workspace/output writes and native on-request approvals. The existing task worker owns execution.
The response is `{ status: 'delegated', receipt: { receiptId, taskId, engine: 'codex' } }`, or
`{ status: 'dismissed' }`. A queued receipt is not successful task completion. Open the task board
to observe, answer or stop it. The queue's pause state and existing active task still apply.

Persist exact input/key before submission. Unknown outcomes retry unchanged, including after reopening;
a committed receipt never queues a second execution. Task edits or revoked selection before confirmation
require a fresh review. The commit serializes with package removal; after commitment, task inputs and
approved attachment IDs remain Host-owned. Later package removal or original-document deletion cannot
remove those retained inputs. Later attachments do not silently enter this execution. No package code,
private data directory or live package Agent is required by the independent worker.

### Reviewed Agent runs (bindings in Nooki 0.13.0+)

Declare `agents.run`, require `minPlatformVersion: "0.13.0"`, and check
`await host.agents.listAvailable()` before offering execution. Only Codex is in scope. Save the exact
intent and idempotency key in package storage **before** starting, then save the returned run ID:

```ts
const started = await host.agents.start(
  { agentId: 'codex', instructions: 'Summarize this meeting.', sources: selectedReferences },
  { idempotencyKey: savedIntentKey },
)
if (started.status === 'started') {
  await host.storage.set('meeting-run-id', started.run.id)
  const unsubscribe = host.agents.subscribe(started.run.id, run => {
    // Render run.status; completed results contain run.result.text.
    // Save to the Library through documents.publish only on the user's save action.
  }, error => {
    // Keep the same run reference when observation is unavailable.
    console.error(error.code)
  })
  // Call unsubscribe when leaving the view; this does not cancel native work.
}
```

Nooki displays the instructions, selected source versions and optional `outputSchema` in a Host-owned
review. Packages cannot supply approvals, policies, credentials, source bodies or native session IDs.
Sources must be unchanged active Library selection references (up to 50); declare
`documents.read-selected` when requesting them. Instructions allow up to 20,000 characters, the
optional schema is an object of at most 16,384 UTF-8 bytes, and the entire serialized request must fit
63 KiB. Returned text is bounded to 1 MB. Binary artifacts remain pending implementation.

Nooki 0.17.0 validates `outputSchema` before review and the final JSON answer before retaining a
successful result. Schemas use JSON Schema 2020-12 (omit `$schema` or name that dialect explicitly),
with embedded references only. HTTP/file retrieval is disabled and unresolved references are rejected.
Regular expressions use the linear-time engine; unsupported look-around/backreferences and unknown
formats are rejected. The model provider may impose further schema restrictions. The Host uses the
pinned [jsonschema validator](https://docs.rs/jsonschema/0.63.2/jsonschema/) with default resolver
features disabled and offline validation.

A completed structured run has `{ text, data }`: `text` is the final JSON answer and `data` is the
validated JSON value, copied and deeply frozen by the SDK. Progress/commentary is excluded from the
final answer. With no schema, the existing `{ text }` shape is unchanged. Invalid JSON, schema mismatch,
empty or oversized final output becomes terminal `failed` with `error.code: 'INVALID_RESULT'`; it
has no successful result and is never automatically resubmitted. Retained data survives reopen;
older text-only history remains readable without retroactive conversion.

`start` returns `{ status: 'dismissed' }` when the review is closed, or
`{ status: 'started', run }` for the retained run. Closing after an uncertain confirmation does not
prove that nothing started: retain the same key/input and reconcile it unchanged. A repeated start
returns the same run; pending work is observed, never resubmitted. `get(id)` and
`subscribe(id, listener, onError)` return fresh scoped snapshots with `id`, `agentId`, `status`,
`restored`, and `result`. Status is `approved`, `running`, `unknown`, `completed`, `failed`, or
`cancelled`; only `completed` has `{ text }` (and validated `data` when a schema was requested). Private correlation and native identifiers are omitted.
Subscriptions are serial, poll at one second after each read, stop on terminal/restored state or
revoked authority, and release callbacks on disposal. They never start work.

Nooki 0.16.0 adds optional `progress: { text, awaitingInput }` to active snapshots. `text` contains
up to 2,000 Unicode characters of the latest public assistant message. It is not a completion result
or raw reasoning/tool output. `awaitingInput` points the user to Nooki's global question notice. The
Host offers choices/free text, postpone, and stop; package code has no answer or approval method.
Only an attached, current native question can receive an answer. Answer retries are not automatic,
and cancellation, revoked sources/installation, terminal runs or stale handles reject late answers.
Unsupported approval requests offer stopping the run; they cannot expand its approved policy.
Transient questions/progress are rebuilt from the bound native owner, not imported as authority.

`cancel(id)` requests interruption and returns the observed snapshot. `running` or `unknown` is not
proof of cancellation. Imported history is marked `restored` and cannot control execution. Terminal
results can be read without a currently available component.
Preview advertises no available Agent and rejects start/get/subscribe/cancel explicitly.

### Reviewed conversation handoff (Nooki 0.11.0+)

Declare `conversations.handoff` and `minPlatformVersion: "0.11.0"` or newer. The receipt-persistence
example also needs `storage`. Call:

```ts
const result = await host.conversations.handoff(
  { title: 'Review notes', text: 'Please review the selected notes.', sources: selectedReferences },
  { idempotencyKey: savedIntentKey },
)
if (result.status === 'handedOff') {
  // Persist the receipt as metadata; it is not a conversation read or send grant.
  await host.storage.set('handoff-receipt', result.receipt)
}
```

`sources` defaults to an empty list. Each supplied reference must be unchanged from an active
Library selection (`kind`, `documentId`, `title`, `grantId`, `revision`); declare
`documents.read-selected` to obtain that selection. Arbitrary IDs, source bodies and package-chosen
conversation targets are rejected. Nooki shows the package, full draft and selected source versions;
the user chooses a new or existing ordinary conversation. Task execution conversations are excluded.

A successful result is `{ status: 'handedOff', receipt: { draftId, target } }`; cancellation returns
`{ status: 'dismissed' }`. The receipt's target is `{ kind: 'new' }` or
`{ kind: 'conversation', id }`. Nooki retains the draft and exact source text as user-owned work.
Opening previews it separately from the composer. Adopting appends text and retained sources;
only the user's explicit send starts a turn. Existing unsent text remains intact. Saved offers survive restart and producer removal. If an existing
target disappears, opening fails visibly without substituting a new conversation.

Persist one exact input/key per intent. Unknown outcomes must be retried unchanged. The first
commit attempt freezes the user-selected target; changing it requires cancelling and reviewing
again. A committed replay returns the original receipt without recapturing revoked sources or
navigating again. Dismissal/disposal does not undo an offer already saved before a lost reply.
A receipt cannot open/read history, send a turn, or authorize a different capability.

Limits: title 120 characters, text 20,000 characters, at most 50 selected references and a 63 KiB
client envelope. Native retained storage is bounded to 256 offers/8 MB content/12 MB encoded data;
capacity failures retain existing offers. Preview rejects this operation with `UNSUPPORTED_SERVICE`.

Legacy packages require a Page; jobs and job-backed commands are optional. `widget` has never had a
supported package loader and is no longer advertised by the public type. The legacy `activity.read`
permission remains recognized for compatibility, but it exposes no public read method. This kit
does not add page-free packages or the future archive/API/data-version negotiation.

Use the same deterministic preview Host for local tests, without importing Nooki's source:

```ts
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createPreviewHost } from './host.ts'

test('save a note', async () => {
  const { host } = createPreviewHost({
    id: 'org.example.notes', name: 'Notes', version: '1.0.0',
    minPlatformVersion: '0.3.2', entrypoints: ['page'], permissions: ['storage'],
  })
  await host.storage.set('note', 'Synthetic text')
  assert.equal(await host.storage.get('note'), 'Synthetic text')
  await assert.rejects(host.documents.listGrants(), /requires desktop Nooki/)
})
```

Save this as `preview/storage.test.mjs` and run `node --test preview/storage.test.mjs` with Node
22.22.3 (the verified runtime). Keeping this JavaScript test under `preview/` avoids adding Node
types or Node imports to the browser package's typecheck and import-boundary checks.
Every Host instance begins empty; the preview reads neither browser storage nor native credentials.
Use `setEnvironment` returned alongside `host` to exercise language/theme changes. This harness tests
package UI and storage logic only. It does not simulate grants, Jobs, agents, durability, cancellation
or native isolation. Test those using the actual archive in an isolated desktop profile.

From the scaffolded project, run `npm install`, `npm run check`, and `npm run pack`. Packaging also
requires Python 3 for ZIP creation. The resulting archive contains the manifest, bundled entry and
scoped styles; preview tools stay in the source project. Preview data no longer persists in browser
storage: copy any useful test text before upgrading an older starter. Desktop package data is unaffected.

## Create a task-board draft

Declare `board.create` in `permissions` and require `minPlatformVersion: "0.4.0"` or newer.
Installation shows this permission and requires the user's consent. Call only the public Host:

```ts
const item = await host.board.create(
  { title: 'Review meeting actions', description: 'Check the next steps with the team.' },
  { idempotencyKey: 'meeting-2026-11-20-review' },
)
// item: { id: string, revision: number }
```

Choose a stable key for one user intent and retain the key/input before submitting. Reuse them after
an uncertain reply or an explicit retry; generating a new key may create a second item. A successful
request creates a `todo` card with native package/version provenance and a native-assigned revision. It does not start
an agent, delegate a Goal or accept a delivery. The user controls those later actions in Nooki.

Same package/operation/key and normalized input return the original reference, including after
restart with fresh authorization or after the user deletes the card. Reusing a key with different
input returns `CONFLICT`. Omitted description and sources normalize to `""` and `[]`; text whitespace
is preserved. The receipt's original revision does not change when the user later edits the card.
Receipts have no automatic expiry; at capacity, new intents fail while existing receipts remain
replayable. User-requested restoration of an older backup rolls back board state and receipts.

Starting with Nooki 0.7.0, every task has an opaque positive safe-integer revision, including ordinary
user drafts and native Goals. Compare revisions for equality; do not assume a new task starts at 1
or that successive edits increment its revision by exactly one. Changed and new tasks draw from one
persisted board sequence; unchanged tasks retain their revisions, and deleting/recreating an ID does
not reuse its previous revision. Renderer-supplied revisions are not authoritative. Legacy boards
receive deterministic revisions on read without a disk rewrite, persisted on their next save.
Backup restore is an explicit rollback boundary; it invalidates capability authority and may restore
an older sequence. Restore-induced Goal changes receive new revisions within the restored board.
An idempotent create replay still returns its original reference, not the task's current revision.

| Input or retention boundary | Limit |
|---|---|
| Title | Nonblank, at most 120 Unicode scalar values |
| Description | At most 20,000 Unicode scalar values |
| Key | Nonempty, at most 128 UTF-8 bytes, no control characters |
| Public input/key envelope | At most 63 KiB serialized UTF-8; native envelope at most 64 KiB |
| Sources | Up to 50 unique selected-document references; at most 8,000,000 UTF-8 bytes of combined snapshot bodies |
| Receipts | At most 256 per package, 1,024 per profile and 1 MiB serialized ledger |

Requests reject unknown fields, including owner, capability ID, authorization and execution state.
`IdempotencyOptions`, `BoardCreateInput`, `BoardItemReference`, `HostErrorCode` and `HostServiceError`
are exported canonical types. Board failures are `Error` objects with a stable `.code`:

| Code | Package behavior |
|---|---|
| `INVALID_INPUT` | Correct the input before resubmission |
| `PERMISSION_DENIED` | Stop; installation, permission or invocation is no longer authorized |
| `UNSUPPORTED_SERVICE` | Explain the unavailable operation; preview cannot create real items |
| `CONFLICT` | Refresh/reconcile state; do not silently change the key to bypass a conflicting intent |
| `RESOURCE_LIMIT` | Explain the capacity limit; existing receipts remain available |
| `RESOURCE_BUSY` / `RESOURCE_UNAVAILABLE` | Allow an explicit retry using the same key and input |
| `OUTCOME_UNKNOWN` | The item may exist; retry only with the same key and input |
| `CANCELLED` | This Host's page/job lifetime has ended; stop using it |

The host acquires one native invocation lazily per page/job, shares it across concurrent creates,
and releases it when the page unmounts or the job ends/cancels. Late grant completion after disposal
is released without submitting a create. Cancellation cannot undo a mutation already admitted at
the native commit boundary; reconcile that outcome with the same key. A package must not cache a
Host across page lifetimes or inspect native handles. Declaring permission does not expose board
listing or grant execution authority. Preview always refuses `board.create` and touches no board.

The legacy controller runs in the trusted main WebView. Native effects recheck caller label,
installation generation and permission, but legacy packages share the main JavaScript realm and
can bypass its module boundaries if malicious. This API is not hostile-package isolation; isolated
runtime enforcement remains separate work. Do not import Tauri or host controller modules.

### Select existing tasks (Nooki 0.8.0)

Declare `board.attach-delivery` and `minPlatformVersion: "0.8.0"` or newer. The Host presents a
picker naming the package, purpose and attach-only operation; only the user chooses tasks.

```ts
const selection = await host.board.requestSelection({
  purpose: 'Attach the reviewed meeting notes',
  operations: ['attachDelivery'],
  limit: 1,
})
if (selection.status === 'selected') {
  const { id: grantId, items } = selection.grant
  // Preserve these exact references. They contain id, revision and title, not task bodies.
}
```

`purpose` is required (1–1,000 Unicode characters after rejecting blank text); `limit` defaults to
one and may be 1–50. Only `['attachDelivery']` is supported. Other operations fail explicitly.
Dismissal returns `{status: 'dismissed'}` and no grant. The metadata result identifies this package
and version, purpose, operation, approval time and exact selected item revisions. It provides no
full-board read, task content, delegation or acceptance authority. Do not infer edit counts from a
revision. A changed task requires a fresh selection, even when its title later becomes identical.

Confirmation retries retain the same approved task versions. A lost issuance reply is cleaned up by
host-owned request correlation; package disposal/lifecycle changes close the picker and prevent late
results. The user can inspect and revoke task grants from **Settings → Access management → Tasks**. Stale,
inactive and revoked grants remain visible; revoking does not delete tasks or retained deliveries.
Restore invalidates earlier task approval even when an archive contains its ledger. Browser preview
always rejects this native service with `UNSUPPORTED_SERVICE`.

## Attach retained document text (Nooki 0.9.0)

Declare `board.attach-delivery` and require `minPlatformVersion: "0.9.0"` or newer when using
`board.attachDelivery`. A selection alone is not an attachment, execution or acceptance. To attach
text from your own published documents also declare `documents.publish`; for selected documents
from any producer declare `documents.read-selected` and preserve their exact active grant references.

```ts
const chosen = await host.board.requestSelection({
  purpose: 'Attach reviewed meeting notes', operations: ['attachDelivery'], limit: 1,
})
if (chosen.status === 'selected') {
  const { id, revision } = chosen.grant.items[0] // Only id/revision belong in the item input.
  const intent = {
    input: {
      grantId: chosen.grant.id, item: { id, revision }, title: 'Reviewed meeting notes',
      documents: [publicationReference(manifest.id, publishedNotes)],
    },
    options: { idempotencyKey: crypto.randomUUID() },
  }
  // Persist the whole intent using declared storage before dispatch when restart recovery is needed.
  const result = await host.board.attachDelivery(intent.input, intent.options)
  // result.item is the committed task version; result.deliveryId identifies the retained delivery.
}
```

The request title is 1–120 Unicode characters after rejecting blank text. Supply 1–50 distinct
`library-document` references (`kind`, `documentId`, `title`, optional `grantId`/`revision`). Task or
conversation snapshot IDs, quote locators, execution/acceptance fields and other request properties
are rejected. A selected reference needs both `grantId` and `revision`; it retains the approved
snapshot. A plain reference must belong to this package and retains the current document at commit.
An optional plain revision is its canonical publication hash, not `updatedAt`. Text retention does
not copy remote images or other passive dependencies; artifact publication is a later service.

The native transaction checks the exact approved task version and live installation/permissions,
then atomically saves retained text, the new task revision and a durable receipt. Existing Agent
delivery and task status remain unchanged. Missing/revoked grants or a changed task reject a new
effect; request a new selection for a new intent. Exact committed replay returns the original
`{item, deliveryId}` without rereading originals or adding another delivery. Revocation can block
new effects while retaining committed metadata. A changed input under the same key conflicts;
an inactive/removed package cannot invoke even a replay.

On `OUTCOME_UNKNOWN` or transport uncertainty, retry the same key **and complete original input**.
Do not replace its selected revision with `result.item.revision`, obtain a fresh grant or generate a
new key for an uncertain old intent. Those actions create different requests. Receipts are retained
at bounded capacity; `RESOURCE_LIMIT` does not discard earlier outcomes. Existing bounds are 64
deliveries per task, 256 across the board, 8 MB serialized retained delivery data, and 256 receipts
per package/1,024 globally. Older completed attachments remain user-owned after source deletion,
revocation or package removal. Explicit task deletion or restoring an older backup may remove them.

Task details show **Attached deliveries** with producer/version/time and expandable retained text.
Viewing a delivery is read-only. External Markdown links and images are shown as text, without
loading live resources. The existing board refresh observes native writes; an attachment response
is not a renderer-side optimistic write. Full independent ZIP/native UI acceptance remains C04c3.

## Create a draft from selected documents

For nonempty sources, require `minPlatformVersion: "0.6.0"` and declare both `board.create` and
`documents.read-selected`. Pass the references returned by the Host picker unchanged; the Host
captures source content and validates authority without requiring the package to read document bodies.

```ts
const selection = await host.library.requestSelection({
  purpose: 'Create a review task using the selected meeting notes.', kinds: ['document'], limit: 5,
})
if (selection.status === 'selected') {
  const intent = {
    input: { title: 'Review meeting notes', sources: selection.grant.documents.map(doc => doc.reference) },
    options: { idempotencyKey: crypto.randomUUID() },
  }
  // This package also declares storage. Persist before the first attempt, then reuse on retry.
  await host.storage.set('pending-review', intent)
  const item = await host.board.create(intent.input, intent.options)
}
```

Each creation source must have exactly `kind`, `documentId`, `title`, `grantId` and `revision`.
Task/conversation `snapshotId`, `locator`, duplicate document IDs and arbitrary current-document
references are not accepted here. Metadata must match the canonical selection, and the grant must
belong to this package's currently authorized installation/version. Missing, foreign, revoked or
stale grants cannot create a new task; aggregate content bounds still apply across multiple grants.

Exact committed retries return only the original item reference and do not reread or reauthorize
the sources. The package must still have current `board.create` authority. Thus a committed retry
can succeed after source revocation, while a new key with that source is denied. Changed source
identity under the same key conflicts; do not replace a saved selection silently to make a retry pass.
Existing user-owned task citations remain readable after source edits, revocation or package removal.
Creation remains todo-only; later delegation is an explicit user action in Nooki. Portable preview
continues to reject creation with `UNSUPPORTED_SERVICE`, including sourced creation.

## Follow the platform language and theme

The platform publishes its current language and theme through `host.environment`. A Capability Package owns its translations and styles and subscribes to environment changes. It must not read the platform's Zustand store, i18next instance, or page DOM.

```tsx
import { useSyncExternalStore } from 'react'
import type { CapabilityPageProps } from '../../packages/capability-contract/src'

export function CapabilityPage({ host }: CapabilityPageProps) {
  const environment = useSyncExternalStore(
    host.environment.subscribe,
    host.environment.getSnapshot,
    host.environment.getSnapshot,
  )

  const copy = messages[environment.language]
  return (
    <main lang={environment.locale} data-theme={environment.theme}>
      <h1>{copy.title}</h1>
    </main>
  )
}
```

`getSnapshot()` returns:

- `language`: `zh` or `en`, used to select the package's own translated copy.
- `locale`: `zh-CN` or `en-US`, used to format dates, numbers, and other locale-sensitive values.
- `theme`: `light` or `dark`, used to select the package theme.

When the platform language or theme changes, `subscribe` immediately notifies every open capability. Capability Packages can use platform CSS tokens such as `--surface`, `--ink`, `--line`, and `--accent` directly instead of duplicating platform theme state.

```css
.capability-page { background: var(--surface); color: var(--ink); color-scheme: light; }
.capability-page[data-theme="dark"] { color-scheme: dark; }
```

For responsive pages, the Host also exposes `--workbench-page-width`, `--workbench-page-gutter`, `--workbench-page-top`, `--workbench-page-bottom`, and `--workbench-reading-width`. Use these CSS tokens with local fallback values to keep package layouts aligned with platform pages. The page entry fills the available content height; editor and reader pages can use a flex column with `height: 100%`, a remaining-space panel, and independently scrollable content. Retain a usable minimum height and a narrow-window fallback. Resizing must not remount the page or reset in-progress edits or tasks.

A Capability Package should also provide a name and description under `locales.zh` and `locales.en` in `manifest.json`. The platform uses these values in the capability catalog, Today entry point, and top bar. If a localized field is missing, the platform falls back to the top-level Manifest `name` or `description`.

## Read today's Codex session source

A Capability that owns Codex session processing can request `codex.sessions.read` and read the current local date partition through the Capability Host:

```ts
const source = await host.codex.sessions.readTodayFiles()
```

The host resolves the system's current local date and returns raw JSONL text from only that date's active and archived session directories. It validates installation state, enablement, and permission, but does not interpret session events. Parsing and any derived behavior remain owned by the Capability Package.

## Publish a document

Capabilities that produce durable documents declare `documents.publish` and submit a Document Publication through the platform-owned Document Gateway:

```ts
await host.documents.publish({
  key: '2026-09-04',
  title: '2026-09-04 Daily review',
  collectionKey: 'daily-reviews',
  collectionName: 'Daily reviews',
  documentDate: '2026-09-04',
  content: '# Daily review',
})
```

`key` and `collectionKey` are lowercase stable identifiers, not paths. The Gateway handles permission checks, assigns the Capability namespace, validates the publication, and passes it to platform persistence and indexing. Reusing the same key for the same date updates the document in place. Disablement and uninstallation block new publications but do not delete published documents.

The Document Gateway is separate from `host.ai`. Nooki never assumes that every model response is a durable document; the Capability decides when a result is ready to publish without knowing how the platform stores or displays it.

## Run a task

Declare `job` in manifest entrypoints and export a `jobs` map of `CapabilityJob` definitions. Pages submit with `host.tasks.start(job, input)`, observe `getSnapshot` / `subscribe`, and can `cancel(id)` or `retry(id)` within their own Capability. The job context provides a cancellation signal, a scoped Host and `step(key, operation)` for persisted checkpoints. Do not keep a separate execution state machine in each page.

Use JSON-serializable data and idempotent sequential steps. Explicit retry reuses completed steps; startup marks unfinished runs interrupted without invoking business code. Package version changes invalidate checkpoint retry. See [INFRASTRUCTURE.md](../../INFRASTRUCTURE.md) for the complete behavior and a working standalone example.

## Expose a conversation command

Jobs are private execution units. To let conversations discover and invoke one safely, also declare `command` in `manifest.entrypoints` and export a `commands` map. Each command names its backing job and supplies user-facing copy, JSON Schema input/output contracts, an effect classification, and a confirmation policy.

```ts
export default {
  manifest,
  Page,
  jobs: { summarize },
  commands: {
    summarize: {
      job: 'summarize',
      title: 'Summarize notes',
      description: 'Create a draft summary from the supplied notes.',
      inputSchema: {
        type: 'object',
        properties: { notes: { type: 'string', minLength: 1 } },
        required: ['notes'],
        additionalProperties: false,
      },
      outputSchema: { type: 'object' },
      effect: 'draft',
      confirmation: 'never',
    },
  },
} satisfies CapabilityModule
```

Use `read` for inspection, `draft` for reversible generated output, `write` for local durable changes, and `external` when data leaves Nooki or an external system changes. `always` asks in the Nooki UI before execution; `when-needed` asks whenever the effect requires it; `never` is only for safe read/draft operations. Nooki always confirms `write` and `external` effects even if a package declares a weaker policy. Nooki validates schemas, enabled state, confirmation, task lifecycle, and results centrally. Agent-specific APIs must not be imported by a Capability.

Packages without `commands` remain compatible but are not callable from conversations. Nooki never exposes every job automatically: adding a command is an explicit public API and safety decision by the package author.

### Accept this turn's attached documents

To support “attach documents and ask in one sentence”, request `documents.read-selected` and set `acceptsConversationSources: true` on the specific command. Keep `conversationSources` **out** of the command's JSON input schema: it is reserved for Nooki, not supplied by the agent. Nooki resolves the current running turn's captured Library snapshots and UTF-8 uploads, shows their titles for confirmation, and injects `input.conversationSources` into the backing job after confirmation. If there is no live matching turn, invocation fails closed. No separate Library grant is needed for these *conversation* attachments; page-based access still uses grants.

```ts
commands: {
  summarize: {
    job: 'summarize', title: 'Summarize attachments', description: 'Draft from this turn’s attachments.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    effect: 'draft', confirmation: 'when-needed', acceptsConversationSources: true,
  },
}
// In the job: input.conversationSources is an array of
// { kind: 'library' | 'upload', title, content, documentDate?, reference? }.
```

Only commands that opt in receive content. This handoff uses the same broker for Codex, Claude Code, pi, and future adapters. A Library source carries its immutable `DocumentReference` for citations; an upload has no Library reference, so label it by filename instead of inventing a link. Keep contents out of summaries/results unless the result genuinely requires them. The broker confirms source sharing even for a `read` or `draft` command.

## Read and edit scoped tasks (isolated packages, 0.36.0+)

Declare `board.read` to use `board.list({ limit?, after? })` and `board.get({ item, grantId? })`.
Listing returns `{ items, nextCursor }`, sorted by task ID, with a 1–100 limit (default 50). It is a
live view. Results contain only package-created tasks and exact current revisions from active read
selections, never the whole board. Each summary includes `id`, `revision`, `title`, `description`,
`status`, `archived`, `editable` and, for selected tasks, `grantId`. Shared document content, attached
outputs and Agent history are not included. `editable` describes the task's draft state; actual
editing additionally requires the update permission and ownership or a current update grant.

Isolated `board.requestSelection` accepts `operations: ['read', 'update', 'attachDelivery']` or any
nonempty subset without duplicates. Each operation needs its matching permission (`board.read`,
`board.update`, `board.attach-delivery`). The Host displays the exact scope and binds selected task
versions. Existing attachment-only grants remain attachment-only. Legacy SDK selection stays limited
to attachments. Grants can be reviewed/revoked in Settings → Access management → Tasks.

`board.update({ item, grantId?, patch: { title?, description? } }, { idempotencyKey })` requires
`board.update`. It edits only unarchived, unstarted non-Goal drafts. Titles are nonempty and at most
120 characters; descriptions at most 20,000. Status, execution, provenance, source references and
acceptance cannot be patched. The expected revision must still match. Update returns the new task
reference; an unchanged patch returns the same revision. Selected grants then become stale if the
content changed: ask the user to select again. Own tasks can be refreshed directly. Read/draft
commands cannot call update.

The Host persists the update and exact-intent receipt in one task-board transaction. Retry with the
same key/input after uncertainty; a changed payload under that key conflicts. Existing committed
replays return the retained result without reapplying the edit, including after restart. Receipts
are bounded at 1,024 globally / 256 per package / 1 MiB and never silently evicted. Task data,
provenance, receipt history and native revision sequence participate in existing backup and stale
whole-board-save protection. Package removal retains tasks.

The [Task notes example](../../examples/isolated-task-editor/README.md) provides create/list/open,
explicit selection, draft editing and a persisted pending request for manual same-intent retry.

## Record a business activity

`host.activity.write({ type, title, key?, target? })` requires `activity.write`. Nooki assigns the source, timestamp and, inside a job, task ID. A stable `key` updates one fact within that Capability rather than appending duplicate rows. `target` is a `DocumentReference`; omit it for job activities that should open their task details. Legacy events remain readable and fall back to their source Capability when no exact target was recorded.

A publication may opt into a document activity with `activity: { type, title, key? }`. This uses the existing `documents.publish` authorization, always targets the successfully published document, and never grants arbitrary activity writes. Publication and activity persistence are separate effects; a failed activity write rejects the publication call, so an idempotent retry repairs it without duplicating the document.

## Request document selection

Declare `documents.read-selected` and require `minPlatformVersion: "0.5.0"` or newer:

```ts
const selection = await host.library.requestSelection({
  purpose: 'Use the selected notes to draft meeting actions.',
  kinds: ['document'],
  mediaTypes: ['text/markdown'], // Optional; unsupported filters are refused.
  limit: 3,
})
if (selection.status === 'selected') {
  const { grant } = selection // Metadata only; no document body in the picker result.
  const source = await host.documents.readSelected(grant.id, grant.documents[0].reference.documentId)
  // Use source.content and retain source.reference for citations.
}
// { status: 'dismissed' } creates no grant and shares no document content.
```

The host displays the installed recipient, version, package-provided purpose, saved document titles
and explicit authorization controls. The package cannot choose the recipient, inspect the list,
read previews or approve on the user's behalf. Selection captures the saved version at confirmation;
unsaved editor drafts are not included. Existing snapshots remain immutable when live documents change.

`LibrarySelectionRequest` and `LibrarySelectionResult` are canonical exported types. Purpose must
contain 1–1,000 Unicode scalar values and cannot be blank; limit is 1–50, default 1. Kinds must be a
nonempty array. Legacy Hosts implement only `document` and `text/markdown`; unsupported kinds or
filters fail explicitly. Isolated Hosts additionally accept `["artifact"]` with exact MIME filters
(see selected file access below); mixed document/file requests are not supported. Unknown fields
return `INVALID_INPUT`. The existing 50-document / 8 MB document grant bounds still apply.

One picker can be open at a time; a competing request returns `RESOURCE_BUSY`. Pages and jobs may
request selection; ending the caller lifetime closes its pending picker and prevents late result
delivery. Disabling, reinstalling or changing the recipient while selection is pending cannot grant
the replacement installation access. Native approval sessions expire after 15 minutes; reopen the
picker to make a fresh selection. Abandoned sessions are reclaimed on the next native selection call.

Confirmation retries retain the first approved IDs and the same private session. The host UI offers
explicit retry after an uncertain native outcome; it never silently captures a different selection.
Cancellation cannot undo a grant already accepted at the native capture boundary. Such a grant stays
visible in Settings → Access management → Documents, even if the caller closed before receiving the result. The user can revoke
future reads there; already delivered content cannot be recalled. Revocation preserves source citations.

Picker failures use the stable `HostServiceError.code` values listed for board operations. The portable
preview always returns `UNSUPPORTED_SERVICE`; a successful stub is not evidence of native sharing.
Legacy packages remain trusted code in the main JavaScript realm; this is a scoped Host workflow,
not hostile-package isolation. Never import Tauri or private selection controllers.

## Read an explicitly selected document

Declare `documents.read-selected` with `minPlatformVersion: "0.3.0"`. The **Nooki Library UI** creates the authorization after the user reviews the selected titles and recipient. CapabilityHost has no direct grant-creation, full-library listing, search, or private cross-Capability storage interface. Nooki 0.5.0 adds the host-owned picker below.

```ts
const grants = await host.documents.listGrants()
const grant = grants.at(-1)
if (grant) {
  const selected = await host.documents.readSelected(
    grant.id,
    grant.documents[0].reference.documentId,
  )
  // selected.content is the authorized snapshot, never an arbitrary live file.
}
```

Grants bind an immutable selection to a Capability ID and version. Nooki's native and browser-development Hosts reject documents outside that grant; the portable kit's preview Host does not implement grants and rejects these calls. Native checks also reject missing permissions, disabled or uninstalled recipients, and version mismatches. A grant contains up to 50 documents and 8 MB of UTF-8 content. The Capability still decides when to call AI and must explain the input scope before generation.

Nooki 0.4.0's native Host additionally binds a grant to the current installation generation. Restart
preserves a valid grant; disabling/re-enabling, updating or reinstalling the recipient requires a new
user selection, even when its version string is unchanged. Older native grants without this binding
remain user-readable citation snapshots but cannot authorize package reads. Native revocation blocks
future reads without deleting the snapshot or erasing content already delivered to the package.
Restoring older user data cannot undo local revocation or reuse a removed snapshot ID for different
content; select again with a new grant ID. A busy or interrupted data restore refuses grant operations
until the data transaction finishes or recovery completes. This native behavior does not make the
shared-realm browser development Host an isolation boundary. Users inspect and revoke
access through **Settings → Access management → Documents**, including grants whose recipient is disabled or removed.

`DocumentReference` carries `kind: "library-document"`, `documentId`, `title`, and optional `grantId`, `snapshotId` and `revision`. A grant ID identifies the retained snapshot. `locator.quote` is reserved for future finer evidence addressing; this release opens the whole source document. `snapshotId` addresses platform-owned conversation evidence independently of capability grants. Use `referenceHref()` and `parseReferenceHref()` from `src/references.ts` for Markdown citations, and `host.documents.open(reference)` to ask Nooki to display a source. Snapshot citations remain readable by the user after the producing or consuming Capability is uninstalled. Do not construct filesystem paths or read another Capability's storage.

Platform Conversations use Codex session APIs directly. Their Library access and task ownership do not add full-library or Codex-session access to CapabilityHost. Existing packages continue to use scoped grants and the platform Model Gateway.

Since Nooki 0.14.0, Agent snapshots include `cancellationRequested`. This records local cancellation
separately from `status`, which continues to describe the observed native outcome. A cancellation
request with a running/unknown status still needs reconciliation; do not publish its result as a
successful Job. A Job-created Host automatically binds Agent starts to that Job's exact attempt;
packages never supply a parent/owner field. Cancelling the Job persistently cancels its children and
blocks retry while any prior child has an uncertain outcome. Page disposal only stops subscriptions.
The native owner observes active sessions without requiring a page subscription and requests
interruption when installation/source authority or parent lifetime ends. Prepared Nooki 0.15.0 macOS builds include startup reconciliation and component activation.
Authentication and installed end-to-end acceptance remain pending.

## Format-2 commands and finite Jobs

The static command catalog is available to chat without importing package code. Immediate commands
export `run(input, { host, signal })` from their declared entry; `execution: "job"` commands dispatch
the named `entries.jobs` entry, whose `run` also receives `step(key, operation)`. There is no Page
requirement. Input/output schemas are validated by the native runtime; command schemas also apply
at the broker. Format-2 schemas use Draft 2020-12.

Immediate replies are `{ ok: true, action: "invoke", kind: "immediate", invocationId,
status: "completed", result }` with no Task ID. Job replies are `{ ok: true, action: "invoke",
kind: "job", invocationId, taskId, status: "running" }`; the chat card follows the Host execution
record and links to progress, result, cancellation and retry. Legacy Job commands retain their
existing completed response and checkpoint/retry behavior. The Host persists invocation intent
before dispatch and the final immediate result after completion. An interrupted/unknown invocation
is not automatically resubmitted. A returned Job handle is not a completed result.

Immediate work has a native 30-second wall-clock deadline, including Host waits. Timeout closes the
runtime; it never silently creates or replays a Job. Use a Job for user selection and long work.
Inputs, results and individual checkpoint values are limited to 32 KiB of JSON. Job execution is
independent of page navigation and has an actual Host-owned task attempt. Codex starts from a Job
are bound to that native attempt. Concurrent steps are rejected; completed steps are reused on
retry. Effects must be idempotent because an operation may complete before its checkpoint is saved.
Cancellation and disable/removal terminate the runtime and revoke its authority. The JS signal
is advisory; forced termination does not guarantee JS cleanup. Restart leaves unfinished Jobs
interrupted for explicit retry, without automatic execution.

See [Text tools](../../examples/isolated-text/README.md), exported as `assets/isolated-text`, for
an immediate text count and a Library selection/collection Job. Continuing services have the separate lifetime and API below.

A Job retains at most 128 checkpoints and 512 KiB of checkpoint JSON across retries.

Command effects also constrain native operations: a `read` command cannot mutate private/shared
data or start/cancel an Agent; a `draft` command cannot publish or mutate shared Host work.
A `write`/`external` command requires broker confirmation and still needs each service permission
and selection/review. Job attempts retain their command ID across retry, so a command cannot evade
its effect restriction by declaring a Job.

## Continuing in-app services (Nooki 0.24.0)

A format-2 package declares `entries.services`, requires `services`, and requests `services.run`.
Its entry exports `start(input, { host, signal, report })`; returning from this function marks startup
complete and keeps the runtime alive. `report(state)` publishes at most 4 KiB of JSON conforming to
the entry's optional output schema. The native status/revision remain Host-owned.

- `host.services.start(service, input, { idempotencyKey })` returns `{ status: "dismissed" }` or
  `{ status: "started", service: snapshot }`. It requires a Host review specifically authorizing
  continuing activity after the caller leaves. Inputs are at most 32 KiB of JSON. A command's generic
  effect confirmation does not authorize an arbitrary continuing lifetime.
- `get(id)`, `list()`, `subscribe(id, listener, onError)` and `stop(id)` are scoped to the native
  installation and restore identity. Lists include every active owned service and up to eight recent
  terminal receipts. Subscriptions read fresh snapshots and suppress unchanged revisions.
- Snapshots contain `id`, `service`, `capabilityId`, `capabilityVersion`, `name`, native `status`,
  monotonically increasing `revision`, package-reported `state` and terminal `error`. Status is
  `starting`, `running`, `stopped`, `failed` or `interrupted`; a start receipt is not proof of playback.

Repeated keys replay the same receipt; changed input conflicts. A stopped/interrupted service never
restarts on replay: an explicit new action uses a new key. At most two services run globally, one
per declared service per installation, within the four-view runtime budget. Startup must become
ready within 15 seconds. Receipts are bounded to 1,000 records / 4 MiB. The journal is runtime
authority/history, not a Library output or a portable backup of service handles.

A service survives completion of its starting command and page navigation. User stop, package
disable/removal, loss of installation/restore authority, app reload or exit ends its runtime.
Restart reconciles orphaned history to interrupted without importing or starting package code.
The Host Services control remains available independently of package UI and handles runtime faults.
Forced termination closes the native view and media resources; JS signal cleanup is not guaranteed.
Only an approved service view can initiate media without an additional WebKit user gesture; other
network/native/DOM/storage boundaries are unchanged.

[Local music](../../examples/isolated-music/README.md), exported as `assets/isolated-music`, plays
an original packaged WAV, continues across navigation and stops from the Host. Its build-time
audio generator preserves a real binary asset in the ZIP. Local-file selection and pause/resume
remain in the later music milestone, not in this first consumer.

## Local ZIP updates and retained data (Nooki 0.25.0)

The Host installer records manual approval of the local file name and exact ZIP digest. These are
not publisher signatures. Matching IDs, file names, versions or permissions never establish source
continuity. A changed or unrecorded source requires a separate replacement/data-access decision,
alongside approval of every requested permission. Exact previously approved ZIP bytes can be
recognized on reinstall, including after uninstall; the user still approves installation/grants.

Inspection is static. The decision is bound to the file, installation generation, previous approval
and restore scope. Changed or stale reviews fail before replacing the installation. Legacy executable
validation begins only after the Host validates that decision; the legacy runtime remains trusted-only.
The final native activation rechecks the decision and commits its source record with the registry.
Source records survive uninstall. Format-2 updates preserve enabled state and private data when the
previous and new declared data versions match, then invalidate the old runtime generation and stop
its views/services. Invalid or declined replacements leave the old installation and data intact.

A changed package format or unknown retained format-2 schema is blocked. From Nooki 0.30.0, a
changed known `dataVersion` requires a declared migration from that exact retained version; see
[private-data migration](#private-data-migration-and-rollback-nooki-0300). Published Host documents
and files are never rewound by package replacement.

## Retained binary files (Nooki 0.26.0)

Declare `artifacts.publish` and require `artifacts` to use
`host.artifacts.publish({ title, fileName, mediaType }, bytes, { idempotencyKey, signal? })`.
`bytes` is a `Uint8Array`, captured when called, up to 16 MiB. The SDK serializes uploads and sends
16 KiB chunks through an opaque native transfer handle. There is one pending transfer per runtime;
it expires after five minutes of inactivity and disappears when its runtime stops. `signal` can stop
further chunks; it cannot undo a commit already made. Unknown transport outcomes are never retried
automatically. Persist the original input/bytes recipe and key before publication.

The Host computes the content digest and commits metadata and complete content together. Incomplete,
cancelled or corrupt transfers never enter the Library. Repeating a committed key with the exact
metadata/bytes returns the original reference; changed content conflicts. Keys are bound to the native
installation generation and restore identity. A successful result is
`{ kind: "artifact", artifactId, revision, title }`, with an immutable content revision. This reference
alone grants no read access to another package. Publication is a shared-write effect: read/draft
commands cannot publish even if the package has permission.

The initial passive file types are PNG/JPEG/WebP/GIF, WAV/MP3/OGG, text/JSON, PDF and PPTX. Type and
extension are validated; content declarations are not decoder or document-format certification.
The Host does not execute retained files. Up to 1,000 files / 64 MiB of original content are retained
per profile. Content uses lossless hex in the existing JSON backup format; encoded size counts toward
the existing 128 MB backup limit. Staging is excluded from listing and backup.

The Host save dialog exports retained files. Cancellation
returns no success. Export verifies the exact stored revision and bytes, without depending on the
producer's installation. Files and their revisions survive producer disable/removal and are included
in user-data backup/restore. Markdown image dependencies use the publication binding below; cross-package selected artifact reads use the grant binding below.

The independent [Sound files example](../../examples/isolated-files/README.md), exported in the kit as
`assets/isolated-files`, generates an original one-second WAV, persists its exact save intent, and
retains it for Host export. It needs no Agent, network or account and does not play automatically.

## Documents with retained images (Nooki 0.27.0)

Isolated document publication accepts `dependencies`, mapping a placeholder name to a declared
package asset. For example:

```js
await host.documents.publish({
  key: 'report', title: 'Report', collectionKey: 'reports', collectionName: 'Reports',
  documentDate: '2026-12-02', content: '# Report\n\n![Chart]({{asset:chart}})',
  dependencies: { chart: 'assets/chart.png' },
})
```

The native Host resolves names only against the caller's immutable package files under `assets/`.
PNG, JPEG, WebP and GIF are supported; no SVG, script, external URL or filesystem path is resolved.
Declare at most 16 images with 512 KiB combined raw bytes. Every declared image must have a matching
`{{asset:name}}` placeholder; undeclared placeholders fail publication. Names contain 1–64 ASCII
letters, digits, hyphens or underscores. The expanded document must fit the existing 2 MB limit;
expansion is bounded before allocating replacement content.

The Host embeds complete image bytes as raster data URLs before invoking the existing document
writer. Missing images, disallowed types and size failures leave the previous document unchanged.
The committed document, retained history, selected-source snapshots and backups carry the bytes
inside their own content. No package directory or later dependency cleanup is involved. The Library
editor and history/source renderer display supported raster data URLs and preserve them on edit.
This binding uses `documents.publish`; it grants no access to another package's files or Host data.

Binary output such as PPTX must embed its required media inside the file before artifact publication;
the opaque binary publisher retains those complete bytes and does not infer external dependencies.
The presentation generator milestone still owns creation of valid self-contained PPTX files.

The independent [Illustrated report example](../../examples/isolated-report/README.md), exported as
`assets/isolated-report`, generates an original PNG at build time and publishes a report with this
binding. It uses only synthetic values, private draft storage and document publication.

## Selected file access (isolated Host, Nooki 0.28.0)

Declare `artifacts.read-selected`, require `library` and `artifacts`, and set
`minPlatformVersion` to `0.28.0` or newer. Use the shared Host picker:

```ts
const selected = await host.library.requestSelection({
  purpose: 'Inspect a retained sound', kinds: ['artifact'], mediaTypes: ['audio/wav'], limit: 1,
})
if (selected.status === 'selected' && 'artifacts' in selected.grant) {
  const file = selected.grant.artifacts[0]
  const { artifact, bytes } = await host.artifacts.readSelected(selected.grant.id, file.reference)
  // bytes is a Uint8Array containing the original file; artifact contains its verified metadata.
}
```

Omit `mediaTypes` to show all supported retained files. Filters are exact MIME strings, not globs;
up to 16 filters and 50 selected files are accepted. This release selects one kind per request.
The Host shows recipient, purpose and file metadata before confirmation. It never gives the package
a list of unselected files. The grant binds the receiving installation generation, data-restore
identity and immutable file revisions. Store its ID and references privately to read again after
reopening. Disabling/updating/reinstalling the recipient or restoring user data invalidates access;
removing the producer does not. A public `ArtifactReference` alone grants no read authority.

`readSelected(grantId, reference, { signal? })` verifies permission, ownership and revision before
opening the native read transfer, checks revocation before each bounded chunk, and releases the
buffer on completion/cancellation. One transfer per runtime is retained, with five-minute inactivity
expiry and the existing 16 MiB file limit. Reads never overwrite the original. Cancellation cannot
retract bytes already received. Native lifecycle/command-effect checks remain in force.

Settings → Access management → Generated files lists recipients and purposes and lets the user revoke future reads.
Grant records are local authority, excluded from portable backups; retained file content remains
backed up. Revocation cannot erase copies already made by an authorized recipient. The legacy Host
and preview do not export binary reads. The independent [File reader](../../examples/isolated-file-reader/README.md)
shows WAV metadata, raster images and bounded text excerpts; combine it with Sound files to read
an output after its creator is removed. No export/re-import, Agent or network is required.

## Reopening editors and preserving drafts (isolated Host, Nooki 0.29.0)

A page declares `parametersSchema` and optional `resourceKinds: ["artifact", "document"]` in its
manifest. Parameters are JSON objects up to 16 KiB; without a schema only `{}` is accepted. The Host
validates parameters offline and checks the target entry/resource kind against the current enabled
installation. Declare `page` / `navigation` as required services and use a minimum platform of 0.29.0.

An artifact publication may include `editor: { page: "main", parameters: {} }` (up to 2 KiB).
This identifies a declared page in the producer, which must have selected-file read permission and
accept artifacts. The Library renders an Open editor action. A command or Job result can also carry
`reopen: { capabilityId, page, parameters?, resource? }`; chat and task result cards render an explicit
Open result page action. `resource` is an immutable `ArtifactReference` or a grant-free document
reference `{ kind: "library-document", documentId, revision, title }`. No grant token, owner identity,
filesystem destination or executable URL belongs in a target.

A page can request the same Host flow with `host.navigation.openCapability(target)`. The Host reviews
the recipient and canonical resource title before opening; links never install/enable a package,
execute a command or send a chat turn. Native approval is bound to the reviewed target, current
installation generation and data-restore identity. A grant identity is reused for that approval,
so reopening with a revoked approval cannot silently issue fresh access. A new Host review can grant
access again. The matching active editor is focused without replacing its draft. Otherwise the Host
keeps the source route, checks the leaving page and supplies recipient-specific access on opening.
Missing, disabled, schema-incompatible or resource-incompatible targets expose an explanation,
retained-file export/document access and package management; they do not replace current work.

`mount` receives `{ root, host, parameters, contextKey, resources }`. `contextKey` is a stable,
grant-free digest of the page/parameters/resource identity, suitable for a package-private draft key.
`resources.artifactGrant` or `resources.documentGrant` carries native-approved selected read access;
use the existing readSelected methods. Document capture checks the reviewed revision inside the
snapshot transaction. The public target itself conveys no read authority. Runtime grants still obey
revocation and recipient lifecycle rules.

Register a draft handler before making an editor interactive:

```ts
await host.page.setLeaveHandler({
  inspect: () => ({ dirty: hasUnsavedChanges(), title: currentTitle() }),
  save: async () => { await saveCurrentDraft() },
  discard: async () => { await discardCurrentDraft() },
})
```

The Host asks Save and leave / Discard changes / Cancel for a dirty page when navigating, changing
page entries or stopping the page. It waits for the handler and inspects state again before leaving.
A failed save or still-dirty result keeps the page open. Inspection times out after eight seconds;
a save/discard acknowledgement after sixty. An unavailable page offers explicit Stop and leave or
Cancel, never an implicit save. This is cooperative lifecycle state, not authority: the package must
report it honestly and persist its own drafts/intents. It does not promise recovery of unacknowledged
writes after an abrupt OS termination. Pages without a handler declare no unsaved-work decision.

Keep saves idempotent and persist intent before effects. Navigation can destroy the requesting page;
do not depend on its JavaScript continuing after `openCapability` is accepted. Successful native view
creation counts as opened; subsequent package mount errors remain visible with retry/export controls.
Headless commands return a `reopen` target instead of calling the page-only navigation/lifecycle methods.

The independent [Text editor](../../examples/isolated-editor/README.md) uses private drafts keyed by
`contextKey`, preserves uncertain save intent, and publishes new immutable text files with editor
metadata. Opening an older result does not overwrite another draft or its original file. Its source
is included as `assets/isolated-editor` in the portable kit. Complete installed chat/Codex and broader
lifecycle acceptance remain part of the final consolidated pass.

## Private-data migration and rollback (Nooki 0.30.0)

Declare `storage`, `minPlatformVersion: "0.30.0"`, the new `dataVersion`, and a `migrations` map
whose keys are supported **source data versions**, not package versions:

```json
"dataVersion": 2,
"migrations": { "1": { "entry": "migrate-v1.js" } }
```

Each declared JavaScript module is included by the static packer. Export an asynchronous migration;
await every write before returning. Migrations run once from the actual retained version to the new
version (no implicit chaining). They also apply when reinstalling after removal. Example:

```js
export async function migrate({ storage, fromVersion, toVersion }) {
  const notes = await storage.get('notes') ?? []
  await storage.set('notes', notes.map(text => ({ text, archived: false })))
  await storage.set('schema', toVersion)
}
```

The context contains only `storage` (`get`, `set`, `remove`) and the two version numbers. Keys and
JSON value limits are unchanged; keep a package-owned key index if dynamic records need enumeration.
There is no general Host object. The native receiver permits only staged private-storage operations
and migration bookkeeping; network, Agent, board, publication, selection, navigation and continuing
service effects are unavailable even if the package declares those permissions. A fresh isolated
view runs against a disposable copy after source/data-access approval. Failure, stop or the fixed
60-second deadline discards the copy. The installed pair stays unchanged. Imports use declared
archive paths; no remote modules or native APIs are available.

Activation compares the installation, restore identity and original private values again. Concurrent
edits reject activation rather than overwrite those edits; inspect and retry. The durable transaction
switches code, private data, source approval and installation generation together. An interrupted
transaction blocks effects until startup recovery selects the old pair before the registry commit or
the new pair after it. Restart Nooki if the installer reports interrupted recovery is required. After
an unknown durability acknowledgement, inspect installed state before retrying.

A successful update keeps one previous compatible code/data pair. Package management's Roll back
shows both versions, the number of private values that will change and how many of those were edited since the
update. Confirmation is bound to the current values; new edits require a new review. Rollback
restores that snapshot, rotates generation and consumes this rollback opportunity. It cannot
silently preserve newer edits in an older schema. Published Library documents/files, task results
and independent Host work are untouched. Missing code/snapshots or a data restore block unsafe
rollback. A further successful update replaces the retained rollback pair.

Private schema markers travel with user-data backups. Restoring older data does not downgrade
installed executable code: storage access fails explicitly if its schema differs until a compatible
package migration is installed. Restore invalidates local rollback snapshots and grants. A repair
update does not offer rollback to code that was already incompatible with the restored data.
Legacy format changes and unknown schema recovery remain blocked instead of guessing a migration.

## Selected local audio and service controls (Nooki 0.31.0)

Declare `media.play-local` and require `media` to read and play user-selected audio. The native picker
shows the recipient package and your bounded `purpose`; no caller can pass a filesystem path.

```ts
const choice = await host.media.selectAudio({ purpose: 'Choose local audio to play' })
if (choice.status === 'selected') {
  // choice.audio: { handle, title, mediaType, bytes }; never a native path.
  await host.services.start('playback', { handle: choice.audio.handle, volume: 0.3 },
    { idempotencyKey: savedStartIntent })
}
```

`selectAudio` returns `dismissed` without starting work. Selection supports regular WAV, MP3, M4A and
AAC files up to 64 MiB, with signature and decoder validation. Four selections per installation and
sixteen per Host bound open file handles. `media.describe(handle)` rechecks availability and returns
metadata. Only an approved continuing-service runtime can call `media.open(handle)`, which returns
`{ url, audio }` for its audio element. The URL supports bounded file-range reads and is scoped to
that runtime; possession of a URL or handle alone cannot authorize another package. Selected reads
are pinned to the opened file and reject changed size/modification state. There is no unrestricted
file read, write, enumeration or network service.

The handle belongs to the current installation generation and restore scope. Same-installation pages
and commands can use its metadata while a runtime remains alive, allowing an approved service to
outlive the selecting page. The last runtime's removal releases selections; update, disable/removal,
restore and process restart invalidate old authority. `media.release(handle)` explicitly invalidates
it and stops every consuming service; do this from a page/controller, since a consuming service
cannot rely on JavaScript continuing after releasing its own source. Native view destruction stops
the decoder even when package cleanup fails. Persisting a handle never grants access after restart;
ask the user to select again, and never autoplay from stored intent.

Continuing services can declare a `controlSchema` alongside their input/output schemas and export
`control(input, { host, signal, report })`. For example, music declares a boolean `playing` and uses
`host.services.control(serviceId, { playing: false })`. The Host validates current installation,
service ownership, input schema and the caller's command effect. Read/draft commands cannot send
controls. The control is delivered only while the caller remains authorized; the service acknowledges
completion or a bounded error. The SDK waits for that acknowledgement without creating a Job or
starting a second service. Use absolute operations such as `playing: false`, not blind toggles.

Controls are transient: at most four outstanding requests per service, 4 KiB input, ten seconds for
acknowledgement, and bounded thirty-second receipts. Unknown outcomes are not automatically replayed;
inspect the service state before issuing a new intent. Returning from `start` keeps the service alive.
The Host's background runtime scheduling keeps paused services responsive to control, while finite
handlers retain their native deadlines. The music example's code and private start-intent handling
are available in [Local music](../../examples/isolated-music/README.md).


## Retained presentation example

The [Presentations package](../../examples/isolated-presentation/README.md) combines the existing
artifact, page and Job interfaces into a complete fixed-layout PPTX workflow. A packaged template
contains the layout and embedded image; generated files need no producing package to open or export.
The editor reads only its approved resource, keeps source-specific drafts and publishes a new file
with an editor target. It persists exact output bytes and the publication key before saving. The
conversation Job uses checkpoints for its intent and returns the retained reference plus an explicit
`reopen` target. A separately installable, read-only consumer selects the PPTX from the Library and
reads its text and embedded image after producer removal. No additional Host permission or private
service is needed. See the example for limits and the exported kit build/pack instructions.


## Non-AI game example

The [Pairs game](../../examples/isolated-game/README.md) uses only private storage and the environment
snapshot. Its complete board, current revealed cards and score are saved as one absolute value before
advancing the visible state. A failed write retains the same proposed value for retry; reopening reads
committed state instead of repeating a move. Its original card-back image is a declared passive asset.
The separate runtime fixture exports the existing containment/stop scenario for a synthetic profile;
Host-side observations, not the package's own assertions, establish the result. Neither package adds
a Host service or gives game code task, Agent, network or shared-document authority.

### Reviewed conversation sends (Nooki 0.39.0+, format 2)

Declare `conversations.create` to create an empty **Codex** conversation with
`conversations.create({ title }, { idempotencyKey })`. It returns `{ kind: 'conversation', id, title }`
and sends no turn. Creation is journaled before remote submission. Repeating a confirmed key returns
its reference; an uncertain creation is not automatically repeated. Check Host chats before abandoning
that intent. Changed input with the same key conflicts. Titles are limited to 120 characters.

Declare `conversations.continue` to call
`conversations.continue({ target: { kind: 'conversation', id }, message, sources }, { idempotencyKey })`.
Use a reference from creation or a reviewed handoff to an existing conversation. A proposed ID grants
no access: the Host resolves the ordinary Codex target and displays the exact message and selected
source revisions. Confirmation authorizes sending that message with the chat's existing context/tool
permissions and sharing its reply with this package. The reply can contain information from prior chat
context; the review explains this. Other history is not directly returned. Task-owned conversations
and other adapters are excluded. Dismissal sends nothing. Messages are limited to 20,000 characters;
message plus captured source content must fit 90 KB and the runtime request must fit 64 KiB.

The result is `{ status: 'dismissed' }` or `{ status: 'started', run }`. An accepted turn is independent,
user-owned Host work: the existing conversation task runner owns execution, cancellation and recovery.
It can continue after the initiating page/Job ends or the package is removed. Stop it from Tasks.
This is explicit delegation, not automatic parentage transfer. Recovery observes the original Codex
request rather than submitting a replacement. A queued approval survives app closure, but restored
pending approvals do not start automatically. A dispatch failure remains visible; it is not silently
retried as a new intent. Existing chat availability and provider authentication are still required.

`conversations.get(id)` and `subscribe(id, listener, onError)` expose only this installation/restore
scope's approved turn. Snapshots contain `id`, `target`, `status`, `updatedAt`, `error` and a terminal
`result: { threadId, turnId, text } | null`. Replies are bounded to 1 MB. Subscriptions send serial fresh
snapshots (including the initial state), deduplicate unchanged snapshots and stop at a terminal state.
They do not claim ordered event replay. Unsubscribing never cancels work. The package receives no
credentials, other chat history or source-grant tokens from the resulting turn.

Keep exact pending intent before submission; replaying an approved key returns its existing turn.
Creation, draft handoff and sending remain distinct operations. Legacy and browser preview Hosts
report these new operations unavailable. [Chat notes](../../examples/isolated-chat/README.md) demonstrates
selection, creation, confirmation, reply observation after reopening and publication to Library.

### Resumable snapshot observation (Nooki 0.41.0+, format 2)

`agents`, `conversations`, `jobs` and `services` share
`subscribe(id, listener, onError, { after?: cursor })`. The listener receives
`(snapshot, { cursor, sequence, reset })`; save the cursor with its run ID when retaining a view.
`get` remains the one-shot observation API. Agent, conversation and Job snapshots now include an
opaque content `revision`; services retain their numeric revision. Revisions compare equality,
not time or authority. A progress, status, attempt or public result change changes the revision.

Delivery is serial, suppresses unchanged revisions and awaits an asynchronous listener before
reading again. `sequence` increases along the saved cursor and identifies delivery order, not a
global execution event number. Initial reads, reopening with `after`, and reconnecting after a
transient error deliver a fresh authoritative snapshot with `reset: true`. Intermediate event
history is unavailable: replace the displayed state instead of treating the snapshot as a delta.
Subsequent changed snapshots have `reset: false`. A cursor from another resource/service is rejected;
a cursor never grants access or permits execution. The Host rechecks access on every read.

Transient read/transport failures call `onError` and retry **only `get`**, backing off from one to
eight seconds. Authorization, invalid input, unsupported service/version and capacity/contract
errors stop observation. Terminal/restored Agent results stop polling; unknown Agent outcomes remain
observable. Unsubscribe discards late reads and does not cancel work. A rejected listener stops that
subscription and reports its error, so a failed persistence callback cannot silently skip ahead.

```js
const stop = host.conversations.subscribe(runId, async (run, observation) => {
  render(run) // Every delivery is a complete snapshot, including reset deliveries.
  await host.storage.set('observation', { runId, cursor: observation.cursor })
}, showReadError, { after: saved?.cursor })
```

Chat notes 1.1 retains this cursor, reconnects the existing turn after a short interruption and
refreshes by observation only. Starting a new message remains an explicit separate action. The
legacy same-realm Agent client retains its older three-argument snapshot subscription contract.

### Weekly draft schedules (Nooki 0.40.0+, format 2)

Declare `schedules.run` and the `schedules` service. `host.schedules.create(input, { idempotencyKey })`
opens Host review and returns `{ status: 'dismissed' }` or `{ status: 'scheduled', schedule }`.
Input binds `title`, a declared `job`, schema-valid static Job `input`, IANA `timezone`, ISO `weekday`
(1 = Monday, 7 = Sunday), `hour` and `minute`. This first schedule policy accepts only
`missedRun: 'skip'`, `sourcePolicy: 'selected-snapshots'` and `effect: 'draft'`. It creates no OS service.
The Host must be running with its main UI/Job owner available. Closing the package page does not
remove an approved schedule. No trigger or pending occurrence is automatically replayed after downtime.
The native clock checks every five seconds; a discontinuity or delay over 60 seconds skips the due
occurrence. Overlapping work for the same package Job is skipped rather than queued behind it.

Times are interpreted in the stored timezone, independent of later device timezone changes.
Nonexistent daylight-saving times are skipped; repeated local times use the first instant only.
The native implementation uses the [Chrono-TZ IANA rules](https://docs.rs/chrono-tz/0.10.4/chrono_tz/).
Each occurrence has a stable native identity; admitting the same occurrence returns the same Job.
An occurrence cannot be retried as a new attempt. Use a separately reviewed manual Job to regenerate.

An optional `agent: AgentStartInput` explicitly approves one exact scoped Codex request per occurrence.
The Host captures the qualified component/policy and selected source revisions. Scheduled root Jobs
call the existing `agents.start` API with that same proposal; the Host supplies a fixed occurrence key,
checks the original occurrence policy stamp and binds the Agent to that Job. Changing caller keys
cannot start extra runs. Other proposals, child Job attempts to inherit automatic Agent authority,
changed policy, revoked sources and ended parents are refused. Without an approved Agent proposal,
a schedule grants no automatic Agent execution. Ordinary manual Jobs keep their per-run review.

Draft execution may use package-private state and the approved scoped Agent. Native effect checks
block publication, shared task edits, chat sends and continuing services. Generated results remain
in Job history for review. Publishing the selected draft is a separate page action.

`list()` and `get(id)` expose this package's schedules. Snapshots include `input`, `status`, `nextAt`
(UTC epoch seconds), `last: { at, taskId, state } | null` and an optional reason. Status is `active`,
`paused`, `needs-review` or `removed`. Last occurrence state is `pending`, `admitted`, `missed` or `failed`;
read the referenced Job for actual execution status/results. `pause(id)` / `remove(id)` prevent new
triggers without deleting history or implicitly cancelling an already admitted Job. Stop that Job
separately. `resume(id)` opens fresh Host review, revalidates version/schema/sources/policy and chooses
the next future occurrence. Changing input or timing requires a newly reviewed schedule with a new
key; remove the previous schedule explicitly. Reusing a key with changed input conflicts.

Permission/version/installation/restore changes prevent admission and require review before future
triggers. Re-enable does not resume or catch up automatically. Uninstall disables admission immediately;
the next Host clock reconciliation marks retained schedules removed. Restored schedules cannot execute
without fresh review. The native store allows 32 active schedules and 256 retained schedule records,
with a 4 MB total limit; the existing runtime/Job concurrency limits still apply.

[Weekly drafts](../../examples/isolated-weekly-report/README.md) demonstrates selection, reviewed
scheduling, manual preview, retained draft history, pause/reviewed resume/removal and explicit Library
publication. Installed/authenticated Codex and broad lifecycle acceptance are separate from synthetic
browser fixtures and deterministic clock tests.

### Workspace module access

In Settings, the user can grant a package access to an entire workspace module or turn that module off. Only operations declared in the installed manifest are available. Existing installations keep their previous access until the user makes a choice. Explicit whole-module access needs approval again when a package update changes the manifest.

With Library access, `documents.listGrants()` includes current Library documents. Use the returned grant and document IDs with `documents.readSelected()`. For generated files, `artifacts.listGrants()` returns the module's file references when the package has declared `artifacts.read-selected`. Pass its grant ID and a reference to `artifacts.readSelected()`. With Task board access, `board.list()` exposes current task references and their grant IDs for declared task operations. Revision checks and review of delegation or sending a message still apply.


## Capability identity icons (Nooki 0.45.0+)

Format-2 manifests may declare an optional `icon` as a built-in name or a path to a declared
`assets/*.svg` or `assets/*.png` resource. Set `minPlatformVersion` to `0.45.0` or later when using
this field. For example:

```json
{
  "icon": "assets/icon.svg",
  "assets": { "assets/icon.svg": "image/svg+xml" }
}
```

Create an icon that represents the capability's function and remains recognizable at 20–32 px.
The scaffold creates an ID-based geometric starting mark; replace it during capability authoring.
Keep the same identity on ordinary package updates. The packer never calls an image service.
Check the icon in both light and dark themes. SVG `currentColor` is normalized to a fixed midtone for image rendering; explicit hexadecimal colors are preferred.
Use a square `viewBox` (for example `0 0 24 24`), explicit hexadecimal colors, and simple shapes.
Supported SVG tags are `svg`, `g`, `path`, `rect`, `circle`, `ellipse`, `line`, `polyline`, and `polygon`.
The root must declare `xmlns="http://www.w3.org/2000/svg"` and `viewBox`. Scripts, styles, text,
external resources, entities, animation and references are rejected. Use paths for any lettering.
An SVG or PNG icon is limited to 32 KiB; PNG dimensions are at most 1024 × 1024. `npm run check`
and `npm run pack` validate icon bytes and declarations without executing package code.

Built-in names: `document`, `pencil-2`, `magic-wand`, `chat`, `cards`, `notebook`, `presentation`,
`checklist`, `text`, `chart`, `code`, and `music`. Legacy `file-text` remains an alias of `document`.
Legacy format-1 manifests may retain built-in names; asset paths are a format-2 feature.

Nooki displays the same identity in the sidebar, capability catalog and access-management UI.
User overrides take priority over the package icon, are local preferences keyed by package ID,
and survive package updates. The user can choose a built-in symbol, upload SVG/PNG/JPEG/WebP,
or restore the package default from the capability's menu. Uploads are decoded to a 128 × 128 PNG.
Missing or unusable icons fall back to the package name's short mark and an ID-derived stable color.
Old archives without an icon remain valid; absence never prevents installation.
