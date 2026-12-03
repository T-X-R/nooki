# Capability packages

This directory retains the legacy catalog. `weekly-review` is intentionally hidden; retaining its source does not re-enable it or authorize deleting historical data. New independent format-2 examples live under `examples/` and are distributed through the public developer kit. See [the legacy inventory and migration guide](../docs/capability-legacy-migration.md). The remaining format-1 conventions below apply to legacy maintenance.

A package must contain at least:

- `manifest.json`: identity, version, entry point, and permission declarations.
- `index.tsx`: the package registration entry point and page implementation.
- `styles.css`: package-owned interface styles.

A Capability Package accesses platform services exclusively through `CapabilityHost`. It must not import `App.tsx`, the Tauri API, or the platform database. The built-in catalog is discovered during the Nooki build. To distribute a capability independently, run `npm run capability:pack -- <directory>` and import the ZIP in the desktop app; no Nooki rebuild is needed.

Only packages that create durable documents declare `documents.publish`. They publish through `host.documents.publish()` and do not depend on Document Library paths, storage, indexing, or UI code.

To follow the platform language and theme:

- Declare `locales.zh` and `locales.en` in `manifest.json` so the platform shell can display a localized capability name and description.
- Subscribe to `host.environment` in the capability page. Use `language` to select package-owned copy, `locale` to format dates and numbers, and `theme` to apply Light or Dark styles.
- Keep translations and theme adaptation inside the Capability Package. The platform publishes the current preferences but does not own the capability interface.

See [`packages/capability-contract/README.md`](../packages/capability-contract/README.md) for the full interface and an example.

Long-running work belongs in module `jobs`, submitted through `host.tasks`. See [INFRASTRUCTURE.md](../INFRASTRUCTURE.md) for task and package contracts.

Conversation-callable operations are an explicit public surface. Declare `command` in the manifest and map command definitions to existing jobs; do not expose every job automatically. The platform supplies one common broker to Codex, Claude Code, pi, and future agent adapters, so capability packages never contain agent-specific integration code. See the contract README for schemas, effects, confirmation policies, and compatibility rules.
