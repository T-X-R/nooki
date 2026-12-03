# Notes and follow-up

This format-2 reference package uses only the injected isolated SDK. Its complete path is:
select Library snapshots → Host-reviewed Codex notes → observe questions/progress/cancel → edit and
save → publish/open in the Library → create a sourced todo → attach retained notes to a selected task
→ explicitly delegate independent work or hand a draft to chat. Task creation/attachment does not
start execution; chat handoff does not send. Host questions and all approvals stay outside the package.

It requires Nooki 0.44.2 on the qualified native runtime, with a configured dedicated Codex component
for generation. An unavailable component/login is shown explicitly. There is no alternate Agent,
ordinary chat or model-client fallback. Declared permissions must be approved during installation.

The package retains one workflow in private storage. Exact requests and keys are saved before effects;
reopening observes the same run, and uncertain replies reuse the same intent. Cancellation reports the
native observed state. Selected inputs and the Agent request remain fixed after preparing generation.
After a terminal result, **Prepare another request** unlocks the inputs and uses a fresh request key.
Current notes remain available until the new result arrives; published notes, tasks and original run
records remain retained. An uncertain or running request must be reconciled before starting another.
Save editor changes before leaving. Publishing again updates the same Library note. Follow-up actions
retain their original submitted text even if the editor later changes. Independent delegated tasks
survive package removal; use the task board to answer questions, observe or stop them.

Export the kit, scaffold a project, copy this example (exported as `assets/isolated-work`) over its
`manifest.json`, `main.js`, and `style.css`, then run `node scripts/check.mjs` and
`node scripts/package-capability.mjs . dist`. Building does not install or execute it.

Core checks use synthetic data and responses. Installed/authenticated Codex, source removal,
long-running and complete lifecycle acceptance remain in the final assembled-toolbox pass.
