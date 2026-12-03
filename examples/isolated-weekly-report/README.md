# Weekly drafts

Nooki 0.40.0+ / format 2. Select Library snapshots, enter a title, weekday, time and IANA timezone,
then review the schedule in Nooki. Sources are fixed selected revisions, not an automatically expanding
folder. The Host authorizes one exact scoped Codex request per occurrence and only draft Job effects.
The Job checkpoints its generation and returns a structured report; it never publishes automatically.

Use Generate a draft now to preview the same generation with the ordinary per-run Codex review.
Refresh and select a completed draft to read it; publish explicitly to Library. Pending schedule/manual
requests keep stable keys across uncertain replies. Check existing schedules before discarding an
uncertain request. Pause/remove prevents future triggers; stop an active Job separately from Tasks.
Resume requires Host review and schedules the next future occurrence. Package version/permission,
selected grant or native execution policy changes suspend automatic execution pending fresh review.

Scheduling needs the main Nooki app to be active. Closing it or a polling interruption over one minute skips missed runs;
there is no OS daemon and no catch-up. Brief delays while the app is running may start within one
minute of the scheduled time, as shown in Host review. The timezone stays fixed across device timezone changes.
Nonexistent daylight-saving times are skipped; a repeated local time uses its first occurrence.

Export the kit and overlay `assets/isolated-weekly-report` on the starter. Run `npm run check` and
`npm run pack`, then use the normal ZIP import and permission review. Real Codex generation requires
the qualified native component and a configured account. Browser fixtures use synthetic results.
