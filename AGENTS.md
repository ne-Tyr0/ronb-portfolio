# Agent notes

- Stack: Astro 7 (static output), TypeScript strict, plain CSS with tokens. Versions are pinned in package.json.
- Before using an Astro API, check it against the installed version (node_modules/astro types and components), not memory.
- All design values come from `src/styles/tokens.css`. Do not hardcode colours, sizes, spacing, radii or durations elsewhere.
- Process and decisions: DESIGN.md (decision log) and PROGRESS.md (done, next, open). Read PROGRESS.md first when resuming.
- Content rule: only facts the owner supplied. Use [PLACEHOLDER] for anything missing.
- Cheap checks first: `npm run check`, `npm run build`, `npm run contrast`. Screenshots (`npm run shoot`) only at checkpoints.
