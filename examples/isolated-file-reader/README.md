# File reader

An independent format-2 package for opening retained Library files. Install Sound files first,
generate a WAV, and optionally remove its producer. File reader requests the Host picker, reads
only the approved revision and displays its byte count, digest and WAV metadata. It also previews
retained raster images and bounded text/JSON excerpts. It does not execute content, play audio,
invoke an Agent, or modify the source. Read again reuses a saved grant after reopening the page.
Revoke it under Settings → Access management → Generated files; the next read fails and requires a new selection.

Requires Nooki 0.28.0 and `storage` / `artifacts.read-selected`. Package with the exported development
kit's format-2 packer. The companion Sound files generator is exported in the same kit.
