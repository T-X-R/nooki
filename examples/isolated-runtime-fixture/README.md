# Runtime test fixture

This is the existing R03-style containment/termination check packaged through the public format-2
kit. It is separate from normal reference packages and intended for synthetic test profiles only.
It does not qualify a new platform or replace the final containment matrix.

The `main` page checks that Host DOM/browser storage and another package's `game` key are absent,
writes its own private value, changes only its own document styling and tries the denied legacy IPC
route. The Host test must independently confirm its original DOM, styling and browser storage remain
unchanged. A package's own success message is insufficient evidence of isolation.

The `loop` page deliberately executes an infinite loop immediately. Open it only when testing the
Host's external stop control. Another package must continue operating, and the Host must terminate
the loop without depending on a JavaScript callback inside the stopped page.

To build, scaffold using the exported kit, copy `assets/isolated-runtime-fixture`, then run the normal
`scripts/check.mjs` and `scripts/package-capability.mjs . dist`. Its sole permission is private storage.
The source is readable, has no build dependencies, and invokes no private Host writer.
