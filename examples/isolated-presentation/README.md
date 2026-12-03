# Presentations and a separate read-only consumer

This format-2 reference package edits a fixed two-slide PPTX with a title, subtitle, content heading
and three points. It uses only the public Host contract on Nooki 0.29.0 or later. No Agent, network,
Office installation or presentation service is required at runtime.

Open the page, edit its fields, and **Save PPTX to Library**. Open **Library → Generated files** to
export the actual PPTX or reopen its editor. Saving an edit creates a new immutable result; the
original is unchanged. Drafts are separate for each source. Host navigation offers save/discard/cancel.
A failed publication keeps the exact bytes and idempotency key, including after a lost reply; retry
does not silently create another file. Cancel/discard an uncertain intent only after checking the
Library, since a lost reply can follow a successful commit.

The `create` conversation command accepts the same six text fields, uses the existing Job mechanism
and returns the retained file plus its editor target. Its checkpoints keep one publication intent
across retry. Viewing a result never creates another Job. Actual authenticated chat acceptance is
part of the consolidated final pass.

The separate **Presentation reader** package requests only selected-artifact read permission. It uses
the Host Library picker to show slide text and the first embedded PNG, with no write permission and
no dependency on the producing package. This is a content reader, not a full slide renderer. Producer
removal preserves the PPTX, including its template, geometry and embedded original illustration.

## Build and package from the exported kit

1. Scaffold with the kit's `scripts/create-capability.mjs`, then copy `assets/isolated-presentation`
   into that project. Keep the scaffold's `scripts/` and `contract/` directories.
2. Run `npm install`, then `npm run build`. The pinned Vite build produces self-contained page, Job
   and reader modules. The embedded original template is materialized by `create-template.mjs`;
   runtime and ordinary package building need no Python. `create-template.py` is its optional source.
3. Run `node scripts/check.mjs`, then `node scripts/package-capability.mjs . dist`.
4. For the independent reader, run `node prepare-reader.mjs`, then
   `node scripts/package-capability.mjs reader dist`.
5. Import each ZIP separately in Nooki and review its permissions. Building ZIPs does not install them.

The editor asks for private storage, artifact publication and selected-artifact reads. The reader
asks only for selected-artifact reads. No paths, credentials, implicit grants or private Host imports
are used. If renaming the producer ID, also update the explicit target in `source/create.js` before
building; targets are static package identities, never grant tokens.

## Scope and dependencies

The editor accepts this template's named single-run text fields and preserves all other ZIP parts.
It does not import arbitrary PowerPoint layouts or rich text. Files are bounded to 128 KiB compressed,
2 MiB expanded, 128 entries and 256 KiB per part. Text is inserted through XML nodes, never as markup.
The page preview is an approximation; exported PPTX layout belongs to the independent viewer.

The vendored browser module is **fflate 0.8.2**, MIT, unmodified from the npm package. Its license is
included in both archives. [Upstream code and API](https://github.com/101arrowz/fflate/tree/v0.8.2).
Only synchronous bounded ZIP read/write is bundled; the package uses no workers or remote imports.
The original template was authored with **python-pptx 1.0.2**, MIT, using its
[documented text and picture API](https://python-pptx.readthedocs.io/en/latest/user/quickstart.html).
It embeds an original geometric PNG; no external image URLs or fonts are required.
