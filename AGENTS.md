# For coding agents

To make someone's video, follow `.claude/skills/year-video/SKILL.md`.

- `yearvideo/` (Python) reads the data and writes `people/<name>/year.json`. `video/` (Remotion) draws it. `video/src/types.ts` describes the file between them.
- `people/` holds private data. It is gitignored: never commit it, copy from it into code, tests or docs, or upload it. Use `uv run year-video demo <name>` for examples.
- After changing code: `uv run pytest`, `npm run check` in `video/`, then draw stills for a few demo personas and look at them.
