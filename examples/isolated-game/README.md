# Pairs: an offline game with private saves

A small format-2 game for Nooki 0.20.0 or later. Match six pairs of cards in as few moves as possible.
It requires only private `storage`; no Agent, task, network, credentials or shared Library access is
used. The original geometric card-back PNG is packaged with the executable page.

Every move saves one absolute state before the board advances. A mismatch stays visible until
**Turn cards back**, so closing and reopening preserves exactly that board. Completing the last pair
saves the completed round and best score together. **New game** shuffles a new board and retains the
best score and completed-round count. Keyboard users can tab to cards and activate them normally;
revealed cards have accessible symbol names. Chinese and English copy follow the Host language.

A failed save keeps the proposed state and disables further moves. **Retry save** writes the same
value, including when the previous write committed but its reply was lost. Reopening reads whatever
the Host actually committed; it never applies a second score increment just for viewing the game.
No timer, persistent background service or cleanup callback is needed.

## Package from the exported kit

Scaffold with `scripts/create-capability.mjs`, copy `assets/isolated-game` into the project, and run:

```sh
node create-assets.mjs
node scripts/check.mjs
node scripts/package-capability.mjs . dist
```

The output is `example.isolated-game-1.0.0.capability.zip`. Import it into Nooki and review its single
private-storage permission. ZIP generation does not install the package.

`dataVersion: 1` and the private value's `schema: 1` describe the saved board. Compatible package
updates keep it through the Host lifecycle. A future schema change must declare a Host migration;
the example refuses an unknown or malformed save rather than silently replacing it. Disable/removal
stops the page. The Host's uninstall choice owns private-data retention; choosing to delete data
removes the saved board and scores. Full installed update/reinstall acceptance is consolidated with
the other reference packages.

The separate `assets/isolated-runtime-fixture` contains the deliberately unresponsive page used to
check native termination. It is not a game entry and should only be installed in a test profile.
