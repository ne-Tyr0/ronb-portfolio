# Agent notes

- Stack: Astro 7 (static output), TypeScript strict, plain CSS with tokens. Versions are pinned in package.json.
- The bench draft (src/scripts/bench3d) draws with three.js; its motion is Rust (engine/). After a change there or in layout.js: `npm run engine`, then `npm run engine-check`. engine-check also looks for things going through one another (scripts/phase-check.mjs): run it after moving anything in layout.js, moves.js or leaves.js. The robots' meshes are sculpted in Rust too (engine/models): `npm run models [part]`. The built engine.wasm and robots.bin are committed: CI has no Rust.
- Ronsole's films: `node scripts/ronsole-tour.mjs` (the handheld); `--window` films the whole site, which nothing shows now. They film the live site.
- To look at the bench: `node scripts/bench-look.mjs out.png 1280x800 phone:4 '~console:3'` after a build (its first lines say how). `LIVE=1` before it looks under the live address, where the blog lets itself be framed. One browser at a time: this computer runs out of memory.
- The blog's posts and pictures in the bench's journal are a copy: `npm run archive` fetches them again (src/data/archive.json, src/assets/archive). The repository is public: look at each new picture before committing it.
- Before using an Astro API, check it against the installed version (node_modules/astro types and components), not memory.
- All design values come from `src/styles/tokens.css`. Do not hardcode colours, sizes, spacing, radii or durations elsewhere.
- Notes: read PROGRESS.md first when resuming (now, next, open), then DESIGN.md (what holds today). Both stay short. The full decision log is design/log.md and what was done is design/progress-log.md: never read those whole. Find a section with `grep -n "^##" design/log.md` and read only its lines. `DESIGN.md "Title"` in a code comment means that section of design/log.md.
- Committing and pushing: `npm run ship -- "Title" "Body" "Trailer"` checks and commits; `--push` also runs the slow checks, pushes to main, watches the deploy and opens the live pages; `--at "YYYY-MM-DD HH:MM"` pushes at that time; `--dry` only checks. Run `--push` in the background: once it says so, the files may be changed again while it checks a copy of the build and deploys. Commit only when asked; every push needs the owner's yes. Do not run its checks by hand as well.
- Content rule: only facts the owner supplied. Use [PLACEHOLDER] for anything missing.
- Cheap checks first: `npm run check`, `npm run build`, `npm run contrast`. Screenshots (`npm run shoot`) only at checkpoints.
