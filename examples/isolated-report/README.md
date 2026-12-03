# Illustrated report

An independent package publishes a Markdown report with an original bundled PNG. The three bars
represent synthetic values 4, 8 and 6. Edit the title/body and publish. The Host validates the declared
image and embeds its bytes in the committed document; it remains visible in the editor, history and
retained source snapshots after package removal. It needs no Agent or network.

The page retains the draft and updates one document key. Dependency failure publishes no new document
revision. The example uses `dependencies: { chart: 'assets/chart.png' }` and the body placeholder
`![Sample chart]({{asset:chart}})`. The Native Host resolves the path only inside this package's declared
passive assets. It never fetches an arbitrary URL or filesystem path.

Copy the example source/generator into an exported-kit project, run `node create-chart.mjs`, then
`node scripts/check.mjs` and `node scripts/package-capability.mjs . dist`. Nooki 0.27.0+ is required.
The exported PNG and Markdown output are generated from local synthetic data. Producing the ZIP does
not authorize installation in a user profile.
