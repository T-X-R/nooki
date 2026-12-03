# Chat notes

Version 1.1 requires Nooki 0.41.0. Select notes, enter a message, create an empty Codex chat and review
sending the message in the Host. Creation does not run a model. Confirmation shares this turn's
reply with the package; it may use existing chat context. Approved work is user-owned and can be
stopped in Tasks. Closing/removing this package does not cancel approved work.

The page retains the exact request before submission, reuses its key after uncertain replies,
saves the observation cursor, resumes its turn after reopening and publishes the answer into Library.
Transient read failures reconnect without sending another message. Refresh reads the same turn.
Snapshots replace the displayed state; intermediate event history is not replayed. A dismissed review sends
nothing. Source grants are checked at confirmation. New message is explicit; an uncertain creation
must be checked in Host chats before abandoning its key. No full conversation history is exposed.

Export the developer kit, copy `assets/isolated-chat` over its starter, then run `npm run check` and
`npm run pack`. The resulting format-2 ZIP uses the normal package import and permission review.
