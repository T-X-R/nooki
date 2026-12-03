# Local music: selected audio and continuing playback

This independent format-2 package uses Nooki 0.31.0 to select a local WAV, MP3, M4A or AAC file
(up to 64 MiB), start playback after Host approval, and pause/resume or stop without AI or a Job.
The source file stays local and is not copied into the package or Library. Decoder support depends
on the actual file; unsupported or changed audio produces an error and requires another selection.

Leave the music page and the approved service keeps playing. Reopening observes the same service.
Play, Pause and Stop are immediate commands; Play resumes an existing paused service or starts the
file previously selected in the page. Selection alone never starts playback. The page stores the
exact service-start intent before submission and reuses it after an uncertain reply.

Disabling/removing the package or closing Nooki stops playback and releases selected file handles.
Reopening Nooki never autoplays; expired selections must be chosen again. A selected handle survives
page navigation while a same-installation runtime (such as playback) remains alive. Selecting another
file stops the old service; playback of the new file still requires an explicit Play action.

Copy this example's manifest, JS/CSS files and optional audio generator into a kit-created project:

```sh
node scripts/check.mjs
node scripts/package-capability.mjs . dist
```

The exported kit includes `pause.js`, the media/continuing-service types and the static packer.
Import the resulting ZIP into supported Nooki 0.31.0, approve storage, continuing services and reading/
playing selected local audio. Choose audio, then Play and confirm the Host service review. Pause and
Resume control that approved service without another Job or a second service start. The global Host
Services control can stop playback from any page.

For a synthetic local test file, run `node create-demo-audio.mjs`, then select `assets/calm.wav` through
the native picker. This original eight-note WAV is a local test input, not bundled in the ZIP; no
recording download or third-party license is involved. The runtime forcibly closes audio decoders on
stop; cleanup callbacks are advisory. Native core verification uses this file and actual package
modules; the final installed picker/codec/lifecycle acceptance remains in the consolidated pass.
