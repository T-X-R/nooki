# Home conversations

A person opening the desktop app should be able to read their recent work, send a message to a chosen agent, and follow its progress. This design covers ordinary conversations with Codex, Claude Code and pi. Board tasks have their own lifecycle.

## Loading and reconnecting

Reuse the live Codex socket. Resolve history ownership and the first page in one native read. The supported Codex API returns the full history. Trim the desktop response to the latest 30 turns and keep the existing cursor for older pages. To reconcile a request, search one native snapshot for the receipt or client message ID. An unknown outcome only reconnects to the original execution.

Opening one native session reads that session's worker snapshots. The first sidebar page carries summaries from Claude and pi, and later Codex pages omit those rows. Reopening the sidebar can paint its last in-memory page while refreshing. Terminal job transitions refresh the transcript. Open the model picker to fetch the catalog.

Verify the history window, archived sessions, old cursors and interrupted turns. Measure native history reads separately from inference latency. A 175-turn fixture must locate the oldest request or reject a missing one with one full read per lookup and zero new model turns.

## Follow-up messages

A running ordinary chat offers Stop and, when text is present, Queue message. Each entry retains its thread, text, attachment selection, skills and turn options. The composer shows pending messages in order and allows withdrawal before dispatch. Completion releases one follow-up. Failure, cancellation, interruption or failed admission pauses the queue until the user explicitly resumes it. The accepted task owns execution and recovery.

The queue belongs to the app window and continues when navigating between pages. Closing the window discards unsent entries. Submitted requests retain the existing durable receipts. Verify interleaved chats, withdrawal, manual stop and resume, as well as exactly-once admission within the window.

## Reading progress

Preserve each text segment before a tool call, retain the tool's ID through completion and write the final answer to the final segment. Live snapshots and reopened transcripts use the same order. Keep the finished process collapsed and the answer visible. Existing transcripts retain the history their adapters recorded.

## Choosing an agent

New conversations inherit the app's configured default. The composer can override that choice for one new thread using an installed, supported adapter. The host validates the choice. Existing sessions show their bound agent. Codex model, effort, speed and permission controls apply to Codex turns. Verify a Claude override leaves the next new chat on the original default.
