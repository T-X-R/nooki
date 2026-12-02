# Isolated counter

A format-2 page using only the injected `IsolatedCapabilityHost` environment and private storage.
It requires Nooki 0.20.0 on the qualified macOS/WebKit combination. It does not call an Agent,
read personal documents or request network access. No package installation is part of building it.

Export the Nooki development kit, scaffold a project, then copy `manifest.json`, `main.js` and
`style.css` from this directory into it. Run:

```sh
node scripts/check.mjs
node scripts/package-capability.mjs . dist
```

Import the resulting ZIP through Nooki and review its storage permission. Add a count, stop the
page using the Host bar, and reopen it to read the same value. Language and theme follow the Host.
This is a minimal page example, not the planned music or game package.
