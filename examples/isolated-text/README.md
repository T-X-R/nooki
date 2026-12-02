# Text tools without a page

This format-2 package requires Nooki 0.23.0 on the supported macOS runtime. It exposes two chat
commands without declaring a Page: `count` returns character, whitespace-word and line counts
immediately; `collect` starts a finite Job, asks the user to select up to three Library documents,
and publishes a combined note. There are no model calls, network requests or application imports.

Export the development kit, scaffold a project, and replace its manifest and entry files with
`manifest.json`, `count.js` and `collect.js` from this example (`assets/isolated-text` in the kit).
Run `node scripts/check.mjs` and `node scripts/package-capability.mjs . dist`. Install the ZIP and
approve selected-document reading and publication. In chat, ask to count text or collect notes.
The latter requires command confirmation and a separate Host document selection. Follow its
execution card to view progress, cancel or retry from saved checkpoints. Leaving chat does not
cancel a submitted Job. No hidden page or fake Job is needed for the counting command.

Immediate handlers have a native 30-second deadline; timeout stops execution and does not convert
or replay it as a Job. Execution inputs, results and checkpoints are limited to 32 KiB of JSON.
This example limits collected text to 24 KiB to leave metadata room. A checkpoint is stored after
its operation: effects must remain idempotent across a lost write/reply. Publication uses the saved
selection identity as its stable key. Retrying reuses saved input/checkpoints; revoked sources fail
rather than silently selecting new ones. Runtime cancellation is forced; do not rely on JavaScript
cleanup to release native resources. The Host owns persistent results and task controls.

A Job retains at most 128 checkpoints and 512 KiB of checkpoint JSON across retries.
