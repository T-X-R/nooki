# Development contract source

When using this skill directly from the Nooki repository, read the canonical [Capability Contract](../../../packages/capability-contract/README.md) and [TypeScript types](../../../packages/capability-contract/src/index.ts). For task lifecycle and archive format, read [Infrastructure](../../../INFRASTRUCTURE.md).

The development-kit build replaces this pointer with the complete contract and includes the types, UI and packaging tools. Exported and installed skills work without the Nooki repository.


## Capability identity icons (Nooki 0.45.0+)

Format-2 manifests may declare an optional `icon` as a built-in name or a path to a declared
`assets/*.svg` or `assets/*.png` resource. Set `minPlatformVersion` to `0.45.0` or later when using
this field. For example:

```json
{
  "icon": "assets/icon.svg",
  "assets": { "assets/icon.svg": "image/svg+xml" }
}
```

Create an icon that represents the capability's function and remains recognizable at 20–32 px.
The scaffold creates an ID-based geometric starting mark; replace it during capability authoring.
Keep the same identity on ordinary package updates. The packer never calls an image service.
Check the icon in both light and dark themes. SVG `currentColor` is normalized to a fixed midtone for image rendering; explicit hexadecimal colors are preferred.
Use a square `viewBox` (for example `0 0 24 24`), explicit hexadecimal colors, and simple shapes.
Supported SVG tags are `svg`, `g`, `path`, `rect`, `circle`, `ellipse`, `line`, `polyline`, and `polygon`.
The root must declare `xmlns="http://www.w3.org/2000/svg"` and `viewBox`. Scripts, styles, text,
external resources, entities, animation and references are rejected. Use paths for any lettering.
An SVG or PNG icon is limited to 32 KiB; PNG dimensions are at most 1024 × 1024. `npm run check`
and `npm run pack` validate icon bytes and declarations without executing package code.

Built-in names: `document`, `pencil-2`, `magic-wand`, `chat`, `cards`, `notebook`, `presentation`,
`checklist`, `text`, `chart`, `code`, and `music`. Legacy `file-text` remains an alias of `document`.
Legacy format-1 manifests may retain built-in names; asset paths are a format-2 feature.

Nooki displays the same identity in the sidebar, capability catalog and access-management UI.
User overrides take priority over the package icon, are local preferences keyed by package ID,
and survive package updates. The user can choose a built-in symbol, upload SVG/PNG/JPEG/WebP,
or restore the package default from the capability's menu. Uploads are decoded to a 128 × 128 PNG.
Missing or unusable icons fall back to the package name's short mark and an ID-derived stable color.
Old archives without an icon remain valid; absence never prevents installation.
