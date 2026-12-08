# PROGRESS

Working brief: see DESIGN.md "Process". Phases are gated; nothing advances without approval.

## Current phase
Phase 4 (2026-12-06): shipped to GitHub Pages at https://ne-tyr0.github.io/ronb-portfolio/ with placeholders. Every push to main runs the checks and deploys only if they pass. Next: owner review of Phase 3 and real content. Checks: `npm run build`, then `npm run audit` and `npm run perf`; shots: `npm run shoot -- home:night home:day`.

## Done
- 2026-12-08 Navigation draft: collapsible side panel (not pushed), after the owner rejected round 2 as inconsistent and the masthead as a copy. A rail down the left edge from 1280 px (mark, toggle, section numbers, the current section up the spine, Night / Day) whose ground starts exactly at the hero's bottom edge, so it never cuts the hero; the toggle unfolds the contents beside it. On phones, Sections opens the same panel. Fixed on the way: the draft's marker attribute stopped the hero scene from starting. Checks pass. Details in DESIGN.md "Navigation: collapsible side panel draft".
- 2026-12-08 Navigation bar drafts, round 2 (not pushed): on the real home page, picked with `?nav=` or the picker at the bottom. A Masthead (after niccolomiranda.com, a full-screen index with the current section struck through), B Index bar (today's bar in ruled numbered cells with a reading line), C Corners (no bar, marks in the screen's corners). All three fix the hero being cut: clear over the hero, out of the way while scrolling down, a strip of the page's ground past it. Checked at three widths in both modes; audit passes for each. Recommendation A. Details in DESIGN.md "Navigation bar drafts, round 2".
- 2026-12-08 Disk black hole in the hero (the owner's black hole upgrade): the approved Disk look, traced once per size in a worker and read from textures each frame; the switch morphs the tilted disk into the orbit drawing. Shader programs link in parallel, so nothing compiles on the page's thread. Fixed on the way: Windows checkouts (CRLF) built a blank Night hero locally since the shader minifier landed; the deployed site was not affected. All checks and budgets pass; JS 12.8 KB gzipped (10.9 on the page, 1.9 in the worker). Details and measurements in DESIGN.md "Disk black hole in the hero".
- 2026-12-07 Navigation bar in the site: fixed at the top, clear over the hero and solid once the page moves, the five sections with the current one marked from 1280 px, a Menu list below that. Audit, contrast and JS budget pass. (The switch latency it reported as over 200 ms was measured on a broken local build; corrected 2026-12-08: 88 to 112 ms.) Details in DESIGN.md "Navigation bar". The hardware navigation mockup is rejected.
- 2026-12-07 Navigation mockup (design/nav-mockup/, not shipped), in Graphite on the mock site page. Radio: the faceplate that drops from the top of the hero with presets that list their contents (pull or press), the tuner that follows your reading past the hero, and the console (/ or Ctrl K, keys 0 to 5). Orbit, on its own: the sections as labelled bodies around the black hole, and a corner instrument with the map. Switches for Radio or Orbit and an 86% or 70% drop. Every control checked by script at 1440, 768 and 390 in both modes. Details in DESIGN.md "Navigation mockup".
- 2026-12-07 Look board section 3: the tactile radio in three fixed greys (Graphite, Aluminium, Chalk), each on the Night and Day pages, amber the only colour; recommendation Graphite. Navigation research on eight sites and patterns, with ideas for this site. Details in DESIGN.md "Radio in one colour" and "Navigation research".
- 2026-12-07 Navigation look-and-feel board (design/look/, not shipped): one key at four levels of realism, four kinds of panel hardware (Apollo, Shuttle, Dragon, radio) each working with its own way to pick, and sketches of the hero drop and the side tab. Checked at 1440, 768 and 390 in both modes. Disk judged better than today's ring for the site. Details in DESIGN.md "Navigation look and feel" and "Disk or today's ring".
- 2026-12-07 Black hole and navigation drafts (design/, not shipped). Black hole: one traced image shown five ways (Today, Disk, EHT, Dots, ASCII), all 60 fps at 1x and at the adapted 1.5x. Navigation: today's masthead plus four drafts (Trajectory, Altimeter, Console, Dock) on a mock page, checked at three widths in both modes. Recommendations in DESIGN.md "Black hole study" and "Navigation drafts". `node design/tools/copy-fonts.mjs` restores the drafts' fonts after a fresh install.
- 2026-12-07 Hero quality pass (owner approved steps 5 to 9): deep starfield bent into arcs by the lens, an optical photon ring with beaming and a soft shadow, mipmapped lensed name and dithered glows (WebGL2), a spring-driven lens, ink bleed on Day's drafting. Shaders minified at build: landing JS 9.2 KB. Still 60 fps at 1x and at the adapted 1.5x. Details in DESIGN.md "Quality pass".
- 2026-12-07 Adaptive density (owner approved): the hero renders at the screen's density and steps down (1.5, 1.25, 1) only when frames drop at rest; a step that does not help is undone. This laptop at 2x settles at 1.5x: 60 fps idle and 59 switching (was 30 to 34 in the same session). 1x unchanged. Details in DESIGN.md "Adaptive density".
- 2026-12-07 Hero performance pass (owner approved steps 1 to 4): `npm run bench`; the scene reads textures only where the name and drafting are and compiles per state; Day's exposure on the GPU; colour roles switch at once while the hero crossfades fixed layers. 1x: 60 fps idle and switching (was 14 to 19 while switching). 2x on the laptop's GPU: 36 to 53 fps (was 10 to 14). Fixed on the way: drafting labels sometimes in a fallback font; a faint grey print panel at night. Numbers in DESIGN.md "Hero performance pass".
- 2026-12-07 Deploy job retries once after a minute when GitHub's Pages service rejects a deployment.
- 2026-12-06 Hero declines software-only WebGL (no usable GPU): static hero instead of an 11 fps scene. `npm run perf` checks it with the GPU disabled.
- 2026-12-06 First deploy: public repository on GitHub Pages; deploy job gated on the checks; history starts at one clean commit (the full working history is kept on a local branch).
- 2026-12-06 Phase 4: `npm run audit` (axe, pixel contrast over the hero, keyboard) and `npm run perf` (budgets, no-WebGL and reduced-motion fallbacks) pass. Skip link, 404, base-path-safe links, share meta and og.jpg, robots.txt, README, CI workflow. Privacy pass over the docs and code comments.
- 2026-12-06 05 Transmit: form disabled while forwarding is on hold, RBF tag pinned to the button, Elsewhere channels, colophon. RbfTag.astro retired.
- 2026-12-06 04 Profile: tilted crew card (portrait placeholder, role, callsign, now building) beside the profile sheet. Data in src/data/profile.ts.
- 2026-12-06 03 Experiments: three trays (posts 4:5, games 16:10, skills as SKILL.md frontmatter), shared .fig plate class, h4 reset. Placeholders in src/data/experiments.ts.
- 2026-12-06 Hazard tape on Missions (in palette, removes itself when no placeholders remain). 02 Logbook, three placeholder entries in src/data/logbook.ts.
- 2026-12-06 Phase 2 approved. Phase 3: Missions (lead plus pair, plate role, corner ticks, hero status links to Thwip). Content in src/data/missions.ts. Two critique rounds.
- 2026-12-06 Phase 0 audit and intake (DESIGN.md "Phase 0 audit", "Phase 0 answers").
- 2026-12-06 Phase 1 briefs; owner picked A, Flight Manual. Placeholder image removed (not the owner's).
- 2026-12-06 Owner rejected the light Flight Manual (too basic, wants dark). Three live dark hero frames built in design/frames/.
- 2026-12-06 Phase 2: Astro 7 rebuild, tokens.css, contrast check, refit SVG mark and favicon, /specimen, cover hero, shoot script with overflow check. Two critique rounds.
- 2026-12-06 Direction picked: Night = Event Horizon, Day = Cyanotype, Low data = Live Orbit. Owner approved the three fixes.
- 2026-12-06 Day display face: serif (A). Sans variant and `?face=` switch removed.
- 2026-12-06 Owner: modes felt like three websites, switching not smooth. Rebuilt as one composition and one WebGL scene that morphs lens to orbit; Live Orbit and the Low data button removed; registered colour roles transition; switch thumb, hovers, entrance and scroll details added.
- 2026-12-06 Phase 2 redo: per-mode tokens, before-paint mode selection, masthead switch, shared hero with code-split effects, Low data at 1 Hz, Day reading sections on paper, specimen generated from tokens, Day serif and sans variants. One critique round (DESIGN.md).

## Next
1. Owner comments on the side panel draft (`?nav=side`; open questions in DESIGN.md: side, names on the rail, pinned or not). Once approved it replaces the live bar, the picker is deleted, and it ships.
2. Owner reviews the live site and Phase 3.
3. Content from the owner (see open decisions); each piece that lands removes a [PLACEHOLDER], and the hazard tape goes when Missions has none.

## Open decisions
- Missions content: for Thwip, Abante Minds and ORBIT, a one-liner, role, stack, outcome, repo link and a screenshot; Abante Minds and ORBIT status. [PLACEHOLDER] until supplied.
- Missions order: Thwip leads because the hero names it. Owner may prefer best finished work first.
- Experiments: pieces for each tray (posts, games with play links, skill names and descriptions), Instagram and skills repository links.
- Profile: learning, skills, awards, CV; keep or drop the callsign Romeo Alpha.
- Logbook: no entries yet (owner: use placeholders). First real entry turns it into an MDX collection.
- Portrait: on hold until a professional photo exists. The plate shows [PORTRAIT].
- Message forwarding: on hold (owner). Pick a free form service; the owner creates the account; then set `endpoint` in src/data/transmit.ts.
- Channels: GitHub and Instagram links; LinkedIn only if the owner has one.
- Cyanotype dark mode: test in Phase 3 or drop.
- Domain: romeoalpha.dev (+ ronaraneta.dev redirect) shortlisted, not registered (a domain costs money each year). If added, set it in the repository's Pages settings; the build follows.
- Perf timing on the owner's laptop varies with its state: on the evening of 2026-12-06 both the old and new builds missed the switch budget (about 700 ms throttled, against 104 to 184 ms earlier that day). Re-run `npm run perf` with the machine idle and plugged in before reading timing; compare builds back to back in one session. On 2026-12-07 the switch measured 352 to 384 ms throttled (previous build 712 to 928 ms in the same session): still over its 200 ms budget. Correction 2026-12-08: local builds from CRLF files had broken shaders, so local timings before that date are suspect; with the build fixed the switch is 88 to 112 ms (last commit) and 88 to 120 ms (Disk).
- License: none yet, so all rights are reserved by default. Owner may pick one for the code.
