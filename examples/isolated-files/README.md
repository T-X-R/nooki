# Sound files

An independent format-2 package creates an original one-second PCM WAV and publishes it to the Host
Library. Set a title and frequency, save, then open **Library → Generated files** to export the exact
bytes. No Agent, network, account or copyrighted recording is used. Nothing plays automatically.

The page persists the exact request/key before publication. If a reply is lost or the page closes,
Continue original save uses the same intent. Completed native commits deduplicate that intent; changed
bytes conflict. Cancellation stops further chunks but does not claim to undo a commit already made.
The last saved reference remains private convenience metadata; the retained file belongs to the Host
and survives package removal. A reference alone does not grant another package read access.

Copy these files into an exported-kit project, then run `node scripts/check.mjs` and
`node scripts/package-capability.mjs . dist`. Install in Nooki 0.26.0+ on the supported isolated runtime.
Approve private storage and artifact publication. Producing a ZIP does not authorize its installation.
