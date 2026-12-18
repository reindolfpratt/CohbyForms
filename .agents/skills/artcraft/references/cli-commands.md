# ArtCraft CLI commands (verified)

Verified on Ubuntu 24.04 x86_64 with photocraft-cli 0.24.6 and vectorcraft-cli 0.26.0.
Sources: getartcraft.com, craft.wiki/apps/photocraft/automation, and the CLIs' own `--help` / `commands` output.

Packages come from `https://github.com/storytold/<app>/releases/download/v<ver>/<app>-<ver>-linux-<arch>.deb`
(arch: `x86_64`, `aarch64`, `riscv64`; checksums in `SHA256SUMS.txt`). Binaries install to `/usr/bin/<app>-cli`.

## PhotoCraft (`photocraft-cli`): photos and raster images

Subcommands: `convert`, `info`, `run`, `batch`, `droplet`, `commands`, `mcp`, `serve`; `--version`.
`run` opens a file, applies `--cmd <id> --params '<json>'` steps in order, then writes `--out` (format from extension).
`--out` may not equal the input unless `--in-place` is given.

| Task | Command |
|---|---|
| Resize to 800px wide (keeps aspect) | `photocraft-cli run in.jpg --cmd image.imageSize --params '{"width":800}' --out artcraft-output/in-800w.png` |
| Crop (x, y, w, h in px) | `photocraft-cli run in.jpg --cmd image.crop --params '{"x":100,"y":100,"width":600,"height":400}' --out artcraft-output/in-crop.png` |
| Remove background (AI subject mask) | `photocraft-cli run in.jpg --cmd layer.removeBackground --out artcraft-output/in-nobg.png` (save as PNG to keep transparency) |
| Export / convert to PNG | `photocraft-cli convert in.psd artcraft-output/in.png` |
| Convert to JPEG/WebP with quality | `photocraft-cli convert in.png artcraft-output/in.jpg --quality 85` |
| Chain steps | `photocraft-cli run in.jpg --cmd image.crop --params '{...}' --cmd image.imageSize --params '{"width":800}' --out artcraft-output/out.png` |
| Inspect a file | `photocraft-cli info in.psd` |
| List / describe engine commands | `photocraft-cli commands` · `photocraft-cli commands image.imageSize` |

Parameter notes (from `photocraft-cli commands <id>`):
- `image.imageSize`: `width`, `height`, `units` (`px`/`pt`), `percent`, `resolution`, `resample` (default `bicubic`). Give one side to keep proportions.
- `image.crop`: `x`,`y`,`width`,`height` (all four or none = crop to selection), optional `targetWidth`/`targetHeight`, `angle`.
- `layer.removeBackground`: `sampleAllLayers` (false), `refine` (true). Flattened output warns that masks are not kept.
- Other useful IDs: `image.canvasSize`, `image.trim`, `select.subject`.

## VectorCraft (`vectorcraft-cli`): vector, SVG, PDF

Subcommands: `convert`, `run`, `info`, `thumbnail`, `commands`, `mcp`, `bench`, `perf`; `--version`.
Raster size flags for `convert`/`run`: `--width N` (wins) or `--height N` (other side in proportion), `--ppi N`, `--scale N`;
`--background transparent|none|white|black|#rrggbb`.

| Task | Command |
|---|---|
| Export SVG → PDF | `vectorcraft-cli convert logo.svg artcraft-output/logo.pdf` |
| Export SVG/PDF → PNG 800px wide | `vectorcraft-cli convert logo.svg artcraft-output/logo-800w.png --width 800 --background white` |
| Export PDF → SVG | `vectorcraft-cli convert logo.pdf artcraft-output/logo.svg` (`--outline-text` for text as paths) |
| One artboard / page range | `--artboard 0` (0-based) or `--range "1-3,5"` (1-based) |
| Run commands then export | `vectorcraft-cli run --in logo.svg --cmd <id> --params '<json>' --export artcraft-output/out.pdf` |
| Thumbnail | `vectorcraft-cli thumbnail --size 256 logo.svg artcraft-output/thumb.png` |
| List engine commands (JSON) | `vectorcraft-cli commands` |
