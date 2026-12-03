# Capability compatibility and conformance

This describes the implemented compatibility boundary. Development checks and installed acceptance
are separate: a passing manifest or ZIP does not establish that a model call or isolated page ran.
Current delivery and final M1–M8 outcomes are recorded in the [task checklist](capability-platform-implementation-tasks.md).

## Supported scope

| Surface | Implemented support | Evidence boundary |
| --- | --- | --- |
| Isolated format-2 execution | macOS 15.6.1 build `24G90`, arm64, WebKit `20621.3.11.11.3`; build pinned to Tauri `2.12.5` and Wry `0.57.1` | The runtime explicitly refuses other combinations; final installed workflows are tracked separately |
| Other macOS builds, Intel Mac, Windows and Linux | Not qualified for isolated execution | Static packaging is not a runtime-support claim; do not bypass the availability check |
| Legacy format 1 | Existing trusted shared runtime and installer remain available | Not isolated; no retirement date and no automatic conversion of arbitrary packages |
| Capability Agent | Codex only, through the bundled native component | Source pin is `native/codex/source.json`, currently upstream `0.170.0` with Nooki's reviewed patch; this is not the installed user CLI version |
| Other Agent adapters | Outside this implementation | Existing ordinary-chat adapters do not imply capability Agent support |
| Authenticated execution | Requires an available configured Codex account and explicit Host authorization | Fixture responses and static/component checks never count as a real model run |

The exact OS/WebKit boundary comes from `src-tauri/src/isolated_runtime/macos.rs`; the dependency pin
comes from `src-tauri/build.rs`. Widening it requires runtime qualification, not a documentation edit.
The test-profile launcher permitting macOS 14+ only means a separate profile can launch; it does not
override the narrower isolated-execution boundary.

Test workspaces initially refuse Agent execution. On Nooki 0.44.0+, Developer center → Trial and
diagnostics offers an explicit Codex opt-in for the current test workspace. The Host persists that
choice in its profile marker and still refuses other Agent launchers. The displayed login command
uses this workspace's separate home and Codex directory with file authentication. Since 0.44.1, it
creates the empty Codex directory before invoking the CLI, which requires an existing CODEX_HOME.
An ordinary signed-in Codex does not sign in this separate workspace. Codex owns login;
Nooki never copies the ordinary account. After signing in, refresh status and retry chat. Existing
package/operation reviews remain required and real calls may consume quota. Opt-in persists across
reopening this workspace; a newly created workspace starts disabled. Diagnostics record opt-in
separately from authenticated execution evidence.

## Version rules

- The application version, Host API version, package format, package version and private `dataVersion`
  have distinct purposes. New packages use format 2 and Host API `1.0.0`.
- `packages/capability-contract/src/compatibility.json` defines permission/service minimum versions.
  Schema and both validators enforce these declarations; the distributed kit generates its matching
  compatibility reference. A package requiring a newer Host build is refused by that Host.
- A minimum-version declaration is a contract requirement, not proof that every historical Nooki
  binary was installed and tested. The conformance report names the exact checkout/version tested.
- Unknown required services fail. Optional services may be absent; packages must feature-detect them.
  Permissions remain separately enforced, including when the requested service exists.
- Same-ID or increasing-version replacement still needs source/replacement approval. A data-version
  change needs a declared migration; the Host stages it and retains compatible rollback state.
- Legacy-to-format-2 conversion accepts only the exact installed external source version declared
  by the new package. See [legacy migration](capability-legacy-migration.md) for retained data,
  historical attempts, failure recovery and rollback behavior.

## Run the development conformance matrix

From the repository, with its Node dependencies and Rust toolchain installed:

```sh
npm run capability:conformance
```

The command prints a fresh output directory containing `report.json` and two logs. An optional new
directory can be supplied after `--`; existing directories are refused. No personal profile, login,
package installation or model call is used. Nonzero exit means a check failed; inspect its named log.

`tests/fixtures/capability-compatibility.json` pins the current legacy and format-2 reference-package
versions. Both the distributed checker and native validator read the same fixtures and refusal cases.
The command also reuses the existing archive/source-review checks, independent exported-kit builds,
two-profile isolation test and developer Skill conflict/recovery checks. It records the checkout,
dirty state, OS/WebKit, package/kit/API versions, fixture hashes and per-command outcomes. Changing a
fixture version requires reviewing the index; it cannot silently inherit an older passing result.

The report deliberately leaves installed and authenticated acceptance as `not-run`. This command
does not emulate old Hosts, prove another OS, or replace the assembled desktop walkthrough. Final
M1–M8 acceptance reuses these results and adds real installation, user flows, lifecycle and Codex
evidence on the same supported platform. A second clean profile must also complete the installed
developer workflow; distinct temporary paths alone do not establish that outcome.

## Troubleshooting

An unsupported runtime means the OS/WebKit or bundled engine combination is outside the qualified
scope. Keep the package/data and use a supported build. A newer-Host requirement means upgrade Nooki
or use a package release targeting the installed version; lowering a manifest number cannot supply
missing APIs. Unknown/incompatible private data requires an explicit conversion release, not deletion.
After a failed legacy conversion, reopen the old package to renew its Host bindings. An uncertain
execution should be reopened and observed by its retained ID; do not create a new run just to retry
a lost reply. Use Developer center diagnostics to report versions, profile and runtime availability;
do not attach credentials or private source contents.

## Consolidated acceptance

Nooki 0.44.4 / kit 0.42.4 completed the M1–M8 matrix on the qualified Mac with Codex. See the
[final receipt](capability-platform-final-acceptance.md) for exact versions, archived failures,
authenticated versus synthetic runs, lifecycle outcomes and local evidence paths. A second empty
profile passed independent kit/install/retry/cancel without Agent credentials. This does not widen
OS, engine, provider or authentication-store support.

For native tests using Unix sockets on macOS, use a short temporary root (`TMPDIR=/tmp`); the default
long per-user temporary path can exceed `SUN_LEN`. If a reviewed operation reports `RESOURCE_BUSY`
before starting, wait for the current data operation and continue the same request. If its outcome
is unknown, reopen/observe its retained identity rather than creating another request. A cancelled
pre-turn Agent releases its owned process but retains uncertainty until a native outcome is known.
