# Task notes

A format-2 page for Nooki 0.36.0+: create a draft, list and reopen owned tasks, select an existing
Host task with explicit read/update scope, and edit its title/description. Task status is visible;
only unstarted, unarchived non-Goal drafts are editable. It never executes work or accepts results.
Selected grants bind exact task revisions. After editing a selected task, select it again before
another read/edit. Own tasks can be refreshed directly. Updates conflict if someone changes a task.

The page persists the exact create/update intent before sending it. A failed reply keeps the same
key/input for an explicit retry, including after reopening. Clearing an uncertain intent is a user
action with a warning to check the task board first. Unsaved text is page-local; save before leaving.
Saved tasks belong to the Host and survive package removal. No Agent, network or internal imports.

Scaffold from the distributed kit, copy this example's manifest/main/style files (exported as
`assets/isolated-task-editor`), and run `node scripts/check.mjs` followed by
`node scripts/package-capability.mjs . dist`. Inspect and install in Developer center's independent
test workspace. Approve private storage, task creation, scoped read and draft update permissions.
