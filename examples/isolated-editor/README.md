# Text editor

A complete isolated editor for retained text/JSON files and selected Markdown documents. Create a
note and save it as a new immutable Library artifact. Its declared editor target appears under
Library → Generated files → Open editor. The Host reviews recipient access and supplies a fresh grant.

The page reads only that grant, keeps private drafts per source and registers save/discard/inspect
callbacks before enabling editing. Switching to another result or leaving the page asks the Host's
save/discard/cancel question. Failed saves keep the page open; uncertain publication retries keep
the same intent. Saved output is a new file; it never overwrites the selected original. Reopening
an older file without an unpublished draft reads that file's original revision. Removing this
editor leaves Library export available. Maximum editable content is 64 KB / 16,000 input characters.

Requires Nooki 0.29.0. No Agent or network is used. Package with the exported development kit's
format-2 packer; source lives under `assets/isolated-editor` in that kit.
