# Capability Codex component

This is the pinned native source integration for Nooki capability Agent runs. It extends Codex's
configuration/admission boundary; Codex still owns authentication, models, tools, sessions and
cancellation. It neither replaces the user's Codex CLI nor adds another model runner.

**Status: product integration in development.** Prepared Apple Silicon macOS builds now bundle and
load this component. The Host reuses Codex file authentication and the model from its selected
configuration profile (or the pinned component catalog default). Missing components/login and
unsupported providers/credential stores remain unavailable, with no ordinary CLI fallback.
Host question/answer handling and public progress are integrated in Nooki 0.16.0. New runs enable
Codex native default-mode questions; retained runs preserve their originally approved configuration.
Host schema validation and retained JSON results are integrated in Nooki 0.17.0. Authenticated
acceptance, binary artifacts, release distribution/rollback and the complete
meeting workflow remain in the active toolbox delivery. The remaining broad compatibility matrix is final acceptance
work; incompatible managed configuration is refused, never ignored.

`source.json` pins the upstream archive/revision, the complete source patch and each changed file.
`nooki.patch` applies directly to that archive, including its original Cargo.lock. It incorporates the
previous native input/control-plane work and protocol revision 2 policy binding. Historical protocol 1
receipts remain in the evidence directory; they are not authority to launch this component.

## Policy and authority

The Host supplies the exact approved input and policy JSON through inherited descriptor 3. The
component verifies its own binary digest and both approved digests. The policy includes the complete
Host configuration template and component identity. Run-local paths are derived independently from
its private home. Expected configuration merges that template with the pinned component's embedded
defaults; later machine, project or RPC configuration cannot add authority.

The native bootstrap and common configuration loader compare effective configuration before use,
including session reloads. Resolved model/provider, approval policy and semantic filesystem/network
permissions must also match. This fixed local profile rejects managed requirements rather than
silently overriding them. Thread start/resume reject instruction, environment, history and other
unapproved overrides before dispatch. Existing source-file, one-time turn claim and retained native
provenance checks continue to apply.

The Host serializes the final authority check and bounded native submission with the same fences as
installation changes, document revocation and restore. An uncertain acknowledgement keeps its
submission claim. Cancellation before a claim is atomic; after a claim, only native observation can
confirm a terminal result. Active-session maintenance now persists cancellation requests, observes results independently of
page subscriptions, and interrupts on parent cancellation or revoked installation/source authority.
Job parentage comes from Host context and is checked against the persisted task attempt. Startup
captures the pre-existing run inventory, reconciles only retained native provenance and requests
cancellation of orphaned Job children. It never submits another turn. Restored history and claims
without native provenance cannot execute. Complete lifecycle acceptance remains pending.

## Build and focused validation

Extract the pinned archive, verify `sourceArchiveSha256`, and apply the patch from the extracted root:

```sh
git apply /absolute/path/to/nooki/native/codex/nooki.patch
cd codex-rs
cargo build -p codex-app-server --bin codex-app-server --locked \
  --config 'profile.dev.package.sha2.opt-level=3'
```

Use the upstream pinned Rust toolchain and platform prerequisites. The local development build uses
Rust 1.98.0, an external Cargo cache/target directory, four build jobs and no dev debug symbols. Its V8
archive/bindings are supplied through the upstream `RUSTY_V8_ARCHIVE` and
`RUSTY_V8_SRC_BINDING_PATH` build variables. No compiled binary or dependency cache is committed.
A distribution build must pin its own actual binary digest; rebuilding is not assumed bit-identical.

## Application packaging

After building the pinned source, stage the component before `npm run desktop:build`:

```sh
npm run capability:codex:prepare -- /absolute/path/to/codex-app-server /absolute/path/to/patched-codex /absolute/path/to/official/codex-code-mode-host
npm run desktop:build
npm run desktop:install
```

The code-mode host comes from the same-version official npm distribution pinned in `source.json`.
Verify its package integrity and extract `vendor/aarch64-apple-darwin/bin/codex-code-mode-host`.
The preparation command checks the patched source hashes and the official helper digest, signs both
executables, and records their actual
binary digests and pinned catalog default. The binary, license copy and generated manifest are ignored
build artifacts. `build.rs` embeds that manifest in Nooki; runtime loading checks its source pin and
both actual bundled executables before approval and native launch. The helper digest is included in
the approved policy. Missing or modified helpers fail before a model request. Missing staging leaves the service unavailable, rather than selecting an
arbitrary executable. This is a local development distribution; optimized release builds, upstream
source/dependency release audits, update/rollback and broader platform acceptance remain pending.
The current development component and tool host total about 766 MB before app packaging.

The Host reads only Codex configuration for model/profile/provider selection; it does not read or
copy credential contents. New approvals require the native file login to exist. The component owns
token reading/refresh through the existing login-file link. Model/profile changes take effect after
restarting Nooki; already-approved policy does not silently change. Other native authentication
stores/providers are reported unavailable until their integration is implemented and accepted.

The Nooki integration tests take that actual binary through `NOOKI_CAPABILITY_NATIVE_BIN`, compute
its identity, approve synthetic input and use a local Responses fixture. These tests make no authenticated model calls:

```sh
NOOKI_CAPABILITY_NATIVE_BIN=/absolute/path/to/codex-app-server \
  cargo test --manifest-path src-tauri/Cargo.toml --offline --lib capability_ -- --ignored
```

The task checklist records current results and remaining work. The patch replay check establishes
source identity, not complete platform, containment, authentication or installed acceptance.
