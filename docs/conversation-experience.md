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

## Composer and permissions

The add menu lists Library documents, local attachments, usable skills and enabled command capabilities. Selecting a skill or capability adds it to the draft. The model panel loads the installed Codex catalog on demand and groups its supported reasoning and speed choices.

Ordinary Codex chats default to **Ask for approval**. Codex can edit its workspace and sends requests for extra access to the chat. **Approve for me** keeps the workspace sandbox and routes escalation to the Codex automatic reviewer. **Full access** runs with the local account’s filesystem and network access. Each submitted or queued turn captures its selected mode. Starting another chat resets the choice, and existing read-only preferences remain restrictive until the user chooses a mode.

Pending command, file and permission requests belong to the native connection and thread. Opening the conversation shows outstanding requests. Allowing a permissions request grants only the requested scope for that turn.

## Editing a message

Editing a user turn opens a separate branch with the same agent. The branch starts before that turn and sends the edited text as its next user message. The source chat, subsequent replies and unsent composer draft remain available. The first turn starts a fresh conversation. Codex forks through the preceding native turn. Claude Code and pi start fresh native sessions and receive the inherited transcript as historical context on the first prompt. Each branch restores the working documents captured before the selected turn when that snapshot exists.

Message actions copy the user's text or the agent's original Markdown. Library saving is available on generated file cards and in their previews.
