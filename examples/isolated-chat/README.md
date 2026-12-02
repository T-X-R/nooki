# Chat notes

Requires Nooki 0.39.0. Select notes, enter a message, create an empty Codex chat and review
sending the message in the Host. Creation does not run a model. Confirmation shares this turn's
reply with the package; it may use existing chat context. Approved work is user-owned and can be
stopped in Tasks. Closing/removing this package does not cancel approved work.

The page retains the exact request before submission, reuses its key after uncertain replies,
observes its turn after reopening and publishes the answer into Library. A dismissed review sends
nothing. Source grants are checked at confirmation. New message is explicit; an uncertain creation
must be checked in Host chats before abandoning its key. No full conversation history is exposed.

Export the developer kit, copy `assets/isolated-chat` over its starter, then run `npm run check` and
`npm run pack`. The resulting format-2 ZIP uses the normal package import and permission review.
