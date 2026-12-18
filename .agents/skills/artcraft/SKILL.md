---
name: artcraft
description: "Use only when I ask for image, photo, vector or design editing with ArtCraft, or type /artcraft."
---

# ArtCraft (on demand)

ArtCraft's PhotoCraft (raster/photo) and VectorCraft (vector/SVG/PDF) ship headless CLIs:
`photocraft-cli` and `vectorcraft-cli`. Nothing is installed at session start; install only when this skill runs.

## Steps

1. **Check if installed.** Pick the app the job needs (photos/raster → `photocraft`, vector/SVG/PDF → `vectorcraft`):
   ```bash
   command -v photocraft-cli && photocraft-cli --version
   command -v vectorcraft-cli && vectorcraft-cli --version
   ```
2. **Install if missing.** Run the bundled script for only the app(s) needed (idempotent, ~250-300 MB download each):
   ```bash
   bash .agents/skills/artcraft/scripts/install.sh photocraft    # or: vectorcraft, or both (no args)
   ```
3. **Do the job headless** using the verified commands in [references/cli-commands.md](references/cli-commands.md).
   For anything not listed there, look up the engine command and its parameters on the installed CLI
   (`photocraft-cli commands`, `photocraft-cli commands <id>`, `vectorcraft-cli commands`) rather than guessing.
4. **Save outputs to `./artcraft-output/`** (create it with `mkdir -p artcraft-output`). Never overwrite the
   user's input file. Report every output's full path, plus its dimensions/format (`file <path>`).

## Rules

- Never add ArtCraft to the environment setup script, AGENTS.md, or any session-start hook.
- Do not commit files in `artcraft-output/` unless asked.
- If install fails (no network to github.com, no apt-get), say so and stop; don't fall back to other tools silently.
