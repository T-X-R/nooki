# Library notes

A usable format-2 page: select a document through the Host picker, read its approved snapshot,
edit a copy, publish it to the Library, and open the retained note. It uses the injected Host only;
there are no Agent calls, network requests or Nooki source imports. Version 1.1.0 requires Nooki 0.34.0 on
the qualified macOS runtime. The original document is unchanged. Unpublished edits are page-local;
publish before leaving. Repeated publication in one page session updates the same note.

Export the development kit, scaffold a project, and replace its `manifest.json`, `main.js` and
`style.css` with this example (exported as `assets/isolated-notes`). Run:

```sh
node scripts/check.mjs
node scripts/package-capability.mjs . dist
```

Import the ZIP in Nooki and approve selected-document reading, document publication and reading
this package's activity. Previously approved, unrevoked documents can be imported again without
another picker. Publication writes one activity fact; recent facts open their retained documents.
Activity is Host-owned and remains after package removal. Choose
a synthetic document, edit and publish it, then open the result in the Library. A cancelled picker
does not read anything. A revoked grant rejects further reads. Publishing requires explicit action;
an uncertain publication response is reported without an automatic retry.

Publication and recording the fact are separate durable writes. A failed fact write is reported;
retrying the same note in the same page session repairs it. Do not close before repairing an
uncertain outcome: unpublished text and the current note key are page-local. A broader installed
lifecycle and compatibility pass remains part of the final toolbox acceptance.
