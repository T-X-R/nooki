# Note bundles

Version 1.1 requires Nooki 0.38.0. Install the ZIP, open its page, enter a title and choose Library
notes in the Host picker. The declared finite Job saves a combined copy under Library /
Collected notes. No model or network access is required.

The page starts, lists, observes, cancels and retries its own Jobs. Closing the page
keeps accepted work running. Reopening loads retained history without starting work.
An interrupted Job requires explicit retry; completed checkpoints are reused. Exact
start and retry requests are saved in private storage before submission, so a lost
reply can be retried without creating another Job or attempt. Library grants remain
subject to revocation. An installation change or data restore leaves old history
visible but disables page controls for those old execution identities.

The parent uses three sequential checkpoints: choose documents, run the dependent `assemble`
Job, publish the assembled note. The child reads only the approved snapshots and returns text.
The parent checkpoints that result before publication. A stopped child is retried only when the
user starts a new parent attempt; the same logical child/key is retained. Completing or cancelling
the parent stops unfinished children, and child history identifies the owning parent attempt.
The page displays both the saved collection and the child's prepared text. Individual checkpoint results must fit the
Host's 32 KiB limit. Choose short notes (24 KiB combined text maximum).

Package with `node scripts/package-capability.mjs examples/isolated-job-notes` from
the repository, or use the exported developer kit's packaging command. Final installed
multi-package, upgrade and authenticated Codex acceptance is recorded separately.
