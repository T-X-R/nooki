# Local music: continuing-service example

This R05 example plays an original packaged chime in a separately authorized service. Leave its
page and playback continues; the Host Services control remains available to stop it. Package Play
and Stop commands return immediately without creating Jobs. A service start needs Host approval
for its continuing lifetime. Stopping, disabling/removing the package or quitting Nooki releases
playback. Restart leaves the prior receipt interrupted and never autoplays.

This is the packaged-audio stage, not complete M3 acceptance: local-file selection and pause/resume
remain in R12. No Agent or network connection is required. The music file is generated from original
notes by `create-demo-audio.mjs`; no downloaded recording or third-party license is involved.

Copy this example's manifest, JS/CSS files and audio generator into a kit-created project. Run:

```sh
node create-demo-audio.mjs
node scripts/check.mjs
node scripts/package-capability.mjs . dist
```

Install on supported Nooki 0.24.0, approve private storage and continuing services, then click Play
and confirm in the Host dialog. The page stores its exact request before starting and reuses the
same key after an uncertain reply. Navigating/reopening only observes existing services. A new Play
after stopping is an explicit new request. The runtime forcibly closes on stop; JavaScript cleanup
is not required to stop the audio decoder.
