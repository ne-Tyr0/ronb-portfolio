# DESIGN

Decision log for the portfolio of Ron Araneta. Every decision gets a one-line reason. Provisional items are marked.

## Process
- Gated phases: 0 audit, 1 direction, 2 system and art direction, 3 build with critique loop, 4 polish and ship.
- Free static hosting only. No paid fonts, APIs or services.
- Budgets: LCP < 2.5s, CLS < 0.1, INP < 200ms, landing JS < ~170KB gz, 60fps interaction.
- Content rule: only owner-supplied facts. Missing content is [PLACEHOLDER].

## Carried over from earlier discussion (provisional)
| Decision | Reason |
|---|---|
| Brand name "Ron Araneta" | The name the owner goes by; a name outlasts a handle like "Ron-dev". |
| TA monogram kept as mark | Owner's own mark (T + A). Needs a vector source; current file is a 4096px PNG. |
| Domain shortlist: romeoalpha.dev, redirect from ronaraneta.dev | "Romeo Alpha" is R.A. in the radio alphabet; memorable, ties to a comms idea. Not registered. |
| Owner is in high school | Keep location vague, no school name, contact via form not raw email. |

## Phase 0 audit (2026-12-06)
- Stack: Next.js 16.2.6 App Router, React 19.2.4, TypeScript strict, Tailwind v4 (CSS-first), ESLint 9 flat config. No static export configured.
- Structure: one route (app/page.tsx), root layout, globals.css. public/ holds 5 unused template SVGs and the TA favicon. No components, content, tokens, tests or CI.
- Generic: Geist (create-next-app default) loaded, then overridden by Arial in globals.css. Default light/dark variables conflict with hardcoded #141414 page. Centered "My Portfolio" heading. Metadata description "Built with Next.js". Template README.
- Asset gap: no vector mark. Favicon is 1.4MB, light grey on transparent, invisible on light tabs.
- Worth keeping: the mark, strict TS, Tailwind v4 token approach. Framework choice reopens in Phase 1.

## Phase 0 answers (2026-12-06)
Owner accepted all defaults except content:
- Remember: "A high-school builder making software for space science." Action: see work, then contact. No resume yet.
- Audience: space-tech founders and researchers, then internship recruiters, then freelance clients.
- Mood: modern, clean, stylish, NASA-inspired, terminal-like. Never sci-fi or gamer, never cute. (Lifted by the owner on 2026-12-11 for the redesign: see "Redesign brief".)
- NASA flavour: 1975 NASA Graphics Standards Manual as the system, mission-control terminal as the voice.
- Blue is a candidate, not required. One fast site plus one optional heavy moment (no two-mode split).
- Content: mark supplied as two SVGs (design/source/). Photo on hold. The placeholder image (black-hole figure) turned out not to be the owner's work: deleted in Phase 2, never ships. Project details still [PLACEHOLDER].
- Owner likes Kenza's swinging ID card but wants a less common alternative.

Mark files: both are VTracer auto-traces of the PNG. Light: 545 paths, 340KB, includes anti-alias halo shades. Dark: 2 paths, 170KB, staircase edges. Neither is shippable. Plan: refit a clean SVG (target under 4KB) from the 4096px source in Phase 2 and show an overlay for approval.

## Phase 1 proposals (A picked 2026-12-06)

### A. Flight Manual (refined Ground Station, recommended)
- Vision: the site reads like the flight manual of a mission that has not launched yet. A visitor should feel precision and seriousness, think "this person documents their work like a space program", and remember the red tag they pulled. Everything serves one idea: early work, documented with flight-grade care.
- Palette (whiteprint, from diazo engineering prints): paper ground oklch(0.975 0.006 255); surface oklch(0.952 0.01 255); ink is deep prussian blue, not black, oklch(0.27 0.09 262); muted oklch(0.50 0.05 262); rules oklch(0.85 0.03 260); one accent, Remove-Before-Flight red oklch(0.58 0.20 27), used only for the tag and live states. Blue carries 30 percent as ink, red 10 percent.
- Atmosphere: flat print. No gradients, glow or grain. Hairline rules, registration marks, sheet numbers, title blocks. Imagery as captioned plates (Fig. n) with a fixed 4:3 crop.
- Type: Archivo variable (wdth 62 to 125) for display and body, expanded widths for headings like aerospace labelling; Fragment Mono (a monospaced Helvetica) for the terminal voice, so mono and grotesque share Swiss DNA.
- Grid: 12 columns. Columns 1 to 3 are a margin rail (sheet code, section number, margin notes); content spans 4 to 11, spanned unevenly per section. Mobile: 4 columns, rail notes move inline above content.
- Motion: mechanical, 150 to 250ms ease-out, no bounce. Page changes via View Transitions. Reduced motion: transitions off, tag static.
- Signature: a Remove Before Flight tag hanging from the header on a cord, simulated with a small verlet rope (vanilla TS, about 3KB). Drag to swing. Pull past a threshold and it detaches, opening the Transmit sheet. Back of the tag is the crew card. Fallback: a static tag that is a plain link.
- Optional dark: cyanotype inversion (prussian ground, paper-white lines), only if it survives Phase 2 testing.

### B. Event Horizon
- Vision: built from the owner's own black-hole painting. The visitor feels pulled in, thinks "this person is serious about astrophysics", remembers light bending around the name.
- Palette (sampled from the painting): ground oklch(0.13 0.015 262); surface oklch(0.19 0.03 262); text accretion cream oklch(0.93 0.03 80); muted oklch(0.66 0.025 250); accent nebula blue oklch(0.62 0.09 258). Dark only.
- Type: Instrument Serif display against Martian Mono (variable width) for data.
- Grid: full-bleed hero, then a narrow reading column with a fixed terminal command bar (missions, log, transmit).
- Motion: slow and gravitational, 300 to 400ms ease-out.
- Signature: real-time Schwarzschild lensing in one WebGL2 fragment shader over a pre-rendered starfield texture (no particles), loaded after first paint. Fallback: static AVIF render.
- Risk: space-black-and-stars is the most common space portfolio look. Only restraint saves it.

### Stack (both)
- Rebuild on Astro with TypeScript strict, static output. Reason: content site, zero JS by default, islands only where the signature needs it, MDX for the logbook, built-in image pipeline. Next.js static export still ships the React runtime for no benefit here.
- Fonts via Fontsource, self-hosted and subset. Host on Cloudflare Pages free tier (GitHub Pages as fallback).
- Versions pinned and APIs checked against current docs at setup.
- Migration: the repo is a scaffold, so nothing to port except the mark, docs and AGENTS.md (rewrite its Next.js warning for Astro).

### ID card alternatives (for the profile object)
1. Remove Before Flight tag (recommended, used in A): swings like a lanyard, but it is an aerospace object with meaning; pulling it means "ready".
2. Crew patch: an embroidered-style SVG patch (crews design their own), drag to rotate, flip for details.
3. Hollerith punch card: the owner's details literally encoded as holes, flip to decode. Nerdy, accurate, quiet.
4. The communicator, redrawn as flat machined hardware. Strong but heavy: it tries to be menu, profile and contact at once.

## Phase 1 decision (2026-12-06)
- Direction A, Flight Manual. B is dropped.
- The placeholder portrait was not the owner's image. Removed; it never ships and stays out of the published history.
- Profile object was not picked explicitly, so A's default stands: the Remove Before Flight tag.

## Phase 2: system and art direction (2026-12-06)

### Stack
| Decision | Reason |
|---|---|
| Astro 7.4.13, static output | Content site with zero JS by default. The only island planned is the tag physics in Phase 3. |
| TypeScript 6.0.3, not 7.0.2 | @astrojs/check 0.9.12 declares typescript ^5 or ^6. 7 is outside the peer range. |
| Plain CSS: tokens.css, base.css, scoped component styles. No Tailwind. | The brief wants every value traceable to one file. Utility classes would scatter values into markup. |
| Fontsource, self-hosted: Archivo Variable 5.3.0 (wdth axis), Fragment Mono 5.3.0 | Free, no third-party request, pinned. The Latin Archivo woff2 is preloaded because the hero name is the LCP element. |
| playwright-core driving the installed Edge for screenshots | No browser download. `npm run shoot` also lists any element that overflows the viewport. |

### Colour
Values live in tokens.css. Every neutral is tinted to hue 255 to 262 (prussian blue). No pure grey, black or white.

| Token | OKLCH | Reason |
|---|---|---|
| paper | 0.975 0.006 255 | Cool print paper. The ground, about 60% of any screen. |
| sheet | 0.952 0.010 255 | A second sheet laid on the first. Enough step to read as a surface without a border. |
| ink | 0.27 0.09 262 | Prussian blue in place of black: the whiteprint idea. 14.18:1 on paper. |
| muted | 0.47 0.05 262 | The brief said 0.50 (5.59:1). Muted text is mostly 13px labels, so it was darkened for margin: 6.36:1 on paper, 5.95:1 on sheet. |
| rule | 0.86 0.025 258 | Hairlines. Decorative, so no contrast requirement. |
| rule-strong | 0.62 0.045 260 | Form borders and leaders. 3.39:1, above the 3:1 non-text minimum. |
| rbf | 0.55 0.20 27 | The brief said 0.58, which fails as text (4.40:1 on paper). 0.56 passed paper but failed sheet (4.48:1), caught in the round 2 critique. 0.55 passes all: 5.00 paper, 4.67 sheet, 5.14 under tag text. |
| on-rbf | 0.985 0.004 27 | Tag lettering. Warm white so it reads as printed on the red. |

- `npm run contrast` checks every pair the design uses and exits non-zero on any miss.
- favicon.svg and the theme-color meta repeat #0c2352 and #f4f7fb as hex because neither can read CSS variables. Change them with ink or paper.

### Type
- Archivo for everything human, Fragment Mono for everything machine. Both come from the grotesque tradition, so the pair reads as one Swiss system.
- Widths: 125% display (like stencilled flight hardware labels), 112% labels and nav, 100% body, 75% only on the tag. Real RBF streamers use condensed lettering, and 125% did not fit the tag.
- Scale: ratio 1.25 from a 17px base. A small ratio keeps body, lede and headings close, the way a technical manual's hierarchy stays quiet. The one big jump is the hero name, a separate fluid display step from 52 to 126px. Its floor went from 42 to 52px after the first 390px shot read too small against the lede.
- Leading: 0.95 display caps, 1.15 headings, 1.45 lede, 1.6 body. Measure 66ch.

### Space, grid, shape, motion
- Space: 4px base, ten steps from 4 to 128px. Every margin and gap uses a step.
- Grid: 4 columns under 48rem, 12 from 48rem. Max width 90rem (1440).
- Breakpoints: 48rem (12 columns) and 80rem (margin rail in columns 1 to 3). Between them the rail runs as a row above the content. Below 1280 the rail's three columns left the contents list too narrow: notes wrapped at 768 and would at 1024. Media queries cannot read custom properties, so these two literals are the only ones allowed outside tokens.css.
- Radius 2px everywhere. Machined, not soft (the rounded radio was rejected as toy UI).
- One hairline border, one strong ink border. One shadow, only on physical objects (the tag), never on panels.
- Motion: 150, 250 and 400ms on one ease-out curve, no bounce. Reduced motion sets all three to 0.
- Optical tokens (code size, underline offset, leader rise, focus ring) and object sizes (mark, tag) also live in tokens.css. Audit by grep for literal sizes, colours and durations outside tokens.css: only geometry (100%, 50%), the sr-only utility and the specimen's data table remain.

### Mark
- Refit from the 4096px PNG with design/tools/refit_mark.py: alpha mask, contours, Douglas-Peucker, Catmull-Rom cubics, corners over 55 degrees kept sharp.
- Tested tolerance 1.5 to 10. Chosen 8: 4,360 bytes (2,016 gzipped), 126 segments, IoU 0.9965, max deviation 6.4px of 4096 (0.16%). At 10 the deviation jumps to 17.4px, so 8 is the knee.
- Inline SVG on currentColor, so it takes ink or paper from context. Overlay proof on /specimen: source in red under the refit.
- The VTracer files stay in design/source/ as reference only.

### Hero (cover sheet)
- The cover is sheet 00 of the manual: masthead (mark and name), margin rail (sheet code, live status), the name, lede, a contents list with dotted leaders, and an engineering title block (Doc, Title, Rev, Status, Sheet).
- The RBF tag hangs from the masthead rule at the right margin. Static in Phase 2 and a plain link to #transmit. The rope physics island is Phase 3.
- Red appears twice on the cover: the tag and the live dot.

### Critique log
- Round 1: tag text clipped under the grommet; cover crop marks read as glitches beside the title block; masthead meta repeated the title block; rail and eyebrow misaligned; mobile title block had empty cells; mobile name too small; specimen table borders broken by a flex cell; width demo wrapped; token names forced to uppercase.
- Round 2: at 768 the tag touched ARANETA, contents notes and the rail status wrapped, "RA-01" broke across two lines; the specimen overflowed (461px wide at 390, 828px at 768) from the type ladder; stale "42 to 126" label; primary button label wrapped; red on sheet at 4.48:1; rail items off baseline by 3px; literal sizes in component files.
- All fixed. Overflow is now checked on every shoot.

## Dark direction frames (2026-12-06)
Three directions in a row missed when described in words, so these are rendered, live hero frames in design/frames/ (open index.html via the "frames" preview, or `node design/tools/shoot-frames.mjs` for shots). Colours are hex here; the picked frame's values move into tokens.css as OKLCH with a contrast check. Content is only owner-supplied facts.

| Frame | Idea | Palette | Type | Signature, and why it is honest |
|---|---|---|---|---|
| 1 Event Horizon | Light bending around the name | near-black #07080c, warm white #efe9de, one amber ring #e8b66a | Instrument Serif (roman + italic), Fragment Mono | WebGL point-mass lens on the name and a starfield: real thin-lens equation; text keeps surface brightness, stars brighten by magnification. Idles across the letter tops, follows the pointer. Fallback: plain DOM name. |
| 2 Live Orbit | Mission control at night; shows the owner builds space software | graphite #121417, white lines, cyan #62d2ea | Archivo 66% width 800, Fragment Mono | Wireframe Earth at the real sidereal rate, real Sun terminator, ISS-like orbit (51.6°, 420 km, two-body, labelled illustrative; the build would use a live TLE). Drag to rotate, time warp ×1/×60/×600. |
| 3 Cyanotype | A sun print: artful, editorial, keeps the Flight Manual DNA in dark form | prussian #13335f, paper #e9e4d6, monochrome | Archivo 125% width, Fragment Mono | Paper edge and mottling from SVG noise, page develops on load, pointer is a UV lamp that exposes a hidden orbit drawing with the real orbit equation. RBF tag as a photogram silhouette. |

Critique fixes before showing: frame 1 lens swallowed the name on load (idle path now skims letter tops), mobile name drawn off-centre (texture now measures glyph boxes), lede widows; frame 2 orbit seen nearly edge-on (camera moved to longitude −20° from the orbit normal), footnote widow, label could leave the screen; frame 3 drawing ran under the nav, tag cord crossed the nav, ARANETA hit the paper edge on mobile.

## Direction decision (2026-12-06)
Owner's pick: three modes.
- Night (dark mode): Event Horizon.
- Day (light mode): Cyanotype.
- Low-bandwidth: Live Orbit.

This reverses the Phase 0 call of one site with no mode split. It is the owner's decision; the cost is managed by one shared skeleton (below), so modes change the look, not the structure.

Rules (owner approved the three fixes on 2026-12-06: shared skeleton, Day reading sections on paper, minimal Low data):
- Shared in every mode: layout grid, content, nav, TA mark, Archivo for body text, Fragment Mono for every label and number (the terminal voice that makes three looks one brand).
- Per mode: palette, display treatment, hero signature, texture.
- One mode selector in the masthead (Night / Day / Low-bandwidth). Default from the system colour scheme; Low-bandwidth suggested when the browser reports Save-Data or a slow connection. Choice remembered and applied before first paint, so no flash.
- Day is dark blue in the hero, so on its own it is not a true light mode. Proposal: the hero stays a blue sun print, reading sections sit on paper with blue ink.
- Low-bandwidth: no WebGL, no serif download, globe redrawn about once a second instead of every frame.
- Display face: Instrument Serif in Night and Day (owner picked A, serif, over Archivo expanded on 2026-12-06). One display face across the two full modes keeps the identity when switching; only Low data drops it.

## Phase 2 redo: three modes in the build (2026-12-06)
### Architecture
| Decision | Why |
|---|---|
| `<html data-mode="night\|day\|low">`, set by an inline head script before paint | No flash of the wrong mode. Order: `?mode=` link, saved choice, Save-Data or 2g (low), system light scheme (day), else night. |
| Primitives per mode (`--night-*`, `--day-*`, `--low-*`), components use only semantic roles (`--c-ground`, `--c-text`, `--c-hero-*` ...) | One component stylesheet serves three looks. A mode is a remap of about 12 roles. |
| Separate hero roles (`--c-hero-ground/text/muted/accent`) | Day's hero is a blue print while its reading sections are paper; Night and Low map hero roles to the page roles. |
| `data-only="night day low"` on mode-specific layers, hidden by one rule in base.css | Shared DOM: name, lede, status and nav exist once. Mode layers (print, grain, tag, telemetry) are opt-in. |
| Hero effects are dynamic imports (`night.ts`, `day.ts`, `low.ts`), loaded on idle after first paint and swapped on `modechange` | Each mode only downloads its own effect (about 3.5 to 5 KB each). First paint is static HTML with the real name, so no effect is load-bearing. |
| Every effect pauses off screen and returns a cleanup function | Switching modes or scrolling away leaves no running loops or WebGL contexts. |
| Mode switch: radio group in the masthead, icons always, labels from 768px, 44px targets | A real form control, keyboard and screen-reader native. "Low data" has a full accessible name: "no effects, minimal motion". |
| Serif woff2 preloaded only for Night and Day | Low data never downloads Instrument Serif. |
| Astro scoping: selectors on `<html>` attributes are wrapped in `:global()` | Astro adds its scope attribute to every compound selector, so `[data-mode='day'] .name` would never match without it. |
| `src/lib/oklch.mjs` shared by the contrast script and the specimen | The specimen colour table and ratios are generated from tokens.css, so they cannot drift. |

### Per mode
| Mode | Display | Hero | Motion |
|---|---|---|---|
| Night, Event Horizon | Instrument Serif, italic surname, centred | WebGL black hole with a thin hot disk (the Disk look, 2026-12-08): light traced around it bends the name and a starfield. Its Rs is 0.0648 em of the name at every width, so it reads the same beside the name; it rests 3.5 Rs above the drawn glyph tops. | Continuous while visible: the gas turns, the hole drifts; follows the pointer for 4 s, then returns to idle. Reduced motion: holds still. |
| Day, Cyanotype | Instrument Serif, italic surname, set left above the foot row | Paper edge (SVG displacement) around a blue print, mottled grain, a lamp that exposes an orbit drafted with r = a(1 − e²)/(1 + e cos ν). The print arrives half exposed with the develop animation, then fades to a 14% ghost. Plate notes sit inside the orbit, clear of the name and the tag. | Develop on load (1.8 s), lamp idles. Reduced motion: plate half exposed and static. |
| Low data, Live Orbit | Archivo 66% width 800, uppercase, two lines | Wireframe Earth at the real rotation, real Sun day side as brighter graticule, illustrative ISS-like orbit (two-body, 51.6°, 420 km), 45-minute ground track, telemetry table. | Redrawn once a second (the station moves about 0.06° a second, so nothing visibly animates); immediate redraw only while dragging. No WebGL, no shading pass, no time warp, no serif. On phones the globe is fitted between the status line and the name. |

Reading sections follow the mode's page roles: Night is starlight on near-black, Day is prussian ink on warm paper, Low is white on graphite. The contents intro is serif in Night and Day, sans in Low.

### Contrast (npm run contrast, all pass)
Text on ground: Night 16.58, Day ink on paper 10.21, Day on-print 10.94, Low 16.30. Labels: Night 6.95, Day 5.41 (4.93 on surface, the tightest text pair), Day print-muted 6.99, Low 7.13. Borders: 3.33, 3.23, 3.22.

### Critique log
Round 1, from shots at 1440/768/390 in all four variants:
- Phones, Night: the lens sat on "Ron" and erased it. Fixed: lens rides above the name on phones, radius tied to name size elsewhere.
- Tablet, Night: radius tied to the viewport made the bend twice as strong as desktop. Fixed by scaling with the name (0.43 em).
- Phones, all: ident wrapped to two lines beside the switch. Fixed: nowrap, 16px gaps below 768.
- Phones, Low: name ran over the globe. Fixed: globe fitted to the free band.
- Tablet, Low: footnote forced the grid 1px past the viewport and clipped. Fixed: footnote wraps at 30ch between 768 and 1280.
- Day: drawing too faint to read before the lamp passed (ghost 7%). Fixed: 14% ghost, half exposed on arrival.
- Day serif: name filled only 55% of the print width at 1440. Raised to 16.5vw. Hero lede now serif with it, matching Night.
- Day: formula notes ran behind "Araneta". Moved inside the orbit.
- Specimen: width samples ran together (compressed whitespace between inline spans); name labels squeezed into a 128px column. Fixed.
- Shoot script: overflow inside a scroll container (the colour table on phones) is no longer reported; clipped overflow still is.

Known and left for Phase 3: the hero lede and the contents intro repeat "high-school" and "space science"; the contents intro needs the owner's final wording.

## Rebuild: one scene, two lights (2026-12-06)
Owner, after seeing the three modes: the switches "don't feel smooth", it reads as three separate websites, and motion and details feel lacking. Diagnosis: the hero changed everything at once (name position and face, ground, accent, effect), and the switch hard-cut, tore down one effect and loaded another, and replayed Day's develop overlay. Shared labels could not hold that together.

Owner's answers: drop Live Orbit; Night keeps the lens, Day keeps the orbit drawing, and switching must flow from one to the other; two buttons, Low data automatic; Day keeps the blue print hero (owner loves the blue); polish motion and details.

Rules:
- One composition in both modes: centred serif name low in the hero, the figure above it, the same foot row (lede, status, note) and the same top-left plate label. Nothing moves or relayouts on switch.
- One WebGL scene draws both modes. A single value (0 night, 1 day) morphs it: the lens relaxes, the photon ring stretches into the orbit ellipse and rises into place, the shadow disk shrinks into the occupied focus, stars fade, then the drafting develops outward from the orbit. The reverse collapses the orbit back into the ring.
- The scene draws on a transparent canvas; the ground is CSS (the print and the page). Colour roles are registered with @property and transition together, so every border, label and section shifts in step with the scene. (Superseded 2026-12-07: the roles now switch at once and the hero crossfades fixed layers; see "Hero performance pass".)
- The print exists in both modes: full bleed and black at night, inset by the paper margin and prussian by day, so the paper edge grows in rather than appearing.
- Low data is not a look. Save-Data, a 2G connection or reduced motion give `data-motion="still"`: the same scene, rendered on demand only (pointer, resize, switch), no idle loop.
- Reduced motion: colours still cross over (they aid comprehension), geometry does not travel; the canvas cross-fades between the two still states.
- The RBF tag leaves the hero (it was Day only, so it broke the one-composition rule). It returns in Transmit in Phase 3.

Motion (built to Emil Kowalski's rules via the animate skill; all timing in tokens.css, the scene reads it):
| Piece | Purpose | Ingredients |
|---|---|---|
| Scene morph | Spatial consistency: the ring becomes the orbit | WebGL, one uniform, 1500ms, strong ease-in-out (0.77, 0, 0.175, 1). Phases: lens relaxes 0 to 50%, ring to orbit 12 to 82%, disk collapses 0 to 35% of that, drafting develops 60 to 100%. Interruptible: a second click retargets from the current value. |
| Colour cross-over | Prevent a jarring change | 12 registered colour roles, CSS transition 900ms, same curve. Turned on only after first paint. Superseded 2026-12-07: a night layer fades over the day print, 900ms, same curve. |
| Day glow on the name | Photogram edge | Waits half the morph going to Day (it traces the straight letters, so it would ghost over the bent ones); clears in 200ms going to Night. |
| Per-mode labels | State indication | Same grid cell, old fades out 200ms, new fades in after it; visibility follows for screen readers. |
| Switch thumb | Feedback | transform, 250ms, strong ease-in-out. |
| Nav and contents hovers | Feedback | 150ms ease; underline grows from the left, entry steps 4px, leader inks solid. Fine pointers only. |
| Hero labels on load | First impression | Once, 400ms strong ease-out, 8px rise, 60ms stagger. The name never animates (largest paint). |
| Contents rows on scroll | Reveal | CSS scroll-driven, where supported; nothing hides without it. |
| Live dot | State: now building | 3s breath on opacity; off in still mode. |

Critique log (from shots at 1440/768/390 and filmstrips of the switch, `node scripts/film.mjs`):
- The lens chased the pointer to the switch, so the morph flew to the top right and the reverse collapsed onto the button. Fixed: steering ignores the masthead and controls, and a switch drops steering.
- The shadow disk shrank with the morph and read as a grey eye mid-way. Fixed: it collapses in the first third and only turns to ink once small.
- A ghost of the straight name showed behind the bent one going to Day: the glow faded in while the lens still bent the letters. Fixed by the glow timing above.
- Phones: PERIAPSIS collided with the focus. Short forms PERI and APO outside the tick.
- The strong in-out put most of the travel in the middle third; morph lengthened from 1300 to 1500ms. Needs a real-screen feel check: headless screenshots arrive every 50 to 500ms.

## Phase 3: build (2026-12-06)
Owner approved Phase 2 (one scene, two lights). Sections in order: Missions, Logbook, Experiments, Profile, Transmit. Each is built from tokens, shot at 1440, 768 and 390 in both modes, critiqued, fixed and shot again.

### 01 · Missions
Facts on file: three projects, Thwip (in development), Abante Minds, and ORBIT (repository CS5E-Project). Everything else is [PLACEHOLDER] in `src/data/missions.ts`, the one file to edit when details arrive.

| Decision | Reason |
|---|---|
| Lead plus pair: the first mission gets a large plate with its file beside it; the others pair below at equal width with a compact two by two file | One dominant element. Equal widths because the owner has not ranked Abante Minds against ORBIT. |
| Thwip leads, and the hero's "Now building" links to it | The hero already names it. Provisional: the owner may want their best finished work first. |
| Figure plates: one ratio (16:10) on a new plate role, night surface at night, prussian print by day | Day figures read as small sun prints on the paper, like the hero. One ratio everywhere. |
| Corner ticks inside the plate | Crop marks outside crowded the 24px gutters and touched the file column. |
| Mission titles in the display serif (lead 48 to 84px, others 36 to 51px) | The projects are what the page is for; they share the name's face. |
| File rows between hairlines, like the contents list; the link is a label in the text colour | One table language across sections. |
| Motion: missions rise in on scroll (CSS scroll-driven, where supported; nothing hides without it); the link arrow steps 4px on hover, fine pointers only; no hover on anything that is not a link | Same reveal as the contents. Feedback only where something is clickable. |
| The live dot moved to base.css | Hero, missions and specimen share it. |

Critique log:
- 768: the lead plate stretched over its file and hid the title (the stretched row height drove the width through the aspect ratio). Plates now align to the top.
- "Plate 02 · Thwip" beside "M-01 Thwip" gave two numbers and two names for one thing. Captions are out until there are images to describe.
- The staggered, unequal pair missed alignment by 26px and implied a ranking. Now equal widths, tops aligned.
- The side files as full tables weighed as much as the lead. Now two by two.
- The lead link sat 12px under the plate's bottom edge, and at 768 "In development" wrapped. The lead file gap is now 16px so the link lands on the edge; 768 splits 7 and 5 columns.
- Open: real screenshots need a Day treatment (true colour, or a cyanotype duotone that clears on hover). Decide when images exist. The link-on-edge alignment depends on content length: recheck when the one-liners arrive.

### Hazard tape on placeholder sections
Owner asked for under-construction tape around Missions while it holds placeholders.

| Decision | Reason |
|---|---|
| Tape in the palette: accent ground with on-accent stripes and lettering (amber and black at night, prussian and paper by day) | Literal yellow and black would add two colours outside the system and read as a 1990s "under construction" GIF. At night the accent already is hazard amber. |
| Two strips, tilted -1.5 and +0.9 degrees, in the section's top and bottom padding, running off both edges | Cordons the area like tape across a doorway without covering the work. |
| Shows only while a mission field contains [PLACEHOLDER]; the section gets a step more padding while taped | It removes itself when the owner's details land; no second edit to forget. |
| Lettering alternates IN DEVELOPMENT and DETAILS PENDING, with a block of stripes before each | Says what is true, in the label voice. |
| `--shadow-object`, the one shadow, for objects laid on the page | Tape and the RBF tag are physical; panels never get it. |
| Overflow check: `data-bleed` elements may run past the edge; the page's scroll width is now checked as well | The tape is meant to bleed. A bleed that causes real sideways scrolling still fails. |

### 02 · Logbook
No entries yet; three placeholder rows in `src/data/logbook.ts` (becomes an MDX collection with a page per entry when writing starts).

| Decision | Reason |
|---|---|
| Text only, a ruled log, newest first: stamp (No. 003, date), title, summary | Changes the density after the image-heavy missions. Same table language as contents and the mission files. |
| Serif intro, "Short notes on what I'm building and learning." | The section's purpose as the owner accepted it in Phase 0. |
| 1280 up: stamp, title and summary side by side. 768 to 1280: summary under the title | At 768 a four column title wrapped every title. |
| Rows rise in on scroll; no hover until entries link somewhere | Feedback only where something is clickable. |

Critique log:
- Tape: at 1440 its low end came within about 15px of the Missions label. Taped sections get 128px padding instead of 96.
- Logbook 768: titles wrapped in a narrow column. Summary moved under the title there.

### 03 · Experiments
Facts on file: three kinds of experiment, creative posts (Instagram), web games, and Claude skills the owner plans to build and open source. No pieces supplied; placeholders in `src/data/experiments.ts`.

| Decision | Reason |
|---|---|
| A shelf of three trays, each a row: label block (Tray A, title, note, link), then its contents | Labelled like specimen trays; one structure, so the eye learns it once. |
| Each tray's contents take the shape of what they hold: posts as 4:5 portrait prints, games as 16:10 screen plates, skills as SKILL.md frontmatter cards | Variety comes from the content itself, not from decoration, so the section never reads as a card grid. The frontmatter is how a skill actually begins, and the audience will know it. |
| Plates are one shared class (`.fig` in base.css) for missions and experiments; a 4:5 ratio token for posts | One plate language across sections; Instagram's portrait post. |
| Skill cards on the surface colour with the radius, not on the plate colour | They are text documents, not prints, and Day already has enough blue blocks. |
| 1280 up: label left (3 columns), contents in the 6 beside it. 768 to 1280: label on top, contents snap to all 12 columns (posts 4 each, games and skills 6) | A 4 column label at 768 left the posts 97px wide beside two empty columns. |
| Trays rise in on scroll; no hover until items link somewhere | Same reveal as the other sections. |

Critique log:
- 768: label block beside the contents starved them (97px posts, skill cards wrapping a word per line, game titles wrapping). Label moved on top below 1280.
- Phones: a game's play link sat nearer the next game's plate than its own title. Root cause: base.css did not reset h4 margins. h4 now shares the heading reset; title and link group tight under the plate, rows 48px apart.

### 04 · Profile
Facts on file: the name, "high-school builder making software for space science", the long mission (research software for space science), now building Thwip. Privacy: education reads "High school" only, with no school name, location or formal name. The rest is [PLACEHOLDER] in `src/data/profile.ts`.

| Decision | Reason |
|---|---|
| A crew card beside a profile sheet | The card is the one physical object in the section: the person at a glance. The sheet holds the facts a recruiter scans for. |
| Card: surface colour, hairline edge, the object shadow, tilted -2 degrees, 352px at most | Laid on the page like a badge. The edge carries it at night, where a shadow cannot show. |
| Portrait window on the hero's ground (darker than the card at night, prussian by day) with the plate ticks; [PORTRAIT] until a professional photo exists | Reads as a window in the card in both modes; same plate language as the figures. |
| Card fields: Role (Builder), Callsign (Romeo Alpha), Now (Building Thwip, linking to the mission) | Callsign is R.A. in the radio alphabet, from the domain shortlist: provisional, the owner may drop it. |
| Sheet rows: Education, Long mission, Learning, Skills, Awards, CV; the same label and value rows as the mission files | One table language. No skill bars. |
| Rail note "Crew of one" | True, and says solo builder without a claim. |
| Motion: the card rises and settles into its tilt as it scrolls in (CSS scroll-driven, where supported) | It is placed on the page. Static tilt for reduced motion. |

Critique log:
- Hierarchy holds: card, sheet, rail. At 1440 the sheet is short and leaves space under it; left alone, since real learning, skills and awards will fill it, and padding it with invented copy would break the content rule.
- The card's "Building Thwip" now links to the mission, like the hero's status.

### 05 · Transmit
Owner: build it, put message forwarding on hold. Channels on file: GitHub (the repositories) and Instagram (creative posts). No raw email anywhere, for privacy: contact goes through the form.

| Decision | Reason |
|---|---|
| The Remove Before Flight tag is pinned to the Transmit button while forwarding is off; the fieldset is disabled | On real hardware the tag means "not armed yet", which is the honest state. The tag earns its place by meaning something, not as decoration. |
| An "Offline" notice (the live dot's outline, unlit) comes before the form, in plain words | Nobody writes a message they cannot send. |
| "Elsewhere" lists the channels that work today, in the table rows | The working path, while the form is down. LinkedIn left out: the owner has not said they have one. |
| Going live is one value: `endpoint` in `src/data/transmit.ts`. It enables the form, sets the action and removes the tag; the service's own hidden fields and spam trap get added then | No dead code for a service not yet chosen. |
| Paper-form fields: label above, a strong rule under each; the message field is ruled like a log sheet (lines at 1lh, scrolling with the text) | Same rules language as the rest of the page. |
| Tag in accent and on-accent, condensed bold, sized to its lettering, the object shadow, tilted from its pin | Warning objects share one look with the hazard tape. Real streamer lettering is tight and condensed. |
| Hovering the unarmed button tugs the tag (fine pointers) | Feedback that says what is holding the button. |
| A colophon row ends the page: name and year, Back to top | The page is long; a quiet end and a way back up. |
| RbfTag.astro retired | It was drawn for the hero (vertical, photogram white). Transmit draws its own pinned tag. |

Critique log:
- 768: the form overflowed its columns: as a grid item its minimum width was the tag's text width. `min-inline-size: 0` on the form.
- The tag clipped its own text at every width (a fixed length shorter than the lettering). Now sized to the lettering, tracking removed, the larger size only from 1280.
- The footer's arrow lost its space (whitespace between flex items collapses). Flex gap.

## Phase 4: polish and ship (2026-12-06)
### Checks
| Check | How | Result |
| --- | --- | --- |
| Accessibility | `npm run audit`: axe-core 4.14.1, WCAG 2.2 A and AA plus best practice, every page, both modes, 1440 and 390 | 0 violations |
| Contrast over imagery | Hide the text, screenshot its box, compare the text colour with the 5th-percentile background pixel | Hero 5.85 to 16.09:1; lowest anywhere 5.41:1 (specimen Day nav) |
| Keyboard | Skip link first and into main; every stop visible with a ring; no trap | 16 stops at 1440, 12 at 390, all pass |
| Phone, throttled | `npm run perf`: 4x CPU, 150 ms RTT, 1.6 Mbps | LCP 1.2 to 1.6 s, CLS 0, switch 104 to 184 ms, JS 7.1 KB gzipped |
| Desktop | Unthrottled | LCP about 135 ms, 60 fps, 95th-percentile frame 16.9 ms |
| WebGL off | `--disable-webgl` | No errors, no canvas, static hero |
| Reduced motion | Emulated | `data-motion="still"`, nothing animating |

### Decisions
| Decision | Reason |
| --- | --- |
| Own static server for the checks (scripts/serve.mjs) | `astro preview` left listeners behind on Windows. This one also serves under a base path and returns 404.html, as the hosts do. |
| Measure text over the canvas in pixels | axe cannot see behind a canvas or a gradient: 24 hero items came back "needs review". Now each one has a number. |
| 5th percentile, not the darkest pixel | One star or the live dot under a word should not fail it alone; a ring or glow behind real text still does. |
| Timing budgets warn in CI, gate locally | A shared runner's speed changes from run to run. Layout shift, JS weight, accessibility and the fallbacks are deterministic and always gate. |
| SITE and BASE from the build environment, `url()` for links | One build serves from a domain root or a GitHub Pages project path, and the 404 page works at any depth. |
| Hero hint waits for the scene | "Move to steer the lens" with no lens on screen was a false promise in the no-WebGL fallback. |
| No scene on software WebGL | On CI's GPU-less runner the scene drew at 11 fps and the switch took 600 to 776 ms. The context asks for failIfMajorPerformanceCaveat, and the renderer's name is checked too (SwiftShader, llvmpipe, Basic Render): the flag misses software the browser picked on purpose, as headless Chrome on Linux does. Devices without a usable GPU keep the static hero. Checked in `npm run perf` with the GPU disabled. |
| Share image is the Night hero | The site's own first frame, no invented artwork. Masthead and hint hidden. Regenerate with `npm run og`. |
| 404 "Off course" | The mission voice, one line of help, one way home. |
| Curly apostrophes in copy | Straight ticks read as typewriter marks in Instrument Serif at display size. |
| Skip link on the page ground | Reads on both hero grounds; the accent would sink into the Day print. |

### Critique log
- No-WebGL hero: a clean typographic poster, fine for the few visitors without WebGL, but its hint lied. Fixed.
- Skip link: covers the ident while focused. Accepted: it exists only for that moment.
- Specimen at 390: the sideways-scrolling colour table could not be reached by keyboard. Now a focusable, named region.
- Watch: the Night to Day tap takes 168 to 184 ms on the throttled phone, the closest metric to its budget. Likely the page-wide style recalculation of the registered colour roles. Look again if it grows. (Confirmed and addressed 2026-12-07, "Hero performance pass".)

### Deploy
| Decision | Reason |
| --- | --- |
| Public repository | For a builder the code is part of the portfolio: README, checks and this log are visible to anyone who looks. |
| GitHub Pages | Free with a public repository, and no new account: the owner's GitHub account already exists. Cloudflare's account terms appear to require 18 or older. |
| Checks gate the deploy | One workflow: the deploy job needs the check job, so a failing audit or budget never goes live. |
| Deploy retries once | GitHub's Pages service rejected both push-triggered deploys on the first day with no reason given, while manual re-runs of the same commits went through. One retry after a minute, from the same artifact. |
| SITE and BASE from configure-pages | The workflow reads the origin and path from Pages itself, so a custom domain later is a settings change only. |
| History starts at one clean commit | Visitors read the site and the README, not the working history. The step-by-step history stays on a local branch. |

## Hero performance pass (2026-12-07)
Goal: the same hero, cheaper, as the base for a higher-quality version. Owner approved steps 1 to 4: a benchmark, cheaper scene, Day's exposure on the GPU, a cheap switch. Measured with `npm run bench` on the owner's laptop (Intel UHD integrated GPU, Edge), 1440 x 900, before and after:

| | Before, 1x | After, 1x | Before, 2x | After, 2x |
| --- | --- | --- | --- | --- |
| GPU ms per frame, Night | 1.0 | 0.5 | 12.6 | 1.8 to 3.7 |
| GPU ms per frame, mid-morph | 1.2 | 0.6 | 12.1 | 5.1 to 5.9 |
| GPU ms per frame, Day | 0.9 | 0.4 | 12.6 | 4.4 to 6.0 |
| Main-thread ms per frame, Day | 1.0 | 0.0 | 0.7 | 0.2 |
| Idle fps, Night / Day | 56 / 36 | 60 / 60 | 14 / 14 | 53 / 39 |
| Switch fps (worst frame) | 14 to 19 (200 to 367 ms) | 60 (17 to 18 ms) | 10 (183 to 234 ms) | 36 to 37 (84 to 100 ms) |
| Style recalculation per switch | 702 ms | 54 ms | 641 ms | 148 ms |
| Main-thread task time per switch | 1411 ms | 262 ms | 1308 ms | 710 ms |

Phone, throttled (`npm run perf`), old and new build back to back in the same session: Night LCP 3604 to 1424 ms, Day LCP 1532 to 1280 ms, switch tap to next paint 712 to 928 ms down to 352 to 384 ms. The switch is still over its 200 ms budget on this slow-state run. Landing JS 7.1 to 8.5 KB gzipped (three shader variants and the exposure pass).

### Decisions
| Decision | Reason |
| --- | --- |
| A benchmark on the owner's machine (`npm run bench`) | Every change to the scene is judged against numbers, not feel. GPU time is the scene's own draw, repeated and timed with a readback; frame rates come from a headed browser. Not a CI check: runners have no GPU. |
| Read the name's texture only inside its box | On this GPU texture reads are the cost, not arithmetic: one read of the name across the whole screen was about 7 of Night's 9.6 ms at 2x, while the stars' maths was nearly free. Outside the name's box (in source space, through the lens) the texture is empty, so skipping the read changes no pixel. The drafting gets the same treatment in Day. |
| Name and drafting in one texture, red and green | Day reads both at the same point, so one read serves both. Each is still drawn white on black and moved into its channel with exact bitmap arithmetic: canvas text antialiasing depends on the fill colour, and red or green text came out thinner. |
| Shader compiled per state | Night at rest, Day at rest and the morph each get only the work they draw. The two not in use compile when the page is idle, so the first switch never waits on a compiler. |
| Day's exposure on the GPU | The 2D canvas was redrawn and uploaded every frame (about 1 ms of main thread). Now two blended draws at one eighth resolution do the same arithmetic, including the 8-bit fade. |
| Label font loaded before painting | Pre-existing race found by the pixel check: the drafting labels sometimes painted before Fragment Mono loaded and came out in a fallback face. The scene now waits for the face and the Greek and subscript glyphs it uses. |
| Colour roles switch at once; the hero crossfades fixed layers | Animating the registered roles restyled every element on every frame: about 450 ms of style work per switch whatever the number of roles animated, even with only the hero on screen. The switch only exists at the top of the page, so what is in view when it is pressed is the hero and masthead: there a night layer (one flat colour, its own compositor layer) fades over the day print, which is painted once. Labels keep their own mode's colour inside their cross-fade; the live dot fades its colour; the masthead's own short colour transitions pick up the change. Sections below switch while out of view. |
| Name glow fades as a layer | With the scene running the glow is the only visible part of the DOM name, so its opacity fades instead of a 900 ms text-shadow transition repainting the largest text every frame. Without the scene the glow lands as one step when the grounds finish. |

### Found on the way
- At night the SVG torn-edge filter turned the print's blue-black (7, 8, 12) into a flat grey (13, 13, 13): filters work in linear light and near-black rounds badly in 8 bits. So the print showed as a faint lighter panel inside darker margins, although the design says the edge is invisible at night. The night layer is unfiltered, so Night is now the token colour edge to edge: about 6 levels darker and slightly bluer than before.

### Checks
- Pixel parity in still mode (fixed lens and lamp), Night and Day, 1440 and 390, 1x and 2x: identical to the previous build, except the night ground above and the label-font race.
- The fade: ground colours sampled at 0, 25, 50, 75 and 100% of the switch track the old build within a few levels, with no flash in either direction.
- `npm run audit` 0 violations; `npm run contrast` passes; `npm run perf` fallbacks pass; shots at 1440, 768 and 390 without overflow.

### Night seams drafts (2026-12-10)
Owner: "Let's smooth the flow of the website and not have it cut or inconsistent, like the transition from hero to body and body to footer, leave out the light mode, it already looks good. Focus on the dark theme." Night only; Day untouched. Not pushed.

What cut, shot in Night at 1440, 768 and 390:
- Hero to Contents: a hard edge. The sky (oklch 0.135, hue 273) is darker and bluer than the console's graphite (0.18, hue 255), so the page lightens and turns grey in one pixel row, just under the hero's last line.
- Transmit to footer: the same edge back to the sky, with the footer's grid lines starting at full strength on it.
- The side rail was clear over the hero but laid a graphite stripe down the footer's field: its ground started at the hero's foot and never stopped.
- The command strip stayed docked over the footer, a console bar over the sky, on top of the room the page kept for it at the end.
- After a jump (End, a link, a reload far down) the strip read LOC HERO in the footer; on the 404 page, which has no hero, it always read LOC HERO.
- The footer set Araneta in the signal blue, which the colour rule keeps for what is live; the hero sets the same name in ivory.

Three drafts, picked with `?seam=now|a|b|c` or the picker at the bottom right (Night only), remembered across pages; B by default. Files: src/styles/night/seams.css, src/scripts/night/seams.ts, src/components/drafts/SeamPicker.astro, a block of tokens.
- A Dusk: still. The sky dusks into the graphite over the hero's lower third, and the graphite deepens into the sky over the footer's first 16rem. The blends are eased (smoothstep at quarter points) and dithered by the browser, so neither end shows a line and there is no banding (sampled: one level per step, interleaved).
- B Handover: a shorter dusk at rest (the hero's last 16%), and scrolling hands the sky over: as the hero leaves, the whole sky lifts to the graphite (done when the hero is 65% gone), and the footer arrives as graphite and deepens into the sky as it fills the screen. Opacity on a scroll timeline, run by the compositor. Where scroll-driven animation is missing (Firefox today) it stays at the short dusk, still without an edge.
- C One ground: the sky is the console's graphite too; the night is only round the black hole, a wide pool that follows the hole as you steer it and always closes before the hero's foot (a layer moved by transform from the scene's lens event, like the tracking brackets). The footer is the console's last panel: the page's ground, phosphor text, the command strip still docked.
- All three: the footer's grid fades in over its first 16rem, and the footer's name is in the text colour. A and B also: the rail is clear over the footer as over the hero, and the strip steps aside as the footer's head reaches it, so the page keeps no room for it at the end and the footer is sky from edge to edge.
- Fixed for every option (bugs, not drafts): the strip's location settles on the last section crossed once scrolling stops, and a page without a hero names itself (LOC 404 OFF COURSE, LOC SPECIMEN, from its main's `data-loc`).

Recommendation: B. It keeps the hero's night almost whole at rest, and no edge is ever on screen while scrolling: the page reads as one surface handed from sky to console and back. A is the still version and changes the hero at rest more (its lower third lifts). C is the most consistent, one ground everywhere, but it gives up the deep night that makes the hero, and the pool round the hole is subtle at these values; it would need a darker core to read.

Checks: `npm run check` (0 errors), `build`, `contrast` (24 pass) plus the new pairs by hand: hero text on graphite 15.6:1, hero labels on graphite 6.5:1, the blue on graphite 9.4:1; `audit` (no problems, with B and the picker). Day still shots at three widths on home identical to before for every draft (C's first run differed in 152 px of the scene's lamp; a re-shoot matched exactly); the specimen differs only in its text, as before. Switching modes at either seam, with each draft, ends in the right state and Day looks as before. The 404 page with each draft. Switch latency, CDP profile of one tap on the throttled phone, four runs each: the published build read 136 ms to Day and 148 to Night at the start, B 160 and 156; later a control run of the published build had drifted to 216 and 288 to 336, and B beside it read 256 and 288, so B's cost is inside this machine's drift. `npm run perf` (one tap each) on the drafts build missed the switch budget (328 and 544 ms to Night, one 6.7 s stall to Day) while the published build passed beside it (144 to 176 ms); the profile does not reproduce that, so it stays open until a re-run on an idle machine. JS 19.2 KB gzipped (18.3 before).

Owner, on the drafts: "still cut", with a shot of the black hole steered down onto the hero's foot, its disk sliced by the hero's edge. The lens followed the pointer anywhere, even below the hero when pointing at the sections, and the hero clips what it draws, so the seam could cut the hole itself, in every draft and today. Now the hole has a floor (src/scripts/hero/scene.ts, `FLOOR`): its centre stops 9 Rs above the hero's foot, the goal and the spring's overshoot alike, while it still follows the pointer sideways. Measured on the phone with the labels hidden: the hole's light ends about 5 Rs below its centre and a faint glow reaches 8, so 9 leaves about 4 Rs of clear sky below the light (about 60 px at 1440, 25 at 390; the centre sits 139 and 55 px above the foot) and keeps the tracking brackets inside too. The hole can still pass over the name at 1440, where the name sits low. Steered to the foot and pointed at the sections below, at 1440, 768 and 390, with today and B: whole every time. Day: the lens is not drawn at rest, and the still shots are as before (a box of the drawing's exposure at 1440 varies between runs with the frames the lamp got; it did before this change too).

## Night seams, built (2026-12-10)
Owner: "go with B". Handover is now how Night's sky meets the console on every page; A, C, the picker and `?seam=` are gone. Not pushed.

What is in the site:
- src/styles/night/seams.css: the hero's foot dusks into the graphite over its last 16% (in the night layer, so Day fades it with the rest of the night); the whole sky lifts to the graphite as the hero leaves (done at 65% gone), and the footer arrives as graphite and deepens into the sky over one screen of scroll (opacity on scroll timelines, compositor only, behind `@supports`); the footer's head dusks over 16rem and its grid fades in there. Tokens: `--dusk-hero`, `--dusk-foot`, `--handover`, and the hero layer `--c-hero-console`.
- The side rail is clear over the footer by Night, as over the hero: Nav.astro's own scroll handler now also sets the footer's edge (`--foot-edge`, `data-on-foot`), so the draft's second listener is gone. By Day the rail keeps its ground over the footer, as before.
- The command strip steps aside as the footer's head reaches it (console.ts), so the page keeps no room for it at the end (console.css no longer pads the body).
- The footer's name in the text colour (Footer.astro): ivory by Night, as in the hero; by Day the accent there was already the text colour, so nothing changes.
- Kept from the drafts round: the black hole's floor above the hero's foot, and the strip naming where you are after a jump and on pages without a hero.
- The contrast check covers the dusk: the sky's text and labels on the graphite (15.58:1, 6.53:1); 26 pairs pass.

Checks: `npm run check` (0 errors), `build`, `contrast` (26 pass), `audit` (no problems). Day still shots at three widths on home and specimen, taken beside the live build in the same session: identical (the old baseline differs from both in a box of the drawing's exposure, which varies with the frames the lamp got). Night shot at 1440, 768 and 390 at rest, a quarter scrolled, at each seam and at the end: no edge anywhere. Switching at either seam ends in the right state; the hole stops 9 Rs above the foot at every width.

Timing. This machine carried 15 to 25% background load all session, and under the 4x throttle that swung single taps by hundreds of ms: `npm run perf`, three runs each alternating, missed on both builds alike (the live build: LCP up to 4.6 s, a switch at 1.5 s). The CDP profile of the switch, ten runs each in two pairs with the order reversed: whichever build ran first got the slow window; over all ten, median 284 ms to Day and 252 ms to Night for this build, 308 and 352 for the live one. No sign of a cost from the seams; neither build meets the 200 ms switch budget on this machine today, so the drafts' single-tap misses were the machine. JS 18.5 KB gzipped (18.3 live).

## Night seams, published and fixed (2026-12-10)
Owner: "Yes, publish". Pushed 0e889ba to main; CI and deploy passed. Checking the live site found two faults the dev server had hidden, because it serves the CSS unminified:
- The handover never ran on the live site. Beside the `animation` shorthand, the build's CSS minifier folded `animation-timeline` into it (`animation: linear both sky-lift --hero-tl`), a form browsers reject, so both scroll animations were dropped: the hero kept only its dusk, and the footer's graphite layer stayed at full strength, so the footer was graphite all the way down (16,18,19 at the page end where the sky is 7,8,12). Fix: the timelines and ranges sit in rules of their own, more specific than the shorthand, which the minifier leaves apart. Checked on the build, not the dev server: the sky's lift reads 0.75 with the hero's foot mid-screen, and the footer's layer 1, 0.95, 0.69, 0.32, 0 as its head comes in from the bottom to the top of the screen.
- `.foot` was not the footer's own class: the index panel's foot (Nav.astro) has it too, so it got the footer's gradient and graphite layer. Its ground is graphite already, so nothing showed (the open panel, live against fixed: only text antialiasing differs), but the rules now key on `[data-footer]`.

The first timing comparison ("Night seams, built") ran on a build without the handover. Again with it running, ten profiled switches each, two orders: median 296 ms to Day and 256 ms to Night, the live build 280 and 256. No cost from the seams. Day unchanged (home and specimen at three widths against the live build; the one box at 768 is the drawing's exposure). `check`, `build`, `audit` pass.

Lesson for this site: anything that depends on what the minifier does (scroll timelines, new shorthands) is checked on `npm run build` output, not only on the dev server.

Owner: "Yes, push it". Pushed 948ceec; CI's check failed and the deploy was skipped, so the live site stayed at 0e889ba. With the handover running at last, the perf gate's reduced-motion case found it: still mode must leave nothing animating, and sky-lift and sky-deepen ran. The site's other scroll reveals (contents rows, missions, logbook, experiments, profile) already sit in `@media (prefers-reduced-motion: no-preference)`; the handover now does too, layers and timelines with it, so a visitor who asks for reduced motion gets the dusks alone, the same as a browser without scroll timelines (hero layer absent, the footer's head dusk, sky at the end: 7,8,12). Checked on the build: `perf`'s reduced-motion case passes in both modes, the handover still runs otherwise (the footer's layer 1 to 0 through the entry), `check`, `contrast` (26), `audit` pass. In that failed CI run, with the handover running, the switch passed on the runner: 112 ms to Day and 128 ms to Night; this machine's misses are its load.


## Hero reveal drafts (2026-12-11)
Owner: "I want to build a hero reveal; make multiple versions for me to choose from." Read as how the hero first appears on load, by Night. Day keeps its own entrance (the lamp exposing the drawing) and is untouched.

What today's load does wrong: the scene fades in over the DOM name already bent, and the lens's weak-field pull reaches every letter, so for the canvas's 400 ms fade and the DOM name's 200 ms fade after it, the whole name shows twice. Every draft holds a first pose that draws the same flat name as the DOM, so the hand-over is invisible, and only moves once the scene has the name.

The mechanism is one the scene already had: the hole's mass. Rs scales the shadow, the disk and the bend together, as a lighter hole would look, not a smaller picture of one (the morph to Day already relaxes the lens this way).
- A, Mass: the hole forms where it rests. Its mass grows from nothing over 1.8 s on the strong ease-out; the θE readout counts up with it. Quiet and physical; the least to look at.
- B, Passage (recommended): the hole comes in from 16 Rs off the left edge on the lens's own spring (1400 ms period, 0.25 bounce), the spring it follows the pointer with. The spring does its accelerating off screen, so on screen the hole only decelerates; it runs along the letter tops, each letter leaning toward it as it passes, and settles in about 1.7 s with 24 px of overshoot at 1440. It gains its mass over its first 400 ms (`--dur-slow`): parked off screen at full mass, its pull bent the whole name by about 10 px and the hand-over doubled the name again. Why recommended: it moves exactly as the hole does when a visitor steers it, so the reveal is also the instruction, and the owner wants things a visitor can play with.
- C, Alignment: the hole forms in front of the name's centre over 700 ms and pulls the letters into an Einstein ring, the picture lensing is known for; holds 500 ms; then the spring lifts it to its place (about 1 s). The most striking, but the name is not readable for over a second on first sight, and on phones the ring forms between the two lines.
- All three: the pointer takes the hole at any moment (C lets it go at once); a mode switch ends the reveal; still mode (Save-Data, reduced motion) and Day get none, only today's fade. The tracking bracket waits until the hole has half its mass, so it never marks an empty sky. The DOM name stays the largest paint, so LCP is unchanged.
- Frequency: while drafting it plays on every load. Built, it would play once per session (the first visit), with today's quiet fade after: a page reload should not replay a show.

Review: `?reveal=now|a|b|c` (remembered) or the picker at the bottom right of the home page by Night, with Replay. Tokens: `--reveal-grow`, `--reveal-ring`, `--reveal-hold`; B's start (16 Rs) is a constant in scene.ts beside LIFT and FLOOR.

Checks: `npm run check` (0 errors), `build`, `contrast` (26 pass), `audit` (no problems), `perf` (every budget met: LCP 2060 and 1752 ms on the throttled phone, 168 and 220 ms on desktop, the name both times; reduced motion: nothing animating). Day identical to the live build at three widths (home and specimen), apart from the drawing's known exposure boxes. Filmed on the build at 1440 and 390 from every repainted frame (CDP screencast), lined up on the hand-over.

## Hero reveal: Mass (2026-12-11)
Owner: "I like the mass reveal, but not the reveal I was talking about. Add mass reveal." A is now how the scene starts by Night: it takes the name over flat (no hole, so the hand-over is invisible and the name never shows twice), then the hole's mass grows from nothing over `--reveal-grow` (1.8 s) on the strong ease-out, where it rests. It plays on every Night load with full motion, because it is the scene starting, not a show: the alternative is the doubled name. Still mode and Day: none; a switch finishes it; the bracket waits for half the mass. B, C, their picker, `?reveal=`, `--reveal-ring` and `--reveal-hold` are deleted.

The hole waits for a logo intro (below) when one is up: it forms when the intro ends, or, for Infall, where and when the mark falls in (`intro-mass`, a point on screen; the lens starts there and its spring takes it to its path).

## Logo intro drafts (2026-12-11)
Owner: "make a website hero reveal. A short logo animation, then showing the hero. made any creative way it can be made. make 5 drafts to choose from." The TA mark, then the hero, with the Mass reveal after it. Home page, by Night, with full motion only; Day, still mode (Save-Data, reduced motion) and the other pages get none. Day untouched.

Shared, whichever is picked: Base.astro's inline script sets `data-intro` before first paint, so the overlay is up from the first frame and the hero is never seen first. The overlay never takes a click (`pointer-events: none`); any click, key, wheel or touch, or a switch to Day, makes it step aside over `--dur-base` and the click still lands. Each draft's CSS ends on its own if the script never runs. The hero's labels wait for the intro (their entrance is paused), so they arrive with the hero, not under the overlay. Every draft is about 1.8 to 2.2 s from first paint on this machine (Infall can run longer, see there).
- 1 Infall (recommended): the mark falls into itself, turning 240° and shrinking to a point on the infall curve (speed gathered from a cause; `--ease-infall`, easeInCirc), burning amber as it goes; the photon ring flashes out from the point and the night clears behind it. The hole then forms at that very point and drifts onto its path, so the logo becomes the black hole: the only draft where the mark and the hero are one event. Cost: the fall waits for the scene to come up (at most `--intro-wait`, 1.5 s past the hold), or the hole would form a second after the mark vanished. On phones the scene is up in about 1 s and the fall is on time; on this laptop at 1440 the scene took 1.8 to 2.9 s in the films, so the mark holds up to half a second longer and the intro ends at about 2.7 s.
- 2 Horizon: a black disc (`--night-void`, the shadow's black) slides in front of the mark, its rim flares at totality, and the horizon opens: the disc becomes a window on the hero that grows past the corners, its amber rim riding the edge (a registered `--win` animating a radial mask). The most dramatic; also the most like a film title.
- 3 Liftoff: the mark over the last second of the count in hundredths (T−00:00:00.99), in the console's live blue; at zero the whole night lifts off, gathering speed, an amber line along its foot, and the strip's mission clock starts from zero at that moment (console.ts listens for `intro-liftoff`). On-theme for the console; the count is only a second, so it reads as a flourish, not a wait.
- 4 Dock: a pen draws the mark's outline in one line (`pathLength` 1, dash offset), the ink fills it, and it flies to its seat in the navigation (the rail's mark from 1280 px, else the Sections chip, measured, not guessed) as the night fades. The rail's own mark is hidden until it lands. The quietest; it teaches where the mark lives.
- 5 Plate: the hero's plate frame and label around the mark, which develops out of grain (two small canvases: the mark at a third of the screen's density, the plate at a quarter, scaled up soft); then the frame opens onto the hero's edges, the label lands exactly on the hero's own label (which then shows without its entrance), and the plate clears in grain from the middle out, so the name surfaces grainy. The most editorial; the grain is the riskiest part on low-density screens.

Frequency: while drafting it plays on every load. Built, it should play once per session (the first visit) and never on a reload or a return from another page: an intro is a greeting, not a toll.

Fixed on the way: a `visibility` keyframe that finished without ever taking effect (Horizon's mark showed again through the window; now an opacity cut); the overlay is centred inside the scrollbar, so targets are measured from its own centre, not the window's (Plate's label landed 8 px short).

Review: `?intro=off|1|2|3|4|5` (remembered) or the picker at the bottom right of the home page by Night, with Replay. Tokens: `--intro-in`, `--intro-hold`, `--intro-move`, `--intro-draw`, `--intro-count`, `--intro-develop`, `--intro-wait`, `--intro-mark`, `--ease-infall`, `--night-void`.

Checks: `npm run check` (0 errors), `build`, `contrast` (26 pass), `audit` (no problems; the picker's links in the keyboard order), `perf` (every budget met, with the default draft playing by Night: LCP 2064 ms on the throttled phone and 176 ms on desktop, the name both times, so the overlay neither becomes nor delays the largest paint; reduced motion: nothing animating; no WebGL and software WebGL: no errors). Day identical to the live build on home and specimen at three widths, apart from the drawing's known exposure box, the same box as the last two builds. Filmed on the build at 1440 and 390, every repainted frame from navigation (CDP screencast), all six in one run after a warm-up.

## Logo intro: Dock's exits (2026-12-11)
Owner: "I like the dock entrance animation when it shows the logo, but not the way it transitions. I want a premium feel." Kept: Dock's entrance (the pen draws the mark's outline in one line, the ink fills it, it is read). Replaced: its exit, where the mark flew to the navigation while the night faded out. Why the fade read cheap: a cross-fade is two pictures blended, nothing moves, and the hero arrives from nowhere. A premium exit is one physical event with weight: a surface that moves on one long slow, fast, slow curve, with something solid (an edge, a shadow) for the eye to follow. Drafts 1, 2, 3 and 5 are deleted (the owner chose Dock's direction); Dock stays in the picker unchanged, to compare against.

Four exits, each after the same entrance and hold, each one stroke over `--intro-reveal` (1 s) on `--ease-intro` (easeInOutQuint, easings.net):
- A Lift (recommended): the whole night lifts away as a sheet with the mark on it, a hairline and a soft cast shadow at its foot, and the hero rises a short way into place beneath it. A cover taken off: the plainest, the most solid, and the hero is the thing revealed rather than something that fades up.
- B Seam: the pen runs on past the mark into a horizon line across the screen; the night splits along it and the halves part up and down, each carrying its half of the mark, with the hero between them. The most graphic; the mark is cut in two, which some will not like for a logo.
- C Aperture: the ink drains out of the mark and leaves its outline; the outline becomes a window on the hero and the view flies into it through the mark's widest point (the centre of its largest inscribed circle, computed from the path) until the window is past the corners. The most memorable; also the costliest (the mask is repainted every frame) and the longest (2.5 s).
- D Recede: the night draws in around the mark into a card with a hairline edge that shrinks into the mark's seat in the navigation, and the mark lands as the seat's own. Dock's idea kept, with the night doing the moving instead of fading.

Not done: scaling the hero. The scene sizes its canvas from the hero's box, so a scaled hero would draw the lens stretched or soft; the hero only ever translates (Lift).

Fixed on the way:
- A token name collision. The footer already owned `--ease-reveal` (its rolling labels), defined two lines after the new one, so the later one won and every exit first ran on the footer's curve. Renamed to `--ease-intro`. Search for a token's name before adding it.
- Recede's card was first an animated clip-path, then animated insets. In both, the screen showed the card a few frames behind the mark: the mark's transform runs off the main thread, the card's layout on it. Now everything moves by transform, as the mark does: the fill scales (a flat colour scales cleanly) and each hairline is its own element stretched only along its length, so it stays a hairline.
- Recede's card could not be seen against the hero (both are the same night); hence the hairline edge.
- Seam's halves, on the quint's slow tail, left slivers of the mark at the screen's edges; they now travel the mark's size further.
- Aperture failed at load: after bundling, a constant was used before its declaration. The end watcher is now set before anything is measured, and a failed measurement skips the intro.
- A safety net in Base.astro: an intro still up `--intro-limit` (4 s) after the page's load is ended, so a failed script can never hold the hero. The minifier writes `4000ms` as `4s`; the net reads both units (its first version read 4 ms and ended every intro at load).

Review: `?intro=off|dock|a|b|c|d` (remembered) or the picker at the bottom right of the home page by Night, with Replay. Tokens: `--intro-draw`, `--intro-in`, `--intro-hold`, `--intro-move` (Dock), `--intro-line` (Seam), `--intro-reveal`, `--intro-limit`, `--intro-mark`, `--ease-intro`, `--night-void`; removed `--intro-count`, `--intro-develop`, `--intro-wait`, `--ease-infall`.

Checks: `npm run check` (0 errors), `build`, `contrast` (26 pass), `audit` (no problems), `perf` with Lift playing by Night: LCP still the name (2.1 to 2.3 s on the throttled phone, about 0.2 s on desktop), so the overlay neither becomes nor delays the largest paint; reduced motion: nothing animating; no WebGL and software WebGL: no errors. The mode switch on the throttled phone missed its 200 ms budget in 3 of 8 taps, against 1 of 8 for the last commit, run in turns; the switch to Night, which no intro can touch (one plays only on a Night load), missed in both, so this is the open item in PROGRESS, not this change. Main-thread frames through every exit at 1440 and 390 stay at 16 to 18 ms (Aperture once 34 ms at 1440). Day identical to the last build on home and specimen at three widths; against the live build, only the drawing's known exposure box. Filmed on the build at 1440 and 390 after a warm-up: the intro is over 2.1 s (Dock) to 2.55 s (Aperture) after navigation, Lift and Seam about 2.35 s.

After this round the owner narrowed it to Lift or Seam.

## Logo intro: Seam (2026-12-11)
Owner: "Build Seam", after narrowing it to Lift or Seam. I had recommended Lift (the mark stays whole, one calm move); the owner chose the more distinctive one, where the pen that drew the mark goes on to open the night. Built as drafted, same timing, now `src/components/Intro.astro`:
- The pen draws the mark's outline (`--intro-draw`, 900 ms) and the ink fills it over the draw's last 300 ms (`--intro-in`).
- From 750 ms the pen runs on into a horizon line, edge to edge (`--intro-line`, 450 ms).
- From 1.17 s the night parts along the line in one stroke (`--intro-reveal`, 1 s, `--ease-intro`), each half carrying its half of the mark a mark's height past the screen's edge. Over about 2.3 to 2.5 s after navigation.

When it plays: once per visit, on the first page of the visit only, and only if that is the home page by Night with full motion. Never on a reload, a return from another page, a visit that starts on another page or by Day, or a link to a section (any `#`). Every page marks the visit in `sessionStorage` (this tab's session, so a new tab is a new visit). If storage is blocked it does not play: a greeting that cannot remember would greet on every load. `?intro` is a review link that plays it regardless of the visit (still only on the home page by Night with full motion). Still mode and reduced motion: never.

As in the drafts: any click, key, wheel or touch, or a switch to Day, makes it step aside and the click still lands; the overlay never takes a click; the hero's labels and the black hole wait for it; Base.astro takes it down `--intro-limit` after load if its script failed.

Deleted: Dock, Lift, Aperture, Recede, the picker and `src/components/drafts/`; the remembered pick. Tokens removed: `--intro-hold` (Seam's hold is the line), `--intro-move`, `--night-void`. The keyframes are prefixed (`pen-`, `seam-`): Astro scopes class names, not keyframe names, so a plain `fill` or `line` could collide with another component's.

Known and kept: on a phone the name sits where the mark's lower half travels, so for about two frames that half passes right over the top of the "R" as the name is uncovered. It comes with the split; at full speed it reads as the night wiping past the name.

Checks: `npm run check` (0 errors), `build`, `contrast` (26 pass), `audit` (no problems; 18 keyboard stops now that the picker is gone), `perf`: LCP still the name (2.0 to 2.4 s on the throttled phone, about 0.2 s on desktop), reduced motion: nothing animating, no WebGL and software WebGL: no errors. The mode switch on the throttled phone: 120 to 320 ms over four runs, one miss each way, the open item in PROGRESS. The visit rules, tested on the build with fresh browser sessions: first visit plays; reload, return from another page, a visit started elsewhere, by Day or by a section link, and reduced motion do not; `?intro` does; a click mid-intro ends it a quarter of a second later; no errors. Frames through the parting at 16 to 18 ms at 1440 and 390. Day identical to the last build on home and specimen at three widths; against the live build, only the drawing's known exposure box.

## Redesign brief: the engineering workshop (2026-12-11)
Owner, with a board of 20 references and a sketch: the robot arm should "follow your cursor, be built on the side of the website like how I drew it and have it move like a robot"; "light mode was like blueprint, this one should feel something like a step-up tenfold"; they like the scientific calculator font, ASCII, SIM cards, error 404s, pixelated JPEGs, stamp-like designs and radios; "don't strictly follow the rules for the website design because I feel like its also limiting the creativity I expect."

The board, kept locally in `design/refs/2026-12-11/` and never committed (the sketch is the owner's; the rest is other people's work): a dark CAD isometric drawing with a tool palette and dimension lines; a black grid of crosshair ticks with dashed construction lines; a Casio fx-991EX LCD; halftone hands and a halftone eye over wireframes and orbit circles; hardware objects (an SD card with a terminal-style label, a barcode folder, a translucent document folder, a floppy, an encrypted TXT file with a chip, a perforated stamp); pixel artefacts (a "SAVE YOUR PROGRESS?" LCD, a pixel 404 with a dead file, a pixelated JPEG icon); devices (a weather radio with a dot-matrix LCD and a green LED, a pixel LCD music player, a turntable); a grey industrial robot arm render; and the owner's pen sketch: an arm bolted to a wall on the left, with three end tools (a two-finger gripper, a claw, a jointed hand).

My read: drawings and displays. Everything on the board is either a line (CAD hairlines, dimension lines, crosshairs, wireframes, orbit circles) or a dot (dot-matrix LCD, halftone, pixels). The new Night is an engineering drawing set at night: lines for what is designed, dots for what is displayed or measured. The objects become parts and instruments of that set, not props on a desk (Kenza) or icons on a fake desktop (Mitch Ivin), both ruled out at Phase 0. Radios appear as objects (Transmit), not as the navigation (the radio navigation was rejected on 2026-12-07).

Decided with the owner:
- The black hole retires: the lens, the amber ring and the Mass reveal go. The robot arm and its workshop are the hero. The Seam logo intro is not tied to the hole and carries over unless the drafts show otherwise.
- Day becomes the light print of the new system but keeps its hero: the equation notes and the blueprint paper feel, the part of Day the owner loves. If the new Night is strong enough, the owner may drop Day.
- The arm: mounted on the left like the sketch's wall base; follows the cursor joint by joint like a servo and parks when the cursor stops; grips on click, carries things (an SD card into a reader, a stamp onto a page), swaps between the three tools drawn, reaches for the navigation item under the cursor, and any other interaction that fits. Its look is drafted four ways before anything is built: a CAD drawing with live joint angles, the owner's ink style, halftone 3D and shaded 3D.
- Type: consistency first. LCD or dot-matrix type wherever it pairs well with the rest (labels, readouts, the name, the objects), chosen as one family system; free fonts only.
- Colour: taken from the dark references: black, white and greys, with colour only as hardware signal lights (a green LED, an orange button, a blue display glow), each meaning one state.
- Music player: left out for now. If it comes back, no live "now playing", which would show when the owner is online.

Rules: the owner lifted the design rules that limit creativity (the Phase 0 mood rule and keeping changes inside the existing look). Still binding: privacy (no school, location or formal name; a contact form, not an email); only facts the owner supplies, [PLACEHOLDER] otherwise, and readouts show real data (the build date, the commit, the cursor position, the arm's joint angles), never invented codes; free static hosting and free fonts; a keyboard way in and a still version for reduced motion; the performance budgets; no em dashes; no 1:1 copies of a reference.

Next: drafts of the new hero with the arm in its four looks, side by side.

## Robot arm drafts (2026-12-11)
Owner: "I want to see all 4 as mockup drafts to decide on it." Draft page /drafts/arm/ (not linked from the site, `noindex`). `?look=a|b|c|d` opens a look; the strip at the top, or the keys A to D, switch it; 1 to 3 change the tool. Only the arm's drawing changes between looks; the frame is the same. Stills: `npm run build`, then `node scripts/arm-shots.mjs [width] [height]` (design/shots/arm, not committed).

The frame: a drawing sheet at night. A header of cells (the ident, the five sections numbered); a crosshair at every 3rem; zone marks 1 to 8 and A to D along the edges; a hatched wall on the left with the arm bolted to it. The title block along the bottom is the bench the arm works on: the name on a 5 x 7 dot-matrix display (built into the page as lit and unlit dots), the lede, the joint angles on a smaller dot-matrix readout, three tool keys with LEDs, a status light (green while it follows, orange while it acts, dark when parked), the sheet number, the aim in px, the commit and the build date. Every readout is real data. Workshop tokens: `--ws-*` in tokens.css.

The arm (src/scripts/arm/rig.ts): a planar four-joint arm. Inverse kinematics with an elbow that does not flip back and forth; every joint a servo with its own speed and acceleration limits and a little flex, so the base lags and the wrist snaps. It runs only while something moves and draws nothing at rest.
- Follows the pointer (mouse or pen), or the arrow keys on the focused sheet (Shift for larger steps). Parks 3.2 s after the last input.
- A click, a tap, Space or Enter: it goes there and grips. On the SD card it picks the card up; the next click sets it down there, and it falls to the bench and settles flat.
- Tools from the owner's sketch (gripper, claw, hand): a change retracts the tool, swaps it and extends the new one; a held card is let go first.
- Hovering or focusing a section link: it reaches for the link and taps once. At 1440 only the first link is in reach; it points at the others.
- Reduced motion and `?motion=still`: parked, no motion; a tool change is instant.

| Look | How it is drawn | Notes |
| --- | --- | --- |
| A CAD | SVG. Parts filled with the ground so they hide what is behind; hidden edges dashed under the housings; centre lines; each joint's angle as an arc with its value; the upper arm's length; the reach envelope; the target's X and Y; the gap still to close | A value moves round to clear space, on a leader, when the arc's middle is covered |
| B Ink | SVG. The same parts as pen lines that wobble and run past their start, a lighter second pass, hatched hubs, ribs on the base, shading along the links, a thick hose | The lines boil every 125 ms while it moves and hold still at rest |
| C Halftone | WebGL. The solid arm raymarched from distance functions into one texel per 6 px cell, then one dot per cell sized by its light; the target ringed in the display blue | Cells line up with the wall and the bench |
| D Render | WebGL. The same scene lit: key, fill and sky light, specular, ambient occlusion, soft shadows, and its shadow on the sheet | Rendered at up to 1.25x |

One WebGL context, made only when C or D is first opened; without WebGL, C and D show A.

Checks: `npm run check` and `tsc` clean, build passes. A scripted run (park, follow, grab the card, carry it, reach for the nav, drop it, change to the hand) recorded in all four looks at 1440 x 900, 1024 x 768 and 390 x 844. A live probe with a real pointer, the keys, the idle park and still mode: no console errors. Not measured: frame rate on a real GPU (the headless runs use a software renderer).

Fixed while drafting: the solid looks drew through the wall and below the bench, and D's shadow fell on the title block (now clipped to the sheet); halftone dots hung over both edges (the cells now line up with them); A's angle values sat on the links (now placed in clear space); the reach envelope crossed the title block (clipped). On a phone the look switch covered the card and the block took most of the screen: the switch moved to its own strip at the top, and below 48rem the block keeps the name, the lede and the tools.

Critique: A is the most engineering and carries the most information; at 390 its labels crowd. B is the warmest and closest to the owner's hand, and the least robotic at a glance. C is the most distinctive and ties the arm to the dot-matrix name and readouts; it reads as a display showing the arm. D reads at once as a real machine, and is the most generic of the four and the heaviest on the GPU. My pick: C with A's callouts drawn over it, the board's halftone over wireframe.

## Robot arm: the ink claw (2026-12-12)
Owner: "I prefer the ink style, improve its look and design tenfold similar to my design then choose claw. fix the physics and bugs of the arm and others such as the ragdoll of the sim card etc." Answers: the bugs are "It also doesn't feel too flexible the arm, but I'm not sure if that was intentional", "Card held wrong" and "Arm swings oddly"; the night sheet with light ink; the claw only; the card fully physical (it falls, tips over a corner, slides and settles, and the arm can bump it along the bench). /drafts/arm/ now shows only this. Stills as before: `npm run build`, then `node scripts/arm-shots.mjs [width] [height]`.

The look (src/scripts/arm/ink.ts, Canvas2D): every line is a pen stroke, a tapered shape whose width follows the pressure, with a lighter second pass. Hatching is clipped to each part and fixed to it, so it moves with the part. The light comes from the top left: the dark side of each link is hatched and its edge drawn heavier. The wobble changes every 125 ms (`--ws-boil`) while the arm moves and holds still at rest. Parts after the sketch: hatched base plates against the wall; housings with a face ring and a hatched hub; the upper arm with its flange line; the forearm's neck, a labelled sleeve and a knurled cuff; the claw's mount, collar, yoke and rivets; two curved talons. The cable and the hose are ropes pinned along set directions, so they hang and swing with the arm. The CAD, halftone and render looks, the look strip and the tool keys are deleted (cad.ts, gl.ts, shapes.ts).

The card is a SIM card from the mood board (0.3 by 0.5 u, one corner cut) and a rigid body (card.ts): gravity, friction, a bounce only on hard landings, sleep once still. The arm is a moving body made of circles (`colliders` in parts.ts). It pushes the card and never bats it: a part counts as 4 u/s at most, and the card leaves about as fast as what pushed it. A card pressed against the bench squirts out to the side.

The machine (rig.ts):
- Proportions: base link 1.0, upper arm 2.6, forearm 1.7, and 0.88 from the wrist to where the claw holds. J0 sits 0.6 u above the bench (was 0.85 with a 1.1 base), so the claw reaches the bench and the middle of the sheet.
- Where it can reach: a grid built for each size marks the places the claw reaches with a natural angle (the elbow bends one way only and stays inside the sheet; wrist and claw clear the bench and the wall). A pointer outside it moves to the nearest place inside, so the arm goes as close as it can instead of contorting. Carrying the card, a second grid keeps the claw within 26° of level, so the card hangs straight.
- How it moves: the claw's target glides in a straight line (5.2 u/s, 24 u/s²). Every step, damped least squares finds the joint angles for that point and the claw's angle, starting from where the joints are, with soft keep-outs for the elbow, wrist, claw and tips, a weak pull toward a rest pose, and the heavy base costed most so it moves least. Each servo drives toward its angle with its own speed and acceleration limits and brakes in time, so it never runs past. A stiff spring on each joint gives the arm its weight. The claw's wanted angle turns at most 3 rad/s.
- The pick: a click on the card sends the claw over it first, then straight down at 40% speed. It closes, the card settles square between the talons over 0.16 s (the nearest quarter turn), and the arm lifts it to 0.55 u above the bench. Knocked away on the way down, the claw goes back over it. It takes or lets go only when the joints are nearly still, so nothing flicks. Holding, a click elsewhere puts the card down there: it falls from the claw and lands.

Fixed:
- Arm swings oddly: the servos chased a moving target as if it stood still, so they ran past it whenever it stopped or turned (the base by up to 33°, the claw up to 2 u off its path). Now the joints are solved from where they are and each servo brakes in time. Over ten test moves, empty and carrying, no servo passes its target, the claw runs past its goal by 0.16 u at most, and it arrives in 0.5 to 1.9 s.
- Card held wrong: the card settles square in the claw, centred where the talons meet it, and stays level while carried.
- Not flexible enough: the old arm reached about two thirds of the sheet and folded awkwardly toward the rest. The new proportions reach the middle, and the reach grid takes it as close as it can get everywhere else.
- The card's ragdoll: the claw swept sideways into the card and squeezed it against the bench until it shot to the top of the sheet, and a hard landing rolled it along the bench like a wheel. The pick now comes from above, the arm pushes instead of batting, the open claw is wider (0.75 rad) so a falling card clears the talon tips, and on the bench its spin drains: a hard landing tips it over once or twice and it settles in about a second.
- The hoses had no weight (their gravity was in px, not u). They now hang, shorter (cable 1.65 u, hose 2.4 u), and the cable never dips below the bench.

Checks: `npm run check` and `tsc` clean; build and contrast pass; no em dashes in the new files. Scripted stills at 1440 x 900 and 390 x 844 (park, track, grab, carry, drop, settle, push, reach). A live probe with a real pointer and keyboard: it tracks, picks up the card, carries it, drops it, takes the arrow keys and Space, parks after the idle time and stays still under reduced motion; no console errors. Frame step plus draw: median 1.7 ms at 1440 (headless).

Open: at two spots near the shoulder the claw stops 15 to 28 px short, where its angle and the top of the sheet compete. Moves along the top curve up to 1.4 u off the straight line (the joints take the easier way round). Carrying near the top, the arm stops short where it could only reach by tipping the card. Not measured: frame rate on a real GPU.

### Tuning (2026-12-12)
Owner: "Tune the arm first". Measured with twelve pointer jumps across the sheet, empty and then carrying the card, at 1440 x 900; each move's path plotted over the sheet. Before: the base and shoulder hit their top speed on most moves, so the claw fell behind its glide and the 0.5 u leash dragged the glide off its line; the claw's angle came from a coarse search (12 leans by 15 angles), so it swung up to 220 degrees in one move; and a straight line through the gap by the shoulder, where the claw cannot reach, sent it wandering up to 3.3 u off course.

Now (rig.ts, Field):
- The posture is mapped once per size: for every place the claw can reach, the joint angles that reach it, each solved starting from the places already solved next to it, so neighbouring places are reached the same way. A place counts when the claw gets there exactly with its angle within 1.2 rad of the natural one (0.45 carrying), the elbow up and inside the sheet, wrist and claw clear. At 1440, 381 of 627 places (302 carrying).
- Every step the joint targets are that posture at the glide, put exactly on it by two steps of inverse kinematics.
- The glide goes straight when the line stays in reach, else round the gap by the shortest way.
- The glide is never faster than the joints can follow: no joint is asked for more than 70% of its top speed, here or a little ahead (never below 1.2 u/s).
- Where two neighbouring places are still reached different ways (a seam), the jump is eased out over about a third of a second instead of snapped.
- Taking over from parking, or picking up and putting down the card, the posture eases from where the joints are into the field's.
- Carrying high, the claw may lean out half as far as it does empty, so the card can go higher.

Result over the same 24 moves: the worst stray off the straight line 0.8 u empty and 1.0 u carrying, both on the move into the corner by the shoulder (was 3.3 u); the others 0.5 u at most, most under 0.3 u. No overshoot past the goal except 0.46 u on that corner move. 22 of 24 arrive; the two that do not are out of reach and stop within 0.11 u of the nearest place in reach.

Tried and dropped: solving every place on its own (more seams, because the best pose jumps between neighbours); solving the posture only from where the joints are, with the glide capped by the arm's Jacobian (the posture corrections still drove the joints to their limits); feeding each target's speed forward into its servo (the claw ran past and strayed 3.5 u).

Open: the paths still bend gently (most within 0.3 u), because the joints lag their targets by different amounts. The wrist still reaches its top speed on three moves. The corner by the shoulder stays awkward. The elbow touches the top of the sheet when the claw reaches for the nav, as before.

## The new Night (2026-12-12)

Owner: "Build the night, tune later", then picked, from four questions: the sheet slides off for the switch; the sections get the full workshop look; the header the arm reaches is the Night navigation; the intro and the footer are adapted, not dropped. Built in stages, each committed locally; nothing pushed.

### Stage 1: the hero
- The arm's workshop sheet (src/components/Workshop.astro, from the draft) is laid over the home page's hero. The hero under it is Day's print, always: name, lede, status, plate and the orbit drawing. Nothing under the sheet changes colour, so the switch repaints nothing but the sheet's position.
- The switch: by Day the sheet slides off upward, the arm riding on it, its bottom edge casting a shadow on the print; by Night it slides back down (`--dur-sheet` 1100 ms, `--ease-in-out`). Once off it is hidden, so its links leave the tab order. Reduced motion: it dissolves in 300 ms instead.
- One h1 at a time: each mode hides the other's heading once the sheet has finished moving.
- The sheet's header carries the five sections and its own Night / Day switch. Over the hero by Night the side navigation steps aside; into Day it returns once the sheet has gone, so it never lies on the sheet.
- The black hole retires: the scene draws Day only and rests while the sheet covers it; the trace worker, the lens and the Mass reveal no longer run. Their code is still in scene.ts and bake.ts, to be removed in the cleanup stage.

### Stage 2: the header
- By Night the navigation is the sheet's header strip at every width and on every page. On the home page it waits above the screen while the sheet's own header shows, then slides down (`--dur-base`, `--ease-out`) once that has scrolled away, and goes back up when you return to the top.
- The bar: the mark and name, the five sections as cells (number and name), Night / Day. The current section's cell is lit (panel ground, bright text, `aria-current`); a reading line along each cell's foot is full for sections read and fills for the current one, as the rail's did.
- On a phone the cells fold into one button that names the current section, with its reading line, and opens the same index panel. Going down it steps up out of the way; any scroll up or focus brings it back.
- The side rail and the chips are Day's only. By Night the page's columns no longer leave room for the rail, and links land below the bar.

### Section drafts
/drafts/sections/: Missions, with the same owner-supplied content (placeholders included), in three looks, so only the look changes. All three keep to mono plus signal lights (green LED for a live mission) and the sheet's tokens.
- A Drawing set, lines for what is designed: the section is a drawing sheet like the hero's (frame, zone marks, crosshair grid), the title on the dot-matrix display over a dimension line, the work drawn as parts (screenshot frames crossed as drafting placeholders), facts as callouts with leaders, a title block in the corner.
- B Parts tray, the work as hardware: a label-maker strip for the title; the missions are cards in a tray's recessed slots, the lead a SIM card with its chip and a screenshot window, the rest SD cards with ridges and a lock slider; status as a rubber stamp set a few degrees off.
- C Instrument panel, dots for what is displayed: a rack panel with screw heads, the title on a dot-matrix screen with the blue display glow, a row of LEDs, one per mission; each mission a channel module with its name on a display, a halftone screen for the screenshot, and readout rows with dotted leaders.

Owner: "recall the reference photos I sent, find that type of vibe". A, B and C were drawn: outlines and ruled panels. The board (design/refs/2026-12-11) is something else:
- One physical object per frame, centred on black with room around it: an SD card, a barcode folder, an encrypted TXT file, a floppy, a translucent folder, a stamp, a weather radio, an LCD player.
- Rendered, not drawn: matte plastic lit from above, a light lip on the top edge, moulded wells, embossed lettering, soft shadows.
- Small pad-printed spec text on the objects (codes, modes, states), dot-matrix screens with their unlit dots showing, pixel icons.
- Mono, with one signal each: a green LED, an orange side button, a blue display glow.
- Halftone where a picture would be (the hand, the eye, the stamp's figure), and the CAD sheets and the crosshair grid behind it all.

/drafts/objects/, D Objects on black: Missions in full. The missions are SD cards; the one being built sits half in a reader whose screen shows its file (name on the dot-matrix display, status with its LED, the facts), with arrow keys and Eject, and the orange button on its edge. The other two lie beside it, their spec printed on the card. Below, the set: the object each other section would be. Logbook floppy disks, Experiments moulded files with a small display, Profile a perforated stamp with a halftone field, Transmit a radio. All CSS, no images; geometry in em from `--obj-unit`, colours in the `--obj-*` tokens. Not yet: the objects do nothing on hover or click (the reader's keys and Eject would cycle and swap the cards).

Owner on D: "I like the objects but I don't want to necessarily copy it 1 on 1", and an engineering table you can play with, like kenzakarly.com; the owner will make a table reference of their own too. What kenzakarly.com does, by hand at 1440: everything is DOM, the page a dotted crosshair grid; blocks you click, words that light letter by letter under the pointer, a card on a lanyard you drag and flip, blocks that shift a little with the pointer. Taken from it: things on a surface that you pick up, drag, let go and turn over. Not taken: its look (light ground, navy and maroon blocks, figure drawings, the lanyard).

/drafts/table/, D2 The engineering table. The night sheet laid on the felt, the sections lying on it as parts, each on its own traced outline with a short label (a shadow board), so a part moved leaves its place drawn.
- Pick up: a part lifts (bigger shadow, 4% up), hangs back a few degrees against the way the hand moves and swings as that changes. Let go: it keeps the hand's speed (capped), slows on the felt, turns back softly at the table's edge and settles to its resting angle. Dropped near its outline at low speed it slides home on a critically damped spring.
- Tap: the part turns over (0.6 s, `--dur-flip`); the back holds the section's facts and its link. The face away from you is inert, and focus goes to the face that came up.
- The reader is bolted to the table. Drag a mission card to its slot and the card goes in, half hidden, the one that was in goes back to its outline, and the screen shows the card's mission on the dot-matrix display with its status LED. Picking a card up out of the slot ejects it.
- Keyboard: each part's face is a button (Enter turns it over); arrows move it, Shift for bigger steps; R puts a card in the reader. Still mode: no swing and no throw.

The parts, made this site's own rather than the board's compositions: SD cards with the site's mark, the mission name on a recessed dot-matrix strip, the status LED and a 24 mm dimension line along the foot (real SD width); a slim reader with a screen and a slot, not a radio's layout. Logbook a dark 3.5 in disk (90 × 94 proportions) with a ruled paper label and the number large. Experiments a see-through folder with three tabs, one per tray (Posts, Games, Skills). Profile a perforated stamp: a halftone planet under the Day orbit (a tilted ring), 04 and the callsign, struck with an orange postmark carrying the real build date. Transmit a handheld radio with an aerial, a knurled channel knob, CH 05 on its display, a slot grille and the orange press-to-talk button on its side. New tokens: `--obj-felt`, `--obj-card`, `--dur-flip`.

## Monochrome (2026-12-15)

Owner's new brief (in their brief file): "I'm removing the day, and turning night into dark mode that is monochrome-ish, imagine the perfect shade of both white and black, not too dark not too light etc. I want it simple, around 3-4 sections, hero and footer included." Answers to three questions the same day:
- Sections: Work + About. Hero, Work (the missions), About (the profile, with the logbook and experiments folded in), and the footer, which takes the message form.
- The robot arm stays as the hero, in mono.
- The workshop look goes: no dot-matrix, no crosshair grid, no hardware objects or table. One sans (Archivo) and one mono (Fragment Mono). "I'll design the work and about sections later": those two are the owner's.

So the black hole, Day's cyanotype hero, the mode switch and the section drafts A to D2 all retire once a pair is picked.

/drafts/mono/, four pairs of near-black and near-white, picked with `?p=a|b|c|d` or the picker. Same page in each: the arm hero (header with Work, About, Contact, which the arm reaches for; a plain wall a step up from the ground; the name in Archivo 500 along the foot with the one line, and a small mono status), Work and About as plain stand-ins on the owner's facts, and the footer with the form. Every pair has six roles: ground, raised, rule, strong (field borders, 3.3:1), muted (7:1), text.
- A Neutral, no tint: #161616 / #e9e9e9, 15.0:1.
- B Warm, soot and bone: #191714 / #efebe1, 15.0:1. Recommended: the bone white makes the ink arm read as a drawing, and the warm black keeps the page from looking like a default dark theme. The tint is very slight, nothing like the rejected orange.
- C Cool, graphite and frost: #14161a / #e8ebef, 15.2:1. A breath of the old blue.
- D Soft, charcoal and chalk: #222220 / #dfdeda, 11.9:1. The lightest black and the softest white, for "not too dark not too light" taken furthest.

None is pure black or pure white (today's Night ground, oklch 0.155, is darker than all four). The arm's status light is the text colour, not green or orange. Tokens: `--mono-{a,b,c,d}-*` and `--mono-*` in tokens.css, drafts only.

### Built (owner: "A Neutral")

The Neutral pair is the site's only palette: `--mono-*` primitives, `--c-*` roles (ground, raised, rule, strong, muted, text). The other pairs are gone.
- Removed: Day (the cyanotype hero and its WebGL scene), the Night / Day switch, the black hole, the Night console, titles and seams, the footer's lit grid and rolling orbit dial, the side rail and index panel, Instrument Serif, and the drafts (arm, sections A to C, objects D, table D2, mono). The footer's toys went with the old look: they were amber and orbit-themed, and the page is now meant to be simple. A mono version can come back if the owner wants a toy at the foot as well as the arm.
- Hero: the arm on the plain ground, bolted to a wall panel a step up; the header holds the name and Work, About, Contact, which the arm reaches for. The name in Archivo 500, 52 to 152px, along the foot, its top edge the bench. A small mono readout: the arm's status with a dot (lit while it moves), and where it aims. The arm's code now finds its parts by data attributes, has no dot-matrix readout, and reads its colours from the page roles.
- The bar that follows the page: hidden while the hero's own header is on screen, then it slides in; marks the section you are in with an underline; on a phone it steps away while you scroll down.
- Work and About: plain versions on the current content until the owner's designs. Work is the three projects with their facts; About is the owner's paragraph, the facts, and Experiments and Logbook as short lists.
- Footer: the message form (disabled, with the offline notice, until a form service is chosen), Elsewhere, and the foot line.
- Kept: the Seam intro (now in the page's colours), fast travel, the 404 and the specimen, rewritten small.
- The intro on every load (owner: "I cant view consistently, fix then push"): once per visit meant a reload, a return from another page or a section link never showed it, so the owner could not count on seeing it. It now plays on every load of the home page with full motion: a first load, a reload, a load at a section (`#contact`) and the home link from another page. Not on an in-page link (no load), and never in still mode (reduced motion, Save-Data, 2G). Any click, key, wheel or touch still ends it at once, so a returning visitor is never held. The visit memory (`sessionStorage`) and the `?intro` review link are gone. Supersedes the frequency in "Logo intro: Seam".
- Checks: contrast, audit and perf moved to one mode. The audit now also measures text under the arm's canvas by pixels. Perf's interaction check is a tap on the arm instead of the switch; the WebGL fallbacks are gone with the WebGL.

## Robot arm: glitch pass (2026-12-16)

Owner's brief: "make optimization improvements and tune the arm so it doesn't glitch, ask questions for clarification". Answers: every glitch listed (snaps at the links, goes over the top, jerks while following, the SIM card), plus "phasing glitches on the floor when trying to reach for the sim card at a corner" and the drawing near the claw "where the panels switch sides instead of staying consistently on one side"; on both desktop and phone; the reach into the header "As it is"; and one optimization, a faster first response.

Measured first with scripted runs of the arm (jumps, sweeps, jitter, link reaches, picking the card at five spots, parking) at 1440, 1024 and 390, then fixed cause by cause.
- Panels switching sides. Each part chose its dark side per frame from the light, so as the forearm and claw turned, the label, flange and hatching jumped across (19 and 7 flips over 30 moves). Now the labels, flange and rib sit on one fixed face per part (the face they show at park, so the resting arm looks the same), and the hatching is drawn on both sides with a weight that crossfades as the part turns.
- Snaps and jerks. The claw could move at up to 16.4 u/s for a frame (5.2 is its normal top speed) when the joints caught up after falling behind. Now the claw's own speed is worked out from the joints' and capped at 6 u/s: past it, every joint slows in the same proportion, so the claw keeps its line. The joints' spring is calmer (less flex, more damping), so a stop no longer wobbles. Worst frame now 8.5 u/s at 1440 (11 frames over 7.5, from 47 over 9), 7.2 at 1024, 7.3 at 390.
- Over the top. Only the elbow was kept below the page top; the wrist and claw went up to 77 px past it. Now the elbow, cuff, wrist, claw centre and the claw's outermost point all keep below y = 0, in the solver and in a last clearance check on the arm as drawn (servos and springs). The reach into the header is kept, as asked: nothing goes past the top of the page.
- Through the floor at corners. The floor check used the claw's centre line, so the open talons sank up to 73 px into the bench reaching for the card in a corner. Now the open, part-shut and shut talons and both pivots are checked against the bench and the wall, in the reach maps, the solver and the clearance check: at most 0.3 px.
- The SIM card. It could sink up to 50 px into the bench when pressed, and at 1440 it could be pushed past where the claw can reach. Now a last pass moves it out of the bench, wall and plates after every step, and it stops where the claw can still pick it up (at 1440 about 1115 px, not the page edge; at 1024 941 px; narrower screens the page edge). Picked at all five spots at every width.
- Reaching for a link, the claw now shuts to point (shut, it fits under the top of the page) and taps with a quick part-open. It stays open while the card is between its talons, so it never carries the card off. At 1024 it taps 18 px below Work and About rather than on them; at 1440 and 390 the links are past its reach, as before.
- Faster first response. Building the two reach maps took 140 to 190 ms in one block at load (380 to 420 ms on a phone with the CPU slowed 4x), freezing the page. The build is now cut into 6 ms slices between frames and takes 52 to 79 ms; the solver skips ahead when it stalls and the claw's outline is looked up from tables, so the maps are the same place for place. Blocking time on the slowed phone fell from 330 to 420 ms to about 60 ms; on desktop to 0 to 22 ms. The arm is drawn parked until the maps are ready.
- Checks: check, build, contrast, audit (no problems) and perf (all budgets met: phone LCP 908 ms, a tap on the arm 64 ms to the next paint, 60 fps following the pointer). Drawing takes 1.2 to 2.2 ms a frame (median); at rest nothing is drawn.

### Shading near the claw, fixed to one side (2026-12-16)

Owner, after the pass: "There is still a small issue with the mechanical arm near the claw, where the shading keeps changing sides, overlapping the panel, etc. I would suggest to just keep it as one consistent side". The pass had fixed the labels to one face but left the shading following the light, fading from one side to the other; on the forearm and the claw mount it then ran across the labels. Answers: the shading stays fixed, away from the labels; for the base and upper arm, "The whole arm looks consistent asides the part near the claw".
- Measured over about 1,200 poses at each of 1440, 1024 and 390: the base and upper arm never leave their resting side (0%), so they are unchanged. The forearm's shading sat on the other side 57 to 78% of the time, the claw mount's 28 to 49%.
- Now the forearm and the claw mount carry their hatching and their heavier wall line on the face opposite the label, always: the side they shade at rest. The heavier talon edge is fixed the same way. At rest the arm looks the same (only the forearm's shaded wall line is a touch heavier).
- Checks: check, build, audit and perf pass.

## Robot arm: card marker and limits (2026-12-16)

Owner: "If I spam click the sim card, I see this circle that doesn't really represent clearly to what it does and it looks weird when spammed ... There's also a sim card glitch that happens when I push it into the robot arm. please fix the limits." Answers: corner brackets on the target; finish each move; the base is solid and the arm stops.

**The marker.** The circle was the next waypoint, not the target: it hopped from above the card to the card, and every click redrew it at full size, so a burst of clicks read as flicker. Now four small corner marks frame what the claw is going for: the card (they turn and follow it) or the spot clicked, and stay until the claw gets there. They close in once on a new target (`--dur-base`, `--ease-out`), then hold still.

**Rapid clicks.** Another click on the card while the claw is going for it, closing on it or putting it down, or on the spot it is already headed for, is ignored, so a move never restarts halfway and the marks never jump. Once the claw holds the card, a click puts it down, as before.

**The limits.** The card passed through the base: only the arm's moving parts pushed it, and nothing stood in its way at the base. Pushed against the base, the arm drove 31 to 40 px into the card.
- The base is solid to the card, like the bench and the walls: the card stops against it.
- The claw can't reach into its own base: the reach maps, the reflex that keeps parts clear and each move all keep its edge out of the base.
- When the card is jammed (pressed, nearly still, against something solid) the arm stops pushing, like a force limit: a step that would press further into it is undone.
- The arm's worst overlap with the card when pushing it into the base: 40 to 8 px at 1440, 31 to 3 px at 390. The card no longer passes through the base at any width.

**Picking it up again.** With the base solid, a card resting against it sat where the claw could not come straight down on it at 1440 (the nearest it could pick up was 0.95 u away, on end 1.21 u), and the claw went round and knocked it. Two changes: the claw now waits above the card only as high as it can come straight down from, and when the card is between its open talons, closing takes it, as a gripper takes whatever is between its jaws. A card touching the base is now picked up flat or on end at 1440, 1280, 1024, 768, 390 and 375.

Checks: check, build, contrast, audit and perf pass; the glitch probe matches the last build (one extra frame at 7.6 u/s in a fast sweep, peak 8.5 u/s unchanged); parking, link reach and every card spot work at all widths; the reach maps take 6 to 10 ms longer to build, still in slices, no long tasks.

## Optimization and bug pass (2026-12-17)

Owner: "optimize and check for bugs". Measured first, then walked the built page at 1440, 1024, 768, 390 and 375 (intro, scrolling, the bar's current section, every link, the 404 page, the specimen, keyboard, taps, resizing) and drove the arm through its edge cases.

**Optimized.** The page used Archivo's width file (90 KB) but never sets a width (it was fixed at 100%), so it now loads the weight-only file (35 KB). Fonts per visit fall from 113 KB to 59 KB, and the name paints on a throttled phone in 904 ms, from 1,228 ms. The page renders pixel for pixel the same at 1440 and 390. The `--wdth-body` token went with it.

**Bugs fixed.**
- A click or tap on the card while the arm was still building its reach maps (during the intro, or right after a resize) was lost: the parked claw counted as arrived, shut on nothing, and never went for the card. Clicks and link taps now wait until the maps are ready, then the claw goes.
- After the card-limits change, a card wedged against the base could stop the arm from parking: the force limit held it short of its park pose for good, so it stayed on "Parking" and its frame loop never stopped (a constant drain on battery). Now a parking arm held back by a wedged card rests where it is, and a move held back that way ends there. The arm also eases its claw back out of a wedged card it is already in (the base can push the card back into the claw): its deepest press when pushing a card into the base fell from 0.071 u to 0.027 u, and sweeping across the card at 390 from 6 px to 2 px.
- A stale comment in src/data/transmit.ts pointed at a component and a tag that no longer exist.

**Checked and fine.** No console errors, no sideways scroll at any width; the bar marks the right section all the way down; Work, About, Contact and Back to top land in place; the keyboard drives the arm to the card, takes it and puts it down; a tap takes it on a phone; resizing while it holds the card, or three times in a row while the maps build, keeps working; parking, link reaches and every card spot along the bench work at all widths; the drawing costs 1.2 to 1.9 ms a frame and nothing runs at rest.

Checks: check, build, contrast, audit and perf pass.

## Nav panel drafts (2026-12-17)

Owner's brief: an interactive navigation bar after their sketch (three plates: RON, the buttons, a kill switch at the far right), "swiss engineering design but ... an analog feel", and the arm does the clicking: it lines up, then presses, "something mechanical that comes out from the center of the claw or just the claw itself". Three drafts. Then the kill switch, its crash screen and game, then optimization; this entry is the first stage only.

Answers before drafting:
- Arm reach: "I want to see three different mock scenarios before I decide".
- Drafts: the switch type and how the arm works it, one each. The section in view stays lit.
- Finish: rendered mono, one red lamp.
- RON mark: "Show me places where it can be then I'll decide", with toggles for the mark and the wordmark in each place, alone and together.
- Kill switch, for the next stage: a blue crash screen; the game and the terminal repair in the site's greys; one wave, about 30 to 45 s, either outcome starts the repair, Esc or Skip leaves; lift the guard, then flip, worked by the visitor, not the arm.

**Where to look.** /drafts/nav/ (noindex). The picker at the bottom right switches the draft (`?d=a|b|c`), the scenario (`?s=1|2|3`) and the marks (`?nav= hero= foot= intro= tab=`, each `l` mark, `w` wordmark, `b` both, `n` neither). It keeps every choice in the address, so a reload or a shared link shows the same page. `intro=n` empties the intro, so it skips it.

**The panel.** Three brushed plates, screwed on, with a seam, a bevel and a drop shadow, after the sketch: the name plate on the left, the section plate in the middle, the kill switch plate at the far right. In the hero the section plate hangs from the header on two rods, like a crane pendant, low enough for the claw to reach it (the claw cannot reach up close to its own base). Its place is worked out from the arm's own reach map at each size: the nearest place to the middle where the claw can press all three switches, set inside that band rather than at its edge. The plate grows with the arm (`--arm-u`), up to 1.45 times. On phones the switches stack in a column (scenarios 2 and 3). When the hero leaves, the same panel follows the page as a slim bar, its hardware at half size.

**The drafts** (each from a real control, drawn in the site's mono):
- A, guarded toggles (the shuttle's trim panel): a ribbed bat lever between two wire guards; up is on. The arm half shuts its claw and flicks the lever with a talon.
- B, latching push buttons (an aircraft's caution panel): a square cap with a skirt that latches in and shows a lit bar; the last one pops out. A pin slides out of the centre of the claw and presses it, the claw held still.
- C, square keys with the legend on the cap (a lab instrument's keypad): the key in view glows. The shut claw taps it.

**How the arm presses.** A click or tap on a hero switch asks the arm (event `arm:press`). It works out where the claw must be for its tool's tip to land on the switch, lines up just short of it, pushes along the claw's own axis at half pace, stays a beat, and backs off; the page travels at the moment of contact. Pointing at a switch (or focusing it) primes the arm: the claw goes to its line-up spot and takes the tool's grip, so a click only has to push. If the arm cannot reach, or the press takes longer than 4 s, the switch presses itself. The keyboard and reduced motion always go at once. If the claw stops getting closer while lining up or pushing (the guards at the top of the page can settle it a little off the line), it goes on from there instead of hunting: the slowest press fell from 3.8 s to 2.4 s. Click to contact is 0.5 to 2.4 s, and 0.4 to 2.1 s when the pointer was already over the switch.

**The scenarios.**
1. Hero: the arm presses in the hero; the bar that follows the page presses at once.
2. Panel: the same, but on phones the section plate hangs lower, beside the arm, so it can reach.
3. Always: from the bar the page first goes back to the hero, the arm presses, then it travels (about 2 s at 1440).

Reach, measured at the actual press points: scenario 2 reaches all three switches in every draft at 1920, 1440, 1280, 1024, 768, 390, 375 and 360. In scenario 1, at 1024 and 768 B and C reach some switches, and at 390 none: those press themselves.

**Kill switch (stage one).** The guard lifts on the first click (the cover swings up and the lamp lights red), the lever flips on the second, then a note says the crash screen comes next and it resets. The cover drops back 3 s after the pointer or the keyboard leaves. The guard comes before the lever in tab order.

**Marks.** The owner's RON wordmark (src/assets/ron-mark.svg, cleaned of its embedded metadata) and the TA mark can each go in the name plate, the hero's name, the footer, the intro and the tab icon. The intro draws whichever is chosen, with the live Seam's pen and parting.

**Arm changes** (src/scripts/arm): the press, the pin, the priming, and the reach check, which now asks the arm's own solver as well as the reach map. The home page does not use them: the glitch diagnostics at 1440, 1024 and 390 match the committed build exactly. Tried and dropped: not blending the reach map across a seam (it added speed spikes on phones) and solving the push from the joints rather than the map (the claw fell away from the button).

**Checked.** Check, build and contrast pass (the plate legends are 4.56:1 at worst). In real time: a click presses and travels in every draft; on a phone a tap does the same in every draft (2.1 to 2.2 s); the keyboard travels at once; scenario 3 from the bar goes to the hero, presses and travels; the kill switch lifts, flips, resets and drops back, by mouse and by keyboard; the marks switchboard, its address and the intro replay work. No console errors.

**Open, for the owner.** Pick a draft, a scenario and the marks for each place. Then the crash screen, the game and the repair.

## Nav console (2026-12-17)

Owner's verdict on the three drafts above: an F. "What I meant by the robot arm interacting was that the robot clicks not the user"; the panels and the kill switch were not to their liking. "Improve tenfold on a single design, also think about swiss engineering/minimalism ... but don't make it too minimal."

Answers before the redesign:
- Who clicks: the arm, always, at every size. A visitor's click is only the order; a switch never flips itself. The keyboard still goes straight to the section.
- Off the hero: a slim bar follows the page; a click on it goes back to the arm, the arm works the real switch, then the page travels.
- Design: between the shuttle trim panel (grey painted plate, white legends under a bracket, steel wire guards, ribbed paddle toggles, slotted screws) and the Swiss instrument panel (a strict grid, grotesk legends, lit indicator windows). Rendered objects, as on the reference board.
- Kill switch: the arm lifts the cover and flips the toggle; the lamp lights red. The crash screen is the next stage.

The drafts' three switch types, three scenarios and the visitor-worked kill switch are gone (Panel.astro and nav-drafts.ts deleted); the marks switchboard stays.

**Where to look.** /drafts/nav/ (noindex). The picker at the bottom right keeps only the marks.

**The console.** Painted plates hung from the header on steel rods: the name plate (RON) in the header, a "Sections" plate and a "System" plate. The paint is a lit gradient with a faint grain, a chamfered top edge, the plate's thickness below it and four slotted screws. Each section is one column of the grid: its legend (Archivo, uppercase), a lamp window, a ribbed paddle toggle on a hex nut between two wire guards, and its index (01 to 03, Fragment Mono). The kill switch is the same column on its own plate: "Kill", a red lamp, and a bat toggle under a chrome flip cover hinged at the top. The section in view lights its lamp and its lever stands up; the others rest down. All the hardware is SVG with shared gradients (src/scripts/drafts/console-gear.ts draws the lever, the bat and the cover at any angle, lit from the top left). Every size and colour is a token (`--paint-*`, `--legend*`, `--steel-*`, `--lamp*`, `--signal*`, `--console-*`, `--plate-*`, `--gear-h`, `--mod-w`), with smaller ones for phones.

**How the arm clicks.** A click on a switch is an order (`arm:press` with a path): the claw lines up just under the lever's tip, waits until its joints have settled, then pushes straight up along the lever. The lever follows the claw as it goes (5 to 9 frames), snaps over at the top (`--dur-snap`), the lamp lights, and the page travels. Click to travel: 1.1 to 1.7 s on desktop and tablet, 1.6 to 2.4 s on phones. The kill switch takes two pushes: up under the cover's lip (the cover follows the claw, then swings open), then under the bat (the toggle follows, the red lamp lights). A note says the crash screen comes next, and 3 s later (`--kill-wait`) the cover drops and knocks the toggle back off. On the keyboard, and in still mode (reduced motion or Save-Data), the same steps happen at once without the arm.

**Where it hangs.** Worked out at load, after the fonts, from the arm's own reach map: the parked arm covers much of what it can reach, so the console hangs beside it, at the place nearest the middle where every push is clean. Clean means both ends of the push are reachable, every point along it is too, and the joints turn smoothly along the push and over the last 0.4u of the way in (no posture seam, where the wrist would swing round). The scale steps down from 1.3 to 0.78 times until a place fits. It finds one at every size checked (1920, 1440, 1280, 1024, 768, 430, 414, 390 and 360). The kill switch sits at the console's right end rather than the page's far right corner, because the claw cannot reach the top right corner. On phones the kill plate hangs under the sections plate, at its right end, its name and lamp beside the switch, so the console is narrow enough for the band the phone's arm can reach.

**The bar.** Off the hero, a slim bar follows the page with the same plates at bar size: RON, one lamp and name per section, and Kill. A click scrolls back to the hero, the arm works the real switch, then the page travels (2.4 s to Contact at 1440). On phones the bar hides while scrolling down.

**Arm changes** (src/scripts/arm): a press along a path (`from`), with the line-up checked for seams (`smooth`) and the approach; a lever push waits for the joints to settle (every joint under 0.4 rad/s, any blend across a seam under 0.05 rad) and blends across a seam faster while lining up; `parked()` gives the parked arm's outline for the placement; `pressTip` reports the tip during a push so the lever can follow it. The home page does not press: the glitch diagnostics at 1440, 1024 and 390 match the live build (74bd168) exactly, and the home page is pixel-identical to it at 1440 and 390.

Tried and dropped: hanging the console just under the header (it sat on the parked arm); short rods (the plates straddled the header line); a column of switches on phones (the top lever was out of reach); one row on phones (the left levers fell in the dead zone near the base); checking 0.8u of the approach for seams (no place on phones); pushing as soon as the claw stopped (a wrist still blending across a seam carried the push off the lever).

**Checked.** Check, build and contrast pass (the legends are 5.50:1 on the paint at worst, the index numbers 4.59:1, each lamp lit against unlit 3.79:1 red and 17.59:1 white; these pairs are now in the contrast check). In real time at all nine sizes: every section click is pressed by the arm, the lever follows the claw, the page travels and arrives; the kill switch lifts, flips, lights and resets; the keyboard travels at once (0.44 s); from the bar the page goes back to the arm, the arm presses, then it travels. Pushes traced frame by frame are straight. No console errors.

**Open, for the owner.** The console as a whole, and the marks for each place. Then the crash screen, the game and the repair.

**Verdict.** "It fails, we'll do another approach": the whole thing missed the vibe, its position, the rendered hardware, the arm's clicking and the kill switch. Rendered grey hardware clashes with the flat mono page and the ink-sketch arm. Replaced by the nav strip below (Console.astro, ConsoleBar.astro, console-gear.ts and nav-console.ts deleted).

## Nav strip (2026-12-17)

Stills first, this time: three on the real home page, each with the real arm pressing About (design/shots/nav-stills, gitignored): A drawn plates, B Swiss lines, C a ruled strip with ink switches. The owner picked **C**: the page's own header, rule and type across the top, with only the switches drawn in the arm's ink, hanging under the rule. For the reach (the claw cannot get up to the rule at most sizes, nor to the far right) the owner chose **a telescoping rod from the claw's centre**.

**Where to look.** /drafts/nav/ (noindex). The picker at the bottom right keeps the marks switchboard.

**The strip** (src/components/drafts/Strip.astro). The hero's header: RON at the left, the sections, and Kill in the far right corner, in the page's own type (Archivo, uppercase, `--strip-size`) above the header's rule. Each section has a lamp, a short bar over its name (lit for the section in view), and under the rule a push button drawn in the arm's ink: a nut and a ribbed barrel with hatching on its shaded side. Kill has a round red lamp and, under the rule, a guarded toggle: a hatched cover hinged along its top, and behind it a toggle on a nut. A hairline sets Kill apart from the sections. From desktop width (64rem), and on any landscape screen from tablet width (48rem), the sections sit in equal cells (`--strip-cell-w`, 6rem, 5rem below desktop width) where the arm pushes up under them best: the first one's middle 4.75 of the arm's units out from the page's left edge (`--strip-secs-u`; a little right of the middle, as in still C), or as far out as leaves Kill `--strip-kill-room`, with the mono "Sections" tag before them. Portrait and on phones they sit a little right of the middle (`--strip-lean`), clear of the arm's shoulder, and the tag goes. The strip ends at 9.7 of the arm's units at most (`--strip-reach-u`) and at 112rem, so Kill stays in reach: on most screens it is in the far right corner, but on short wide ones (a 1440 or 1536 laptop with the browser's bars, where the arm's size is set by the height) and ultra-wide ones it sits where the arm's reach ends, with the header's rule running on past it. The bar copies the arm's unit so its strip lines up with the hero's. The hardware is SVG made at build time (src/scripts/drafts/ink-svg.ts): every line inked twice, a little off the true line and overshooting its ends, from a fixed seed per part, so it wobbles like the arm's own ink and the same way on every load. It scales with the arm (`--arm-u` over `--ink-u`, within `--ink-k-min` and `--ink-k-max`). One colour on the page: the kill lamp (`--signal`).

**How the arm clicks.** A click is an order (`arm:press` with `rod`: the switch's underside, how far in to push, and boxes to keep clear of: the header and every switch). The claw glides to its stage below the switch and, over the last 1.2u of the way, turns joint by joint into an aimed posture of its own, at a pace set by how far its joints must turn (0.22 to 0.9 s; near the top of the sheet its claw naturally hangs pointing down, so it lifts its forearm and turns its wrist up); and once its joints are still and on aim, a telescoping rod slides out of the claw's centre between the half-open talons (2 to 6 tubes, more the further it goes, a collar at each joint, a pad on the tip), pushes the button in, and goes back. A slanted rod still pushes straight up: it meets the face a little to one side and slides across it as it goes, and strokes further to push as far. The button follows the rod in and springs back out with it; the lamp lights at the bottom of the stroke, and the page travels. The kill switch takes two strokes: up under the cover's lip (the cover folds up with the rod, then springs open past its detent), then under the toggle's ball (it flips up, the red lamp lights). A note says the crash screen comes next, and 3 s later (`--kill-wait`) the cover drops and knocks the toggle back off. The keyboard, and still mode (reduced motion or Save-Data), do the same at once without the arm. Hovering a switch sends the claw under it to wait.

**The rod's plan** (rig.ts `rodPlan`, asked with `RodAsk`: the switch's underside, how far up, the boxes, the most slant, the face's half-width). For each angle off vertical (0 first, then up to 60 deg either way; buttons up to 26 deg, as a button pushed hard from the side would jam) and each rod length (0.12u to 3.6u, in 0.12u steps, then back over the last step in 0.04u ones), the rod's way to the switch must miss every other box; the stage (the spot itself when the arm's reach map has it, else the nearest place on the map, within 1.6u) must exist; the aimed posture must exist, keep clear of the bench, the wall, the base and the switches; and every step of the turn from the map's posture at the stage to the aimed one must keep clear too. The plan with the shortest rod wins, a slant counting 1.5u per radian against it and the turn 0.35u per radian of all the joints together. The posture is worked out directly: for each lean of the base, the elbow that puts the wrist in place (it bends one way only), the wrist turned to aim, within the joints' ranges; the cheapest (nearest the map's posture at the stage) that passes the checks. Plans are cached per switch and size and worked out while the page is idle after the arm is ready (1 to 11 ms each), so a hover or a click never waits.

Tried and dropped: turning only the wrist from the arm's natural posture to aim the rod (on desktop the claw hangs pointing down near the top, so no switch could be aimed at); the sections centred on desktop (Work sat too close above the shoulder for the wrist to turn the rod upright); the sections from the page's centre line (on 16:9 laptops Contact sat past where the arm reaches upright, about 4.5u to 7.7u from the left edge at every landscape size, so the rod came in at up to 49 deg and the button went only half in); a 2.6u rod at up to 46 deg (the far-right corner was out of reach on 16:9 laptops: 1366x768 needs 3.1u at 60 deg); the strip at full width on ultra-wide screens (Kill out of reach at 2560); waiting for a posture blend to settle before the rod goes out (up to 1.1 s lost; the aimed posture overrides the blend).

**Checked** (first build). Check, build and contrast pass (the console's pairs are replaced by the kill lamp lit against unlit, 3.79:1, and a section lamp lit against unlit, 10.48:1). No header parts overlap at 1920, 1280, 1024 (both ways up), 768, 390 or 360. In real time at 12 sizes (2560, 1920, 1536, 1440, 1366, 1280x720, 1024, 768, 430, 414, 390, 360), with mouse clicks on desktop and taps on phones: every section is pressed by the arm, its button goes all the way in with the rod and springs back out with it, the lamp lights, and the page travels and arrives, 1.4 to 2.0 s after the click on desktop and tablet and 2.3 to 2.7 s on phones (the glide up from park is most of it); no other button moves. The kill switch opens and fires in 2.0 to 3.5 s and resets. The keyboard travels at once (0.46 s) and fires the kill switch at once (0.31 s). From the bar the page goes back to the arm, the arm presses, then it travels (2.7 s to Contact at 1440). No console errors. The home page is pixel-identical to the live build at 1440 and 390, and the arm's glitch diagnostics match it exactly.

### Debug pass (2026-12-17)

Owner: "The system is still buggy, but this was the exact concept I was going for. optimize, debug, and push before starting the crash screen". Found by filming real clicks at the owner's preview size (962x770), then sweeping 37 sizes for a plan for every switch and mapping, size by size, where along the strip the arm can push:

- **Presses that never came, between tablet and desktop width** (about 900 to 1023 wide, the owner's preview among them). The sections were centred there, too close above the arm's shoulder: About had no plan (the page travelled 3 s later without a press), and on Contact the arm got a plan but stalled against its elbow stop and never pushed. Fixed by the arm-unit placement on every landscape screen from 48rem (above).
- **The arm passing through the strip.** Following the pointer up into the header, the arm swung its elbow through the switches. Now no part of the arm (nor the card) goes above the underside of the hanging hardware: the arm's guards, its solver and its reach map take that line (`data-arm-hang`, measured from the switches) as the top of the page.
- **The pointer's cross over the labels.** Drawn wherever the pointer was, even up among the switches; not drawn above that line now.
- **Short wide screens: Kill out of reach.** At the far right of a 1440x760 or 1536x730 window (a laptop with the browser's bars) Kill sat 10.6u to 12.3u from the arm, past where it reaches (about 10u, at 60 deg). It fell back to flipping itself. The strip now ends where the arm reaches.
- **Presses limited to where the arm's natural posture fits.** Every press used to need its aimed spot on the reach map, which only holds the natural, claw-down posture, so near the switches (where that posture would hit them) there was no plan even when the aimed posture fitted. Now the claw glides to the nearest place on the map and turns joint by joint into the aimed posture from there; the turn is checked step by step, and timed, not blended by distance, so the arm no longer fights between the two postures. On a phone the arm now pushes from 1.7u out (was 2.3u), so the phone row leans a little right to keep Work there.
- **A shove on load.** At desktop sizes the parked arm's elbow sat up to 30px above the switches' underside, so on the first frame the arm's guard shoved it down (19u/s, a visible jump) and it glided back. The park pose now comes from the page: under hanging hardware, the nearest pose with the upper arm lowered and the elbow bent to match, the claw still hanging straight down; on the home page it is the sketch's pose, as before.
- **Back from a press.** The arm used to jump back to its natural posture at the servos' full speed; the difference now goes into the easing, so it eases back.
- **The plan's cost.** Up to 74 ms each (a long task); now 1 to 11 ms: postures sorted by cost and checked cheapest first, the bench and top checked before the guards, and rod lengths tried coarse to fine.

Tried and dropped: the ceiling only from the first switch's left edge on, so the parked elbow could stay up (the arm then rose into the header beside RON, up to 53px, and met a seam at that edge: 35u/s jumps); a wider slant for buttons near the shoulder (no plan up to 43 deg; the reach map was the limit, not the slant); a longer rod for the far right on short wide screens (it would need 6u or more and still could not rise enough at 60 deg).

**Checked** (this pass). Check, build and contrast pass. Plans for every switch at 37 sizes, 320 to 3440 wide. In real time at 18 sizes (1920x1080, 1536x730, 1440x760, 1366x650, 1280x600, 1024x768, 962x770, 900x700, 800x600, 1024x1366, 820x1180, 768x1024, 844x390, 430x740, 390x844, 375x667, 360x740, 320x568), a click or a tap on each section: pressed by the arm every time (54 of 54), the button all the way in and back out, and the page travels 1.6 to 2.6 s after the click (was up to 3.3 s) and arrives. Kill at 11 sizes: the cover opens at 1.6 to 2.5 s, the toggle is on at 2.4 to 3.5 s, and it resets. The keyboard travels at once and fires Kill at once; from the bar the page goes back to the arm, the arm presses, then it travels (3.2 s to Contact at 1440x900). Under stress at 962x770, 1440x760, 1920x1080 and 390x844 (the pointer swept along the header, each switch hovered, quick clicks, a double click, a scroll and a resize mid-press, a section clicked during Kill): the arm never in the header nor through a switch (1px at most, was up to 71px), the rod never out without a press, no other button moves, no errors; the only jumps are the arm rescaling when the window is resized mid-press, and the next press after that still comes (1.8 to 2.6 s). The arm loads parked and still at every desktop size. The home page is pixel-identical to the live build at 1440 and 390, and its arm's glitch diagnostics match exactly. Its arm script is 4.1 kB bigger gzipped (21.6 kB, was 17.5): the rod's code, which the strip needs once it moves to the home page.

**Decided.** Kill stays where the arm reaches (owner: "Keep it in reach"): on short wide screens it sits where the reach ends, not in the far corner.

**Open, for the owner.** The marks for each place. Then the crash screen, the game and the repair.

## Crash screen (2026-12-17)

Owner: "push, then start the crash screen". The brief (2026-12-17): the kill switch "displays a custom blue screen of death that turns into a very short space game where once finished it will look like the blue screen of death is fixing itself through terminal-style programming then it goes back to the logo animation then website"; the ship after the white ship's silhouette, the game like the green 8-bit one. Decided before: the crash screen blue, the game and the repair in the page's greys; one wave of about 30 to 45 s, and clearing it or taking 3 hits both start the repair; Esc or Skip leaves; original sprites only; the crash screen the site's own, not a copy of Windows'.

Stills first, as for the nav strip, one design, drawn by the real code (design/shots/crash, gitignored; ?crash=crash, game or repair on /drafts/nav/).

**The story.** The kill switch crashes the site; on the way down, bugs got loose in the memory; you clear them with the ship; the site repairs itself and restarts. So the game's enemies are software bugs, not aliens, and the repair's log reports what you fixed.

**The crash** (src/components/drafts/Crash.astro). Over the whole page, a blue of its own (`--crash-blue`, #1633b1; the page's near-white on it at 8.1:1, `--crash-soft` for the labels at 6.0:1), the second colour the site ever shows, and only here. The page's own grid and type: the RON wordmark and "System halt" at the top; "The site crashed." in Archivo at `--crash-head`; a short paragraph; the dump's percentage counting up. At the foot, where a crash screen puts its code, the bug that did it in dots in a square frame, beside the stop code (KILL_SWITCH_ENGAGED), what failed and how many bugs are loose, in Fragment Mono. No sad face, no QR code.

**The game** (src/scripts/drafts/crash). A dot-matrix display in the page's greys fills the screen, after the green reference's signature: every dot drawn, square, with a gap, the unlit ones faint (`--dot-off`), lit in three levels (`--dot-dim`, `--dot-mid`, `--dot-on`); about 170 dots across the shorter side (`--dot-across`, 4 to 9 px a dot). As on the reference the play is a tall column down the middle: a speech bubble at the top says how many bugs are loose; the formation (six to a row, beetles behind, mites in front, legs stepping in two frames); the ship at the foot; four-pointed stars that twinkle; chevron shots; the bugs spit zigzags; a bug goes off in puffs and sparks. On a wide screen the readouts sit either side, low (SHIELD with three hearts, FIXED with the count), as the reference's do; narrower, along the foot. The ship is the white ship from above: a long dagger of a hull with a slot of a cockpit, and a round engine pod either side at the back, each a ring lit round a dark core, a flame flickering under it. All of it, sprites and the 5 by 7 type, drawn dot by dot for this site (bitmaps.ts). The page's controls stay page controls: Skip with its Esc key at the top right, the hint at the foot ("← → or A D to move · Space to fire"; on touch, "Drag to move · the ship fires on its own").

**The repair.** The blue screen comes back at 100%, and a terminal writes over it from the top: each line it prints brings the page's dark down with it, its edge a hairline in the text colour just under the newest line, so the writing visibly wipes the crash away (`--crash-term`, 13 to 22 px). The log: reading the dump, bugs fixed (24 of 24, or how many, with the rest quarantined), patching the arm, its rod and the strip, resetting the kill switch, clearing the screen, redrawing the ink, reloading the type, rebuilding the page, restarting.

**Built (2026-12-18, owner: "continue", after the stills).** The kill switch flips, the lamp holds lit for a moment (`--crash-hold`), and the page cuts to blue: a crash is a cut, not a fade. The dump counts to 100% in uneven jumps (`--crash-dump`). Then the dot screen runs down over the blue behind a hairline (`--crash-drop`), the culprit still in its frame below the line; the frame shows on the dot screen where it was, and the bugs break out of it one behind the other (`--crash-enter`, `--crash-stagger`), along the foot, up the far side and over the top to their places, a line of them, as the green reference's waves come in. The readouts light once they are in place. One wave: the formation sways across the column, faster as it thins, and steps down fifteen times, each step an even share of what is left, so whatever is left of it lands on the ship at `--crash-wave` (45 s) whatever you do. The front bugs spit, less than half the time from over the ship. Two shots up at most. A spit on the ship takes a heart and it blinks while its shield recovers; the third takes the ship. Cleared, shield down, or landed, the bubble says so (ALL CLEAR, SHIELD DOWN, BUGS LANDED) and holds (`--crash-verdict`). Then the cut back to blue and the repair: the command types (`--crash-key`), each log line prints its label and dots, then its result (`--crash-line`), the dark and its hairline coming down under the newest line; when fewer than all were fixed, a line quarantines the rest. At "restarting" the head runs to the foot (`--crash-run`) and the screen is the page's dark, which is where the logo intro starts: it plays over it, and the page is back at its top with the kill switch safe and focus on it. The whole run is about 10 s around the wave.

Controls: arrow keys or A and D move, Space fires (held, it keeps firing); a drag steers on any pointer, a mouse firing while held, a touch turning the ship's own fire on (a coarse pointer starts with it on). Skip or Esc at any beat goes straight to the restart. While the crash is up the rest of the page is inert and does not scroll; focus is on Skip, then on the game's screen (so Space fires rather than skips; Tab still reaches Skip), then on Skip again for the repair. A polite status line, for screen readers, says the bug count, the verdict, the repair and the restart; the typing itself is hidden from them. In still mode (reduced motion, Save-Data) the crash screen shows at 100% and says Restart, and nothing moves.

The game's code (scripts/drafts/crash: the rules in game.ts, the frame in scene.ts, the dot screen in dots.ts, the sequence in index.ts) loads when the arm sets off for the kill switch, so it is in by the time the switch flips; should it fail to load, the cover drops back as before. The dot screen paints only the dots that changed since the last frame, the unlit grid once per size. ?rec, as for the arm, puts the wave on `window.__crash` for the tests.

**Checked (built).** Played through headless with real timing at 1440 by 900, 962 by 770 and 390 by 844, by keyboard, mouse click (the arm pressing), tap (the arm pressing) and touch drag (by CDP touch events): all three endings (a bot aiming under the nearest bug clears it in about 13 s of wave; standing still lands it; sweeping blind loses the shield in about 13 s), Esc mid-game, still mode's Restart. After each: the page at its top, nothing inert, scrolling back, the switch safe, focus on it, the intro playing over the repair's dark. 60 fps at 1440 by 900 at 2x (median frame 16.7 ms, p95 17.0; the paint about 0.1 ms; before painting only changes, 30 fps). Check, build and contrast pass; the home page is pixel-identical to the live build. The draft page's own script is 7.3 kB gzipped (was 10.3 kB); the crash code, 7.8 kB, loads on demand.

**Open, for the owner.** How it feels to play: the wave's pace, the spits, the length.

## Kill switch, asking (2026-12-18)

Owner's brief: "give the kill switch a two step verification, the robot opens the cover, then when I press the cover it closes. Press the button, it asks the user ... same with how windows does their \"allow blah blah blah to make changes to your device?\", the message pops up in front of the user and the surroundings dim. Basically improve the kill switch design tenfold", and Kill a push button like Work, About and Contact. Their answers: the arm does every press, on the visitor's click; the button is the sections' own ribbed push button under a cover, but "don't make the cover look weird when opening, opening in the z direction is a bit weird and doesn't give depth"; the cover swings aside on a pin; the prompt takes Windows' shape with a blue band; its words are Windows' line.

**The hardware** (src/scripts/drafts/ink-svg.ts `killSwitch`, `GUARD`). The sections' push button, and in front of it a guard plate shaped like a keyhole's cover: a small round about a pin just under the rule, over the button's middle, and a disc over the button's underside, joined by the two rounds' tangents. It hangs shut by its own weight. The disc carries a striped warning disc; the pin a ring and a dot. Its thickness is the same outline again, a little down and to the right and hatched, so as it turns its edge shows and it reads as a plate in front of the button, not a drawing on it. It turns in the page's own plane (no fold toward the viewer, as the owner asked), to the left, about 57 deg, where a detent in the pin holds it; its shape keeps it under the rule all the way there and a little past. Open, the button shows whole, as the sections' do.

**The steps.** Each click is an order; the arm's rod does every push.
1. Kill, shut: the rod comes up under the disc, right of its middle, and pushes. The plate turns away from it, the rod following, until it passes its detent (0.2 rad); then it flies aside (`--kill-flick`, on the strong ease-out), rides a little past where the detent holds it and settles back (`--dur-snap`). The red lamp lights: armed. Kill's label now reads "Kill switch, armed: press it".
2. Kill, armed: the rod presses the button, which follows it in and springs back out, as the sections' do; just after the bottom of the stroke the page asks (below).
3. The open plate (its own target, over it, "Close the kill switch's cover"): the rod comes up under the disc and knocks it off its detent; the plate rides down on the rod as the rod goes back, then swings by its weight past hanging straight, about 4 deg, and back (`--kill-swing`, a damped swing). The lamp goes out as it passes its detent. A click on Kill while it is still swinging waits for it to hang still, then opens it again.

The keyboard (Enter or Space on Kill, then on Kill again; Tab reaches the cover's target) and still mode (reduced motion, Save-Data) take the same steps at once, without the arm.

**The prompt** (src/components/drafts/KillAsk.astro). Windows' "allow this app to make changes" prompt, rebuilt in the site's own type: the page and the arm dim behind it (`--ask-dim`), and a moment later (`--ask-wait`) the prompt comes up in front, rising a little and growing from 0.97 (`--dur-base`, `--ease-out`). A band in the crash screen's blue (`--crash-blue`) with the tag "Kill switch" and the question, "Do you want to allow kill_switch to make changes to this site?"; below it, on the raised grey, the switch's own drawing as the app's icon (the plate swung open), "kill_switch" in mono and "Publisher: RON", a "Show details" line ("The site crashes, you clear the bugs, it repairs itself."), and Yes and No side by side. No has the focus, as in Windows. It is a native modal dialog, so the page behind is out of reach and Tab stays in it. Yes: the prompt goes, the lamp glows (`--crash-hold`), and the page cuts to the crash screen. No, or Esc: the prompt goes and the switch is still armed, the cover open; shutting it is the visitor's own step. A click on the dimmed page does nothing, as in Windows. At most `--ask-w` wide; the question one step smaller on phones. Its colours are pairs the contrast check already holds (the band's as the crash screen's, the body's as the panels').

**Kill's push, at the strip's far end.** The sections' buttons take the rod at up to 0.45 rad off upright (a button pushed hard from the side would jam). Kill sits where the arm's reach ends (owner: "Keep it in reach"), where it cannot come straight up: measured, 0.45 rad is enough up to 1024 wide, but 1440x900 needs 0.55, 1280x800 0.65, 1920x1080 0.75 and 1600x900 0.8. Its button, guided in its barrel, takes up to 0.85 rad (`KILL_CONE`), so the strip's layout stays as the owner confirmed it. On the widest screens the rod comes in long and slanted, as the old toggle's did.

Tried and dropped: the hinged cover that folded up toward the viewer (owner: no depth, looks wrong); a shield-shaped plate, flared under a round top with a striped field on its lower half, and a catch block under the rule to hold it open (shut, the plate read as a bucket hanging from the rule; the catch read as a stray glyph); waiting for the swing to settle before taking a new click on Kill (a quick click after the lamp went out was lost).

**Checked.** Check, build and contrast pass. Plans for all three of Kill's pushes (open, press, knock shut), shut and open, at 390x844, 962x770, 1280x800, 1440x900, 1600x900, 1920x1080 and 2560x1440. In real time, with mouse clicks at 1440x900, 1920x1080 and 962x770 and taps at 390x844: open, press, the prompt, No, the cover shut, Kill clicked again 60 ms after the lamp went out (it waits, then opens), press, Yes, the crash; the arm made all five pushes itself every time, none fell back. The swing measured from the open 1 rad down to -0.07 rad and back, still in about 0.9 s. By keyboard at 1440: open, ask (focus on No), No and Esc both leave it armed with focus on Kill, Tab to the cover, shut; Yes, the crash, Esc in the game, and the site back at its top with the switch shut and safe, focus on Kill and the intro playing; then it opens again. Still mode at 962: each step at once. No console errors. The home page is pixel-identical to the live site at 1440 and 390. The draft page's script is 8.7 kB gzipped (was 7.3 kB); the crash code is unchanged.

**Open, for the owner.** How the plate and the prompt feel, and whether the long slanted push on the widest screens is acceptable or Kill should move in a little there.

## Optimizing the new additions (2026-12-18)

Owner: "push to github, then start optimizing the new additions" (there was nothing to push: main already held the kill switch). The new additions are the nav strip, the kill switch and its prompt, and the crash screen, all on /drafts/nav/. Measured first on the built page at 1440x900 and on a 390x844 phone with its CPU slowed four times, with CPU profiles of every step from a click on Kill to the crash. The strip's and the crash's own code turned out small. While the arm opens, presses and shuts Kill, most of each frame is the arm redrawing its ink. The rest was two page reads that forced a layout every frame, and two first showings laid out from nothing.

**Changed.** Nothing looks or moves differently.
- The ink (src/scripts/arm/ink.ts). The pen's noise only hashes whole numbers, and along a stroke the same few again and again, so it now keeps the last 1,024 hashes, which saves a sine each time. Each stroke's outline is built in place in buffers kept between strokes, with no arrays per stroke and no reversed copies. On a scripted path of moving frames the arm's work per frame falls from 2.30 to 1.39 ms at 1440 (the draft), from 1.38 to 0.97 ms at 390, and from 2.14 to 1.38 ms on the home page. 96 frames of the arm (home and draft, 1440 and 390: aiming, a card click, About, Kill) match the old build pixel for pixel.
- Two layout reads per frame. While the rod pushes a part, its tip came back to the page every frame after the strip's own animations had written: a button springing out, the plate swinging. The arm read the hero's box (src/scripts/arm/index.ts) and the strip read the switch's box (src/scripts/drafts/nav-strip.ts) at that moment, and each read laid the page out again. Both boxes are now kept between frames. A scroll, a resize, a font arriving, the hero changing size, or the arm setting its unit clears them. The arm's readout writes its text after those reads, not before.
- The prompt and the crash, laid out ahead. Each is laid out once, unseen, while the page is idle (data-warm for two frames, KillAsk.astro and Crash.astro): the prompt once Kill is armed, the crash while the prompt asks. The prompt's first opening on the slowed phone falls from 370 to 530 ms to 170 to 210 ms. The crash's longest frame falls from 170 to 520 ms to 120 to 220 ms.

**Measured, old build against new.**
- *Desktop, 1440.* Script time while the arm works falls by 20 to 30%. Opening Kill: from 1,370 to 1,410 ms to 1,045 to 1,100 ms. Pressing it and the prompt: from 1,235 to 1,262 ms to 889 to 1,001 ms. Shutting the cover: from 1,275 to 1,521 ms to 934 to 1,007 ms. The frame rate stays at 60 fps throughout.
- *Slowed phone.* The arm opens Kill at about 30 fps where it ran at 15 to 20 (median frame 33 ms, from 50 to 66). It shows 76 to 90 frames in the same 3.5 s, from 55 to 64. Shutting the cover: 84 to 92 frames, from 67 to 69.

**Left as is.**
- The rest of each frame is the arm itself, the same code as the home page: the canvas filling its strokes, the card's physics, the hoses and the arm steering clear of the strip. Cutting more would change how it moves, or rewrite parts tuned in earlier passes. The slowed phone still runs it at about 30 fps.
- The prompt's remaining 170 ms on the slowed phone is the browser locking the rest of the page behind a modal. Every modal costs that.
- The strip plans each press at load, one task per press in idle time, 50 to 120 ms each on the slowed phone. They never hold up a frame the arm is drawing.

**Checked.** Check, build and contrast pass (11 of 11). By real clicks, the arm makes all five pushes, the prompt asks, No, the cover shuts, Yes crashes, at 1440, 1920, 962 and 390. The keyboard path, the crash and back, still mode and the prompt's own keys work as before. A resize in the middle of a press leaves the next click working as before at three sizes, with no errors. The home page matches the live site pixel for pixel at 1440 and 390.

## Nav strip on the home page (2026-12-18)

Owner: "The draft looks good, push it to the main page". The home page now has what /drafts/nav/ showed, without the switchboard.

**What moved.**
- The hero's header is the nav strip: RON on the left, the sections with their push buttons hanging under the rule, and Kill behind its guard plate at the right. The arm presses every switch, as on the draft.
- The bar that follows the page is the strip again, without the hardware (components/StripBar.astro). Its switches send the page back up to the arm first.
- Kill asks first (KillAsk.astro) and crashes the site (Crash.astro). When the site comes back, the home page's own logo intro plays again: Intro.astro now replays on an 'intro-replay' event, which the strip sends when it restarts the site. Still mode has no intro, as before.
- The marks are the switchboard's defaults, as the draft showed them: the RON wordmark in the header, the name in type in the hero, the TA mark alone in the footer (the name kept for screen readers), the TA mark in the intro and the tab.
- The share image (public/og.jpg) is made again from the new hero, with the strip in its header.

**Where the code lives now.** The parts are no longer drafts: components/Strip.astro, StripBar.astro, KillAsk.astro and Crash.astro; src/scripts/strip (the strip and Kill, and the ink drawings in ink-svg.ts) and src/scripts/crash. /drafts/nav/ stays as the switchboard, built from the same parts. Its own marks code and its own intro are in src/scripts/drafts/marks.ts, so the marks for each place can still be tried there.

**Left as is.** The 404 page and the specimen keep the old bar (Nav.astro). The strip needs the arm, and only the home page has it.

**Checked.**
- Check, build and contrast pass. The audit finds no problems: axe at 1440 and 390 on the home page, the specimen and the 404, and the keyboard pass. Kill is in the tab order, between Contact and the arm.
- The speed budgets are all met. The home page's JS grows from 22.9 to 28.4 KB gzipped (the budget is 170). On cold loads of the slowed phone, a tap on the arm answers in 176 to 328 ms against 160 to 384 ms for the live build, and the name paints in 1.8 to 2.0 s against 1.4 to 2.1 s. Both builds were measured in the same runs. The machine was busy, and the live build missed the 200 ms tap budget there too.
- Real clicks with no ?rec, at 1440, 1024 and 390 (touch), all with no errors:
  - the arm presses Work;
  - Kill from the bar takes the page back up and has the guard swung aside;
  - the arm presses Kill and the prompt asks; No, then the cover shuts;
  - Kill again and Yes: the site crashes, and Skip brings it back at its top, with the intro playing and focus on Kill.
- Still mode at 1440 and 390 goes through the same steps at once, with no arm and no intro.
- The home page matches the draft pixel for pixel at 1440, 1024 and 390, apart from two live status dots caught at different moments.
- The draft page still sets the marks from its address, its switchboard still changes them, and its own intro still plays, also after the crash.

## The strip's bar on every page (2026-12-18)

Owner, asked whether the 404 page and the specimen should get a header in the strip's look, without the hanging buttons: "Yes, add it". The old bar (Nav.astro) is gone; every page now has the strip.

**The bar away from the arm** (StripBar.astro and Strip.astro with `away`).
- The same RON wordmark, lamps over the section names, the hairline and Kill with its round lamp, there from the start.
- On a phone it steps out of the way while you scroll down and comes back on any scroll up, as the old bar did.
- Its links go to the home page's sections. RON goes to the home page.
- There is no arm to reach up to the switches, so the sections sit a little right of the middle at every width, as they do on a phone. On the home page, from desktop width, they sit where the arm pushes up under them best.
- Kill takes you to the arm. It links to the home page with ?kill. There the intro plays, and once it is over and the arm is ready, the arm swings the guard aside, as a click on Kill there would have it. The address drops ?kill. In still mode the guard opens at once. Kill always goes through the arm, as the home page's bar already sends the page back up to it first.

**A jump fixed on the home page.** On a slow load the strip painted before the arm's script had set the arm's unit. Its sections then jumped about 300 px to the right and its hanging buttons grew when the arm arrived (a layout shift of 0.018 on desktop, under the 0.1 budget but plain to see). Hero.astro now sets the unit before first paint, from the hero's own size, with the arm's numbers (src/scripts/arm/unit.ts, shared with rig.ts). The sections paint in place from the first frame. Once loaded, the home page is pixel-identical to the live build at 1440 and 390.

**Checked.**
- Check, build and contrast pass. The audit finds no problems on the home page, the specimen and the 404 at 1440 and 390, with the keyboard pass.
- The speed budgets are all met, with layout shift 0 on phone and desktop. The JS is 28.6 KB.
- On the 404 and the specimen at 1440, 1024 and 390: the bar is in place with no sideways overflow. The keyboard goes from the skip link to RON, the sections and Kill, each with its ring. On a phone the bar hides on a scroll down and comes back on a scroll up.
- From the specimen, by real clicks at 1440 and 390 (touch), with no errors:
  - About lands on its section of the home page;
  - Kill lands on the home page, the intro plays and the arm pushes the guard aside, about 5 s after the click.
- The home page's tests pass as before at 1440, 1024 and 390 and in still mode: all six pushes, the prompt, the crash and the restart. It still matches the draft.

## Crash cuts (2026-12-19)

Owner's notes: "the blue screen feels too short, add a few more seconds before dumping, then make 3 drafts for a better transition animation (not the animated logo refresh). the slide animation feels too static and basic and it doesn't seem to fit the vibe." Answers:
- Hold at 0% first.
- Both slides: the blue screen to the game, and the end of the repair to the logo intro.
- All four directions: CRT power cycle, the screen turns to dots, bugs eat through, signal tear. So there are four drafts, not three.
- 2 to 3 s each.

**The hold (home page and drafts).** The blue screen now holds still at 0% for 2.5 s (`--crash-read`) so its words can be read. Then the dump counts as before. Nothing else in the home page's crash changes: it keeps the slide until the owner picks a cut.

**The drafts** (/drafts/crash/). This is the home page with a "Crash cuts" panel.
- Pick A to D, or the slide for comparison. "Play into the game" or "Play the end" plays just that part. Kill plays the whole crash with the picked cut. The address keeps the pick (?cut=crt, matrix, bugs, tear or slide).
- Each cut runs 2.4 s into the game (`--crash-cut`) and 2.2 s at the end (`--crash-cut-out`). The end leaves the page's dark, where the logo intro starts.

The four cuts:
- **A, CRT power cycle.**
  - Into: the blue screen flares, collapses to a bright line, then the line to a dot. The dot's afterglow drops fast, then dies slowly on the dark. Then a speck of light, a line, and the dot screen opens out of it, bright at first and dim for a moment as it warms.
  - End: the repair's screen switches off the same way.
  - Only transforms and opacity move. The light is a pane of the text colour over the screen: a brightness filter built a layer mid-cut and dropped frames.
- **B, the screen turns to dots.**
  - Into: the blue screen drops its resolution in steps until each block is one cell of the game's own dot grid. A refresh bar runs down it, and behind the bar the words are dots on the dark. Then a wave of light spreads from the bug's frame across the whole grid, the words going out behind it. What is left is the game's first frame, dot for dot.
  - End: the same, with the wave starting from the cursor. Then a last bar switches the grid off.
- **C, bugs eat through.**
  - Into: the bugs pour out of the culprit's frame in a curve, biting the blue screen as they go. The holes spread until the sheet is gone, while the game's own entry plays underneath.
  - End: the bugs run a lap round the screen (along the foot, up, along the top, back down) and eat the repair away.
- **D, signal tear.**
  - Into: the frozen screen loses its signal, a field at a time (`--crash-field`, 15 a second). Bands slip sideways, rows stall and repeat, the picture rolls, hairlines flash, worse and worse. Then it drops out band by band from the foot up, each band sagging a row and then falling under its own weight.
  - Rows move in steps of the dot grid, so the tear lines up with the dots.

**How.**
- The crash's two cuts can now be swapped (src/scripts/crash/cut.ts). The sequence calls the cut's `into` and `out`, and a `ready` hook while the screen before holds still.
- The blue screen and its parts sit in a tube (`.tube`) over the page's dark. A canvas (`.fx`) over them holds the cuts that paint.
- B, C and D paint a picture of the crash screen, drawn into a canvas from the page itself: each character where the page set it, in its own font, and the drawings from their own shapes. The picture is taken while the screen holds still, because it costs about 40 ms and would otherwise hitch the first frame.
- Each frame paints only what changed.
- The game shares its dot grid's layout (`grid()` in dots.ts), so B and D land on its dots.

**Checked.**
- Check, build, contrast, audit and perf pass. JS is 28.6 KB, layout shift 0, and the home page's budgets are as before.
- Filmed at 1440 by 900 and 390 by 844, with no errors.
  - After each cut the game has focus and nothing is left over: no styles, lights or layers.
  - After each end the crash is hidden, nothing is inert, and the page is at its top.
- Frame rate in a windowed browser at 1440: all four run at about 60 fps. A single 33 to 50 ms frame shows now and then, about as often as with the slide on this machine.
- The real Kill flow (the arm, the prompt, Yes) was run with each cut at 1440, and with C and the slide at 390.
  - The count starts at about 2.6 s, then the cut, the game, Skip, and the restart with the intro.
  - Still mode shows 100% at once with Restart, and nothing moves.

**Open, for the owner.** Pick one cut, or keep the slide. The pick then replaces the slide on the home page and the others go. Answered below, in "Crash cuts picked".

## Crash cuts picked (2026-12-19)

Owner's notes: "Bugs eat through for playing into the game, then CRT power cycle for playing out. Then try to smoothen the transition from CRT power cycle to the logo animation because It feels inconsistent, or maybe just because there's a visible scroll wheel. If ever can we find a way to delete that scroll wheel."

**The pick, on the home page.**
- Into the game: C, the bugs eat through (2.4 s, `--crash-cut`).
- Out of the repair: A, the CRT power cycle, now 1.5 s (`--crash-cut-out`).
- The slide and its wipe are gone, with `--crash-drop` and `--crash-run`. The two cuts live in src/scripts/crash/cuts/ (bugs.ts, crt.ts and the shared kit.ts); B and D stay drafts in src/scripts/drafts/cuts/.

**What was wrong with the hand-off.** Filmed in a windowed browser with Windows' classic scrollbars:
- The CRT's dot died about 1.8 s after "Restarting.", then the screen sat plain black for about 0.9 s.
- As the crash screen closed, the page's scrollbar came back on the right. The middle of the screen moved 7.5 px with it, so the logo did not draw where the dot had been.
- Then the pen started, somewhere else.

**The fix: the CRT's dot becomes the pen.**
- Out of the repair, the screen now collapses toward the point where the logo's pen starts, not the middle of the screen. The point is read from the mark's drawing, so it holds at every size.
- The out lights are grey, not blue, since they come off the dark repair.
- The dot's afterglow drops fast, then dims slowly, and it never goes out: the screen is never plain black.
- As the site restarts, the crash screen hands the dot to the logo intro (a `Hand`, through the strip's `intro-replay` event). The intro takes it on the same frame, in the same place and just as bright. It lights up as the pen sets off, rides the tip of the mark's first line round its loop, and goes out as the loop closes.
- The tip is found from the stroke's dash as it draws. The mark's stroke does not scale, so its dash runs in screen pixels; the dot follows the ink exactly at 100% and 125% screen scaling.
- Skip, Esc or a click during the intro drops the dot, and the intro runs as before. The first load's intro is unchanged.

**No scrollbar.** The page no longer shows a scrollbar anywhere (`scrollbar-width: none` and its WebKit twin on the root). It still scrolls by wheel, touch, keys and the strip's links. Nothing on the page jumps sideways any more when the crash or the intro opens and closes.

**The drafts page** (/drafts/crash/) now opens on "Site: C in, A out", and still has A to D on their own.

**Checked.**
- `tsc`, check, build, contrast, audit and perf all pass. JS is 29.2 KB. The phone's largest paint swings 1.5 to 2.5 s from run to run on this machine, within budget.
- The whole crash from Kill on the home page, untouched until the formation lands, at 1440 and 390:
  - the intro takes the dot, and there is no scrollbar at any point;
  - afterwards the crash is hidden, no lights or layers are left, Kill is safe, nothing is inert, and the page is at its top;
  - no errors.
- Skip and Esc during the cut out, Skip during the dot, and a click while the dot rides the pen all leave nothing behind.
- The Kill flow with every draft, and still mode, pass as before.
- Filmed at 1440 and 390: "Restarting." to the switched-off dot to the pen with no gap and no jump.

## Tear into the bugs (2026-12-19)

Owner's notes: "what if we do a signal tear animation but instead of the blue screen dropping it would then transition to the bugs eating through. Also can we draft two more different bugs eating through animations that are improved tenfold? The current one is nice but it feels off. Also after the game, I want a transition from the bug game back to blue screen since the immediate cut feels too sudden and not smooth, it will basically transition to the blue screen and reach 100%. The first blue screen won't reach 100% since the bugs tore through."

Answers: the count stops "about halfway"; what is off with C is "random speckle" (the blue breaks into noise everywhere, not where the bugs eat) and "bugs read as one trail" (one dense snake, not single bugs); all four new directions; the way back is "the way in, reversed".

**The crash now, on the home page.**
- The blue screen holds at 0% while it is read (2.5 s), then the dump counts and hangs at a random 44 to 58% ("The dump stopped.", 0.6 s, `--crash-stall`).
- The signal tears, worse and worse, and freezes torn (1.1 s, `--crash-tear`, a field every `--crash-field`). The game is set up under it.
- The bugs eat through the frozen, torn picture into the game (C for now, 2.4 s).
- After the game, the patch (2.2 s, `--crash-back`): the bugs the player fixed come back (each burst runs backwards into its bug), and with the ones still loose they take a lane each across the top and come down it, laying the torn blue screen back behind them, each lane in its own time, so every strip has its own bug at its foot. Then they run along the foot back into the culprit's frame, one behind the other.
- The torn picture steadies into a clean signal (0.7 s, `--crash-steady`), and the count goes on from where it stopped, on the same curve, to 100%. Then the repair, as before.
- The tear lives in src/scripts/crash/cuts/tear.ts (it was draft D), the patch in cuts/back.ts.

**Four drafts of the bugs** (src/scripts/drafts/cuts/), all on one engine, cuts/chew.ts. In it a cell of the screen goes only where a bug eats it (no speckle anywhere else), every bug is drawn on its own, and what is cut off falls under its own weight.
- E, they chew the words: the bugs fly to the words in reading order and eat them, the headline a letter at a time with a chomp and crumbs, the small type a word at a time, until the words are holes in their own shapes. Then each chews out the blue round its last letter, and the sheet comes apart along its holes and falls.
- F, they multiply: one bug breaks out of the frame and eats; every few beats each shudders and splits, until there are 24. Each eats a hole round itself with a ragged rim, like a bite out of paper, and scraps cut off between the holes fall. Then what is left lets go.
- G, termites in the tear: the bugs crawl in from the edges along the lines the tear broke the screen on, and tunnel along them and from one to the next, a gallery as tall as a bug behind each. The lattice left between the galleries caves in, the foot first.
- H, big bites: the bugs come out one after another, and each takes one big round bite with tooth marks out of the edge of what is left, like a cookie, throwing crumbs that fall; then it flies to its place, so the formation fills as the screen goes.
- Draft B (the screen turns to dots) is deleted: the drafts replace it. D became the site's tear.

**The drafts page** (/drafts/crash/) picks the bugs: C as on the site, or E to H. Kill plays the whole crash with the bugs picked; "Play into the game", "Play the way back" and "Play the end" play each part.

**Made lighter.** A falling piece used to be cut out with a rectangle for every cell, and a cave-in cuts thousands at once (frames of 60 to 200 ms). The cells are now cut a row's run at a time: a cave-in costs one skipped frame at most. Finding the words reads the picture a pixel a word: the frame before E's bugs set off went from 111 ms to under 50.

**Checked.**
- `tsc`, check (0 errors), build, contrast, audit (no problems) and perf (all budgets met, JS 29.2 KB). All files LF.
- Filmed into the game and the way back with each draft, at 1440 and 390: nothing left behind, no errors.
- The whole crash through the real Kill, at 1440 and 390, on the site and on two drafts, the game played for real (won, and lost with every bug loose): the count hangs at 44 to 58%, the tear, the bugs, the game, the patch, the count to 100%, the repair and the intro. Afterwards nothing is left, Kill is safe, nothing is inert, and the page is at its top.
- Skip and Esc in every phase (the stall, the tear, the cut, the game, the verdict, the patch, the steadying, the count, the repair) at 1440 and 390, and Esc in the tear from the real Kill: nothing left behind. A crash started right after a skip mid-tear runs clean to the game.
- Still mode is unchanged: the crash screen at 100% with Restart, nothing moves.

## The whole screen eaten (2026-12-19)

Owner's notes: "try to remake the transitions again but make it affect the entire blue screen instead of consuming only a part then making it do a drop animation"

So in all four drafts the bugs eat every cell of the blue screen themselves, and nothing is left to come apart and fall. C on the site stays as it is until the owner picks; the patch already covers the whole screen.

**How every cell gets eaten** (cuts/chew.ts).
- Before the first frame the screen is cut into 24 parts, one for each bug. Each part goes to the bug that can get to it and clear it in the time it has (the best match of all 24 at once, on travel time plus eating time), so no bug gets a far part with no time to eat it.
- A bug eats its part in a hole round itself, always heading for the nearest whole cell ahead of it, at the speed that finishes the part on time. It goes faster on its way to cells far off, and takes the last 60 cells of its part with a wider bite.
- A bug done early helps: it takes the half nearer it of what is left of the part with most left that it can reach in time. With this the screen is gone at 85 to 90% of the cut. Whatever is still there at 88% (a few cells, if any) goes at once.
- Each bug flies up into its place as soon as it is done, so the formation fills as the screen goes.

**The four drafts, remade.**
- E, they chew the words: the words first, as before, the headline a letter at a time. Then each bug eats its part of the blue from where its words end.
- F, they multiply: one bug, and the whole screen its to eat. At each split, what a bug has left splits with it along its longer side: it keeps the half it is in, and the new bug takes the other. Five splits make 24 (at the last, only the eight with most left split). The hole round each grows as it goes, its rim ragged.
- G, termites in the tear: the galleries along the tear's lines, as before, now done by 36% of the cut. Then what the galleries leave is cut into 24 parts of the same size, wider than tall, and each termite eats its part a row at a time, along the grain.
- H, big bites: every bite is planned before the first. Each is the bite at the edge of what is left that takes most of it; once the big bites would only take slivers, smaller bites take those. About 145 bites, spread over the cut, each to the bug that can be there soonest.

**Measured** (the blue left on screen, frame by frame, filmed at 1440 and 390). The last blue goes 1.7 to 2.2 s into the 2.4 s cut, and the bugs are in formation when the game starts. No frame loses more than 4% of the screen, except in H, where several big bites can land at once (up to 7%). Nothing pops.

**Made lighter.** H's plan keeps the edge of what is left as it goes, instead of looking over the whole screen for every bite: 7 to 12 ms. H no longer reads the picture's pixels (40 ms), since its crumbs are all blue. E still reads them to find its letters: its first frame is 50 to 65 ms.

**Checked.**
- `tsc`, check (0 errors), build, contrast, audit (no problems) and perf (all budgets met). All files LF.
- Filmed into the game and the way back with C and each draft, at 1440 and 390: no errors, nothing left behind.
- Esc at four moments in each draft's way in, at 1440 and 390: the crash screen closes and nothing is left. Skip and Esc in every phase of the site's crash at 1440: clean.

## C, smoother (2026-12-19)

Owner's notes: "Keep C, make their entrance smoother and when playing the way back make it generate a non-glitchy blue-screen instead of the glitchy one"

So C stays the cut into the game (the drafts E to H are not picked), the bugs' way in is made smooth, and the way back lays down a clean blue screen.

**What was rough about C's way in** (filmed frame by frame):
- All 24 bugs flew one long path (out of the frame, along the foot, up the far side, over the top) in a second each. At full speed a bug jumped about 8 dots (60 px at 1440) a frame.
- Every cell a bug bit flashed white for three frames. The bugs are drawn under the blue screen, so the flash lay over each bug's own head: each head read as a noisy white blob.
- The tunnels were dotted (only part of the box round a bug went each frame), and the rest of the blue went on a clock, a fifth of it anywhere, so holes speckled all over the screen.

**C now.**
- Each bug leaves the frame in its own direction, a fan from steep (the formation's left) to flat (its right), and curves up into its place from under it, so none crosses a row already in place. It leaves at its fastest and slows into its place. The way is short, so a bug moves 2 to 3 dots a frame at most (`--crash-enter` 1.3 s, `--crash-stagger` 45 ms; all 24 are in place by the end of the cut).
- Each bug eats a clean tunnel along all of its way, as wide as itself. Only the tunnel's wall, beside and behind the bug, flashes, white for one frame then the blue screen's soft colour; nothing lies on the bug.
- The rest of the blue burns back from the holes, a ragged front that is slow at first (8 cells a second, so the tunnels show) and quicker as the cut goes on (80). No cell goes on its own in the middle of the blue. The culprit's frame opens from its middle.
- Measured, the blue left frame by frame: it goes evenly, no frame losing more than 1.6% of the screen, and it is gone at 70 to 80% of the cut. Then the last bugs settle into the formation. 60 fps at 1440 and 390 (worst frame 18 ms).

**The way back.** The bugs pull down the blue screen as it was before it tore (the clean picture the tear started from), not the torn one, so there is no glitch on the way back and the steadying step is gone. The patched screen holds half a second (`--crash-patched`, was `--crash-steady`), then hands over to the blue screen itself, the same picture (only the culprit's little bug picks up its wiggle again), and the count goes on to 100%.

**Checked.**
- `tsc`, check (0 errors), build, contrast, audit (no problems) and perf (all budgets met, JS 29.2 KB). All files LF.
- Filmed into the game and the way back with C and each draft, at 1440 and 390: no errors, nothing left behind.
- The whole crash through the real Kill, played for real, on the home page at 1440 and 390, on two drafts, and lost with every bug loose: the count hangs, the tear, C, the game, the clean patch, the count to 100%, the repair and the intro. Afterwards nothing is left, Kill is safe, nothing is inert, and the page is at its top.
- Skip and Esc in every phase at 1440 and 390: nothing left behind.

## No Skip button (2026-12-19)

Owner: "also remove the skip/esc button"

The Skip button (top right of the crash screen, with its Esc key) is gone, so nothing sits over the blue screen, the cuts or the game.
- **Esc still leaves**, in every phase, as a quiet way out for the keyboard: it is no longer shown, but the crash screen takes focus when it opens and its description (for screen readers) says Esc restarts the site. In the game the game's canvas has focus, as before. Closing puts focus back on Kill. So the screen is never a trap for the keyboard.
- **Touch has no way out mid-crash now, by design:** the game always ends by itself. Clear the bugs, lose the shield, or, if nobody plays, the formation lands at 45 s (`--crash-wave`); the repair follows each.
- **Still mode has no Restart either, and no return by itself.** First Restart was kept there, since the still screen never ends by itself and a phone would be stuck on it. The owner, told so: "still remove, don't auto-return, I want them to experience the consequence of the kill switch". So in still mode (reduced motion, Save-Data) the crash screen stays at 100% until Esc or a reload; nothing on it can be tapped, and a reload brings the site back (nothing of the crash is kept). The lede's still-mode sentence, "Restart and the site repairs itself.", went with the button: it now stops at the bugs getting loose.
- **The room the button took goes back:** in a column as wide as the screen (phones) the game's bubble started below the button; now it starts where the blue screen's top line does (24 px), and the formation with it. The repair's terminal started below the button too (72 px); now it also starts at 24 px. On wide screens the game is unchanged.

**Checked.** `tsc`, check (0 errors), build, contrast (0 FAIL), audit (no problems) and perf (all budgets met). The real Kill at 1440 and 390: no button on screen, focus on the crash screen then the game, Esc leaves clean with focus on Kill. Esc in all nine phases (the stall, the tear, the cut, the game, the verdict, the patch, the hold, the count, the repair) at both sizes: clean. Still mode at both sizes: no button, focus on the crash screen, still up at 100% after 13 s and taps all over it; Esc, or a reload, brings the site back clean with Kill safe. The whole crash played through the real Kill at 1440 and 390, and on two drafts: clean. C's way in filmed at 390 with the higher formation: no errors.

## Drafts E to H removed (2026-12-20)

Owner: "The drafts from E to H can go."

The four bug drafts (words, multiply, termites, big bites) and their picker are deleted, with the helpers only they used in cuts/chew.ts and the hook the page used to swap cuts. C stays the site's cut. /drafts/crash/ is now the home page with the three buttons that play a part of the crash on its own.

## Blast door stills (2026-12-20)

Owner: "I want to make the 4 buttons, the hero/home button (the current one), and the other three, to have their own section of the website, transitioning to them would be like closing a mechanical blast door then opening to a new section", and later: "we see the hero/home first, and when we click a section it transitions as if its closing a blast door, then it opens again showing the new section". Visitors are anyone, from creatives to recruiters. Each section will get its own robotic or mechanical arm (the owner's plan); Kill stays everywhere.

Stills first, as with the nav strip: three doors on /drafts/door/ (src/scripts/drafts/door.ts), drawn in the arm's own hand with the strip's pen (every line twice, a little off true, hatching on the side away from the light, the page's raised grey for the steel), over the whole screen. When sealed, the section's number and name show on an inked plate.
- **A Jaws:** two leaves from the top and the foot meet on interlocking teeth, between fixed bolted side rails; a band of warning stripes along each set of teeth; ribs across each leaf.
- **B Iris:** eight blades turn in to the middle as a camera's iris shuts; each blade shaded along its edge and riveted; a hub where they meet, the name under it.
- **C Vault:** two leaves slide in from the sides and meet on a stepped seam, warning stripes along it; a locking wheel on the seam turns as they seal, and bolts shoot across.

Stills of each, half shut and sealed, at 1440 and 390, in design/shots/door-stills/. Owner: "can I see mock animations". Play is a mock of the motion: the door shuts over where you are (650 ms, gathering speed), jolts as it seals (140 ms), the page goes to the section behind it (360 ms held), and it opens there (620 ms, fast off the seal). Play all three runs A to Work, B to About, C to Contact. Rough timings, to judge the doors by; the motion is finished after the pick. Each door redraws every frame at 60 fps at 1440 and 390, no errors.

## Blast doors, second pass (2026-12-20)

Owner: "improve their animation and design tenfold, don't make things appear out of nowhere, also make a draft where the signs (contact, etc.) are visible and invisible".

- **Nothing appears.** Each door is built once as rigid parts, drawn where they rest when sealed. The motion only moves them: every part comes in from beyond the screen's edge, or turns on its own pivot, and leaves the same way. The first pass faded the label in and popped the iris hub and the vault's bolts in at the end; all of that is gone.
- **Weight.** Leaves accelerate in (ease-in, heavy), hit, rebound a few px and settle; the whole door shakes on the hit. Opening is staged: the Jaws crack apart and hang before pulling away, the Iris blades twitch first, the Vault's wheel spins back and unthrows its latches before the leaves part. Side rails and tracks slide in first and out last.
- **Drawing.** Light from the top left, as on the arm: each moving part casts a hatched shadow down and right and shows its thickness there. Leaves are braced bays (corner braces, a bolted gusset, shaded inside edges) with bolted beams between them, warning bands at the seam, a bolted sign plate.
  - A Jaws: rails slide in, two braced leaves meet on interlocking teeth.
  - B Iris: nine curved blades, each swinging on its own pin beyond the screen's edge, meet in the middle.
  - C Vault: tracks slide in, two leaves meet on a stepped seam with heavy stiles; a wheel on the right leaf rolls as it travels, then spins a third of a turn and turns two latches from the left leaf across the seam into keepers.
- **Signs on or off.** On: Jaws carries a bolted plate on its top leaf; Iris and Vault have the section painted large across their leaves, so its pieces travel with the parts and come together as the door seals. Off: the same doors with no sign. A picker option and `?sign=1|0`.
- **Cost.** Each moving part is its own `<svg>` layer, moved by CSS transform, so the browser draws it once and then only moves it. Drawn as one SVG repainted every frame, the doors ran at a p95 of 34 to 83 ms with a 750 ms stall; as layers, every door holds a p95 of 17 to 19 ms at 1440 and 390 (headless, software rendering).
- The page: a Time slider scrubs a run; Play runs one door, which shuts, seals, the page goes to the section behind it, and opens there.

## Vault, modern (2026-12-20)

The owner picked C Vault: "improve tenfold, smoothen the design, make it modern". Jaws and Iris are gone from the page and the code (their stills stay in design/shots/door-stills/).

- **Smooth.** Precise geometry in place of the pen's doubled, wobbling line. Soft gradient shadows in place of hatching. The palette is the page's six greys and nothing else; light from the top left, as on the arm.
- **Modern.** Each leaf: a sheen across its face; two recessed panels with chamfered corners, bevelled (shade along the top and left inside edges, a lit edge along the bottom and right), an inner line, the inner corner taken round the lock; a raised stile along the stepped seam with a hazard channel and hex screws; a vent grille, a screwed service plate and arrows showing which way it closes. A header and a sill with a guide groove.
- **The lock.** The ship's wheel became a collar on the right leaf, over the seam: a housing with screws and two marks (open, locked), and a ring with slots and a hub that turns an eighth of a turn from open to locked. As it turns it runs three bolts out from under the housing into keeper slots on the left leaf, round which the left leaf's panels give way to a seat ring.
- **Motion.** The header and sill slide in; the leaves close on the page's own --ease-in-out (a long, cushioned curve, no slam, no shake); the ring turns and the bolts run out; the door settles with one small, slow sway as the leaves meet and again as the bolts land. The page changes behind it once it is locked (1280 ms). Opening runs it backwards; 2560 ms in all. Nothing appears: every part is on the door from the start, the bolts included (under the housing).
- **Sign.** On: the section's number and name painted across both leaves, on layers of their own above the leaves (so the left leaf's shadow does not dim the right half), each moving with its leaf. Off: no sign.
- **Cost.** Seven layers (nine with the sign), each drawn once and then only moved. Shadows are gradients, not blur filters. Every run holds 17 ms frames at 1440 and 390, worst frame 17 ms; the one slower frame measured is the first run in a freshly started browser, whatever the page, not the door.
- The page: Play, Play the tour (Work, About, Contact, Home), Sign on or off, To, and a Time slider that scrubs a run.

## Vault, four looks (2026-12-20)

The owner, on the modern Vault: "I'm not fond of the circle with three claws. Can we just have it as two lines that connect with a slanted line", no sign, and other versions of the door, "a sketch version similar to the robot arm, etc." Asked, they chose a short, steep slant at mid-height, the slant itself as the lock, and four looks; the site's one style is to be picked after seeing them.

- **The door.** Two leaves whose seam is a vertical line at the top and one at the bottom, joined by a short, steep slant at mid-height. No collar, ring, bolts, keeper slots or sign. The slant comes back in the design: each top panel's inner corner is cut parallel to it.
- **The lock is the slant.** The leaves close on --ease-in-out (680 ms) and stop a hair apart (6 to 16 px); then they wedge home along the slant (110 ms, accelerating) and the door settles with one small sway. The page changes behind it once sealed (1150 ms). Opening: they unseat, part, and the header and sill go. 2340 ms in all.
- **One door, four drawings** (same parts, same motion):
  - Sketch: the arm's ink hand. Every line twice, a little off true; hatching inside each recess and down the side away from the light; striped hazard channel; slotted bolts.
  - Modern: the previous pass without the lock. Bevelled chamfered panels, a sheen, gradient shadows, hex screws.
  - Blueprint: hairlines on the ground over a 5:1 grid, dashed insets, centre lines, dimensions (a panel's width and height, the slant's angle and step), a ruler along the header and sill.
  - Dot-matrix: the door as the dot screen, in its pitch and four greys, painted once on canvases; it moves a dot at a time and has no sway.
- **Cost.** Four layers each. 17 ms frames at 1440 and 390 in every look; the one slower frame is the first in a freshly loaded page.
- The page: Look (A to D), Play, Play each look (Sketch to Work, Modern to About, Blueprint to Contact, Dot-matrix to Home), To, Time. ?look= picks one.
- **Picked: Sketch** (2026-12-20). The owner chose it for the door, and with it the site's one style: the arm's ink hand. Modern, Blueprint and Dot-matrix left the code; their stills are in design/shots/door-looks/.

## Sections behind the door (2026-12-20)

Owner: "push to main, then start the sections". A draft on /drafts/sections/; the live home page is unchanged until the owner approves it.

- **Four views, one at a time.** Home is the hero and the arm. Work, About and Contact are each a view of their own: the same components as today's home page (plain stand-ins until the owner designs them), each at least a screen tall. Contact is today's footer: the message form, the channels and the closing line.
- **A trip.** From home, a click on a switch is still an order: the arm presses it and its lamp lights; then the door shuts over the hero, the view behind it changes while it is sealed (the page back at its top), and it opens on the section. Away from home the bar that follows the page is the nav (the arm is on the home view): its switches go straight to the door. RON, the footer's link and the hero's links go through the door too. Kill from the bar goes home through the door, then the arm swings the guard aside, as before.
- **The address follows the view** (#work, #about, #contact, none for home), so Back and Forward go through the door and a link to a section opens on it. The tab's title names the section. When the door opens, focus moves to the view's heading.
- **Still mode and reduced motion** change the view at once, without the door.
- **How.** src/scripts/views.ts runs the views and the door (components/Door.astro, src/scripts/drafts/door.ts). The nav strip hands its trips over with a cancellable 'strip:follow' event and, away from home, presses no switch with the arm. The hidden home view keeps its size out of sight, so the arm keeps its measure. html[data-view] names the view shown; html[data-door] marks a run. The door sits over the page and its bar (--z-door), under the kill prompt and the crash.
- Checked at 1440 and 390: the door runs over the page and the bar, the view changes behind it, Back returns through it, keyboard Enter and the footer's link work, still mode swaps at once; no errors.

### Lab, and Contact without a section (2026-12-20)

Owner, on the first draft: Contact "just shows the footer and I would prefer a different approach because a footer is essentially a wrap-up". Asked, they added a Lab, wanted "the footer depends on the section", and agreed to three switches (Work, Lab, About) with the message form ending About; then: make contact easy for recruiters to find, "the most creative and optimized way, but don't include it in the navbar strip".

- **Lab** (components/drafts/Lab.astro): the experiments' three trays and the logbook, out of About.
- **About** (components/drafts/About.astro): who, the facts, then Say hello: the message form (disabled while forwarding is on hold) and the other channels. It has the id contact, so #contact opens on it from anywhere.
- **A stamp on the first screen** (components/drafts/Stamp.astro): "Say hello" as a rubber stamp in the arm's ink, a little off true, over its own hatched ink shadow, under the one-liner. The pointer lifts it; a press stamps it down onto the shadow and the door takes the page to the form. A recruiter meets it before clicking anything.
- **Each section ends bare** (components/drafts/Ending.astro), no shared footer. A first pass ended each one on its own channel (Work: GitHub, Lab: Instagram) and two of the strip's push buttons, Next and Say hello; the owner: "I don't like the next and say hello, I want something more simpler, maybe just at hero", then "even barer". Now a section ends on one quiet line: the name (home, through the door) and the build date. Contact is the hero's stamp; the channels are listed beside the form in About.
- **A link to give out:** the site's address with #contact opens on the form, for a CV, emails and profiles.
- Work takes its ending in a slot; the hero takes the stamp in a slot. Away from home, a hidden h1 names the page for screen readers (the hero's is out of reach). axe is clean on every view at 1440 and 390.

### On the home page (2026-12-20)

Owner: "push to replace". The draft is the home page (src/pages/index.astro); /drafts/sections/ is gone. data/sections.ts is Work, Lab, About. The 404 and the specimen end on the same bare line as the sections, their name going to the home page; the old About and footer stay only for the earlier drafts (components/drafts/AboutOld.astro, Footer.astro). The door's code is src/scripts/door.ts.

## Rejected
| What | Why |
| --- | --- |
| Baking the starfield into a texture | Planned, then measured: on this GPU a texture read costs more than computing the stars. It would have made Night slower. |
| Flattening the print and grain into one opaque layer | No measurable gain: with everything else hidden, the scene canvas alone runs at 39 to 47 fps at 2x on this GPU. |
| View Transitions for the switch | One style pass and a compositor crossfade, but the canvas would ghost (a frozen frame over the live morph) and a quick second click would snap instead of reversing. |
| content-visibility on the sections | About 15% less style work, against clipping and estimated sizes on every section. Not worth it once the roles stopped animating. |

### Critique log
- 1x is done: 60 fps idle and through the switch.
- 2x on this integrated GPU is not: the scene canvas alone tops out around 40 to 47 fps, because each frame clears, draws and composites 5.2 million pixels at about 2.7 ms per full-screen pass. The only remaining lever is rendering the canvas below 2x when the GPU cannot keep up (adaptive resolution): smooth motion for a slightly softer name on weak GPUs only. Owner's call. (Owner approved; done, see "Adaptive density" below.)
- The switch's tap to next paint (350 to 380 ms throttled, this session) is twice as fast as before and still over budget. Next suspect: the one style and paint pass for the whole page when the roles flip.

### Adaptive density (2026-12-07)
Owner approved: render the scene below 2x only where the GPU cannot hold 60 fps. `npm run bench`, the previous build and this one back to back, 1440 x 900 at 2x (the laptop was in a slower state than for the table above, so the previous build measured lower than there):

| 2x | Previous build | Adaptive |
| --- | --- | --- |
| Render density | 2x | 1.5x (one step, about 4 s after the scene starts) |
| GPU ms per frame, Night / mid-morph / Day | 3.5 / 8.3 / 6.6 | 1.0 / 0.9 / 0.5 |
| Idle fps (worst frame), Night | 34 (84 ms) | 60 (17 ms) |
| Idle fps (worst frame), Day | 33 (50 ms) | 60 (33 ms) |
| Switch fps, to Day / to Night | 32 / 30 | 59 / 59 |
| Style recalculation per switch | 138 ms | 109 ms |
| Main-thread task time per switch | 699 ms | 491 ms |

1x is unchanged: 60 fps idle and switching, and the same pixels. Landing JS 8.5 to 9.0 KB gzipped.

| Decision | Reason |
| --- | --- |
| Start at the screen's density (capped at 2x) and step down a ladder: 1.5, 1.25, 1 | Fast GPUs keep every pixel; only a GPU that drops frames pays in sharpness, and only as much as it needs. A 1x screen has no ladder and never changes. |
| Judge late frames, not the average | At 2x the frame times on this GPU split between 16.7 and 33.3 ms, so the median frame looks fine at 45 fps. A window of 60 frames at rest is bad when over a tenth of them take more than 20 ms. |
| Two bad windows before a step | One window can be a hiccup (a tab opening, a garbage collection). Only frames at rest count: not during the morph, while scrolling, or in the first 1.5 s. |
| A step must cut the late frames by a fifth, or it is undone and the ladder locks | A browser's 30 fps power saving or a busy main thread looks like a slow GPU, and lower density cannot fix either. Tested with a busy main thread: one step, no gain, back to 2x, locked. |
| Never step back up | Up and down would make the name visibly sharpen and soften. A false step down costs a little sharpness until the next session. |
| Remember the result for the session (sessionStorage) | The next page starts at the settled density instead of spending another 4 s finding it. It holds one line like `2:1.5:0` and nothing about the visitor; it ends with the tab. |
| Exposure mask sized from the screen's density | A step keeps what the lamp has developed in Day, and the mask's arithmetic is unchanged at the screen's own density. |

Checks: pixel parity in still mode (where the scene never adapts), Night and Day, 1440 and 390, 1x and 2x: identical to the previous build (no pixel off by more than 2 levels). The ladder traced in a headed browser: steps to 1.5x 4.1 s after the scene appears and stays; a reload starts at 1.5x within 0.3 s. `npm run check`, `contrast`, `audit` pass; `npm run perf` passes everything but the known switch tap (320 to 352 ms throttled).

Critique: 1.5x against 2x, magnified, is a slightly softer edge on the name and the drafting labels; at normal viewing distance on a 2x screen it reads as a touch less crisp, and the labels are where it shows first. 1.25x is visibly soft and 1x looks like a 1x screen; this laptop never goes below 1.5x. The first 4 s on a weak GPU still run at the old frame rate while the scene finds its level.

### Quality pass (2026-12-07)
Owner approved steps 5 to 9 of the plan: spend the savings on quality, each step held to `npm run bench`.

| Step | What changed | Cost |
| --- | --- | --- |
| 5 Deep starfield | About 6,000 procedural stars in three layers (dust, field, a few bright with a soft halo), a steep brightness spread, a faint warm and cool tint (new `--night-star*` tokens). Read in source space, so the lens draws them into arcs around the ring. Cores never narrower than 0.7 device px, so they do not flicker as the lens moves. | Night GPU at 1x 0.4 to 0.5 ms (was 0.5) |
| 6 Optical ring | A hot thin core, a halo that falls off fast toward the shadow and slowly outward, the wide glow, and Doppler beaming (lower left brighter). The shadow's edge is soft. The morph takes the core into the orbit's line, so the switch stays continuous. | Mid-morph 0.8 to 0.9 ms (was 0.3) |
| 7 Clean edges, no banding | WebGL2 where available, with mipmaps on the sky texture: inside the Einstein ring the name's second image is shrunk several times over and its edges crawled as the lens moved; now they are averaged. Day and Night's outer image read level 0, as before. Half a level of interleaved gradient noise dithers every glow. WebGL1 keeps the old reads. | No measurable change |
| 8 Spring lens | The lens has mass: a spring (`--spring-lens` 1400 ms, `--spring-lens-bounce` 0.25) instead of a fixed-rate ease, so it glides after the pointer, reaches it in about 0.4 s and settles with a slight overshoot. The lamp still eases (it is light). | None |
| 9 Ink bleed | Each drafting line and label spreads a little into the paper (a 4 px shadow, painted once with the drafting), and the shader's orbit line gets the same halo, like the name's photogram glow. | Painting the drafting at 2x: 17 to 37 ms with the bleed, 19 to 52 without (noise); per frame none |

Shipped GLSL is now minified at build time (comments and spacing stripped by a small Vite plugin in astro.config.mjs), so the shaders can stay documented: landing JS 10.0 to 9.2 KB gzipped with all five steps in.

Bench, previous build and this one alternated twice on the laptop at 2x: the second pair equal (60 fps idle, 58 to 59 switching, both at 1.5x); in the first pair the new build dropped Day to 1.25x once while the laptop was slow (style recalculation, which this pass does not touch, doubled in the same run). 1x: 60 fps throughout. Logged as noise; watch it.

Critique: Night now reads as a sky with depth, and the lens finally shows on the stars, not only the letters. The ring still reads as a ring around a disk, not as a black hole: there is no accretion disk, which is what people recognise. That is the next brief (black hole mockups). Day's bleed is quiet and matches the name; at 1.5x it softens the small labels a touch further.

## Black hole study (2026-12-07)
Owner: make the black hole look like a black hole; try an ASCII version and other ideas. Drafts in design/black-hole/ (open the "design" preview, then /black-hole/; `?look=` picks one, `&bare` folds the panel). One traced image, five ways to show it. Light is followed around a Schwarzschild hole (null geodesics, exact) inside a circle around it; outside, the weak-field bend to second order, so the hand-over has no seam. The name sits on a plane 18 Rs behind the hole, the stars three times further.

| Look | What it is | Reads as | Traced px, 1440 at 1x |
| --- | --- | --- | --- |
| Today | Bare hole, only the photon ring at its true radius (3√3/2 Rs), as the site draws it | A ring with a dark middle | 60k |
| Disk | Thin hot disk nearly edge on; its far side bent over the shadow and under it; Doppler beaming and gravitational shift (intensity g⁴) | A black hole, at once (the Interstellar shape) | 116k |
| EHT | The disk at low tilt, blurred to a quarter of the shadow's radius, false colour, like the 2019 photograph | Recognisable, soft, orange | 69k |
| Dots | The disk as a dot plot, dot size by brightness, after Luminet's 1979 plot | A plate, in the site's own language | 151k |
| ASCII | One Fragment Mono glyph per 7 x 13 px cell, picked by brightness; the name in characters too | A character plot; the name gets hard to read | 141k |

All five run at 60 fps at 1x on the laptop. At 2x they first ran at 30 to 35 fps: the cost was filling and compositing a 2880 x 1800 canvas (with the trace cut to 1x it still ran 43 to 48), plus the panel's backdrop blur re-blurring every frame. The draft now uses the hero's ladder (2, 1.5, 1.25, 1; more than a tenth of 60 frames over 20 ms steps down) and has no blur: every look then held 60 fps at 1.5x, like the hero (1.25x in a later run, with the laptop in a slower state). Frame gaps over 250 ms are not counted: a throttled background tab draws one frame a second, and the first version read that as a slow GPU.

| Decision | Reason |
| --- | --- |
| Shadow sized against the live hero (45 px radius at 1440) and scaled with the name | The first drafts used 26 to 36 px and read as trinkets beside the name. |
| Disk looks rest 3.5 to 4 Rs above the letter tops | At the cap line the name's second image (the letters behind the hole) sat on the ring as a white blob; at 5 Rs the name no longer bent at rest. |
| Today's ring drawn at its radius in screen px | Drawn from the closest approach, the ring was a band under a pixel wide, and its colour came from the darkest end of the ramp. |
| EHT blur from a 3 x 3 tent over a mip level | One coarse mip read showed 16 px blocks. |

Production path if a disk look is picked: the traced map depends only on tilt, disk reach and size, so it can be baked into a texture once per change (offset to the name plane, disk hits and their shift), leaving per-frame work at a few texture reads and the disk's rotation as a phase. Its bytes against the 10 KB landing JS promise still need measuring. The disk also suits the switch: seen at a tilt it is already an ellipse, so it can flatten into Day's orbit drawing.

Critique: Disk is the only look most visitors will name as a black hole without help; beaming makes one side much brighter, which is right but less symmetric than the film. Dots is the most "this site" (plates, exposures, one ink) and would print in Day; it is quieter as a hero. EHT is honest but blurred by design, and its red end leaves the palette. ASCII is a good easter egg and a poor hero: the name stops being readable. Recommendation: Disk for Night, Dots as the fallback if Disk feels borrowed from a film, ASCII only as a hidden extra.

## Navigation drafts (2026-12-07)
Owner: creative navigation mockups to try by hand. Drafts in design/navigation/ (the "design" preview, then /navigation/; `?nav=` picks one, `&mode=day`, `&bare` closes the picker). One mock long page with only supplied facts and [PLACEHOLDER] for the rest; a picker switches between today's masthead and four drafts; Night and Day both work.

| Draft | Idea | Wide screens | Phones and tablets |
| --- | --- | --- | --- |
| Today | Five masthead links from 1280 px, Menu link below | As shipped | Menu jumps to the contents |
| A Trajectory | The page as a flight path: a probe rides it, solid behind, dotted ahead, stations where the sections really are | Left margin after the hero; names on hover; current section on a vertical tag beside the probe | Bottom bar, stations evenly spaced so each is a full touch target |
| B Altimeter | An instrument tape: marks and percentages pass a fixed window; drag the tape to move through the page | Right margin; hover opens it to show names | Bottom tape for the thumb; the window names the section |
| C Console | Type where to go: / or Ctrl K, loose matching, reaches inside sections (Thwip, Web games, the crew card); 0 to 5 jump; "mode day" | Masthead button and keys | Button; the list shows first, the keyboard only on request |
| D Dock | The contents plate folds into a dock once you pass it: section, progress in five segments, and the contents one tap away, set as on the page | Bottom centre | Full width at the bottom |

Checks (Edge, 1440, 768 and 390, Night and Day): every station, mark, row and command lands on its target and moves focus to the heading; tape drags scroll the page and taps still follow links; the dock hides at the top and its sheet closes on a pick; no console errors, no sideways overflow. Reduced motion: jumps are instant, the dock and its sheet only fade. The console opens with no animation (used many times a visit).

Critique: Dock is the calmest and the most useful on a phone, and it removes a second navigation object: the contents plate already exists. It covers a strip at the bottom and is the least new. Console costs nothing visually and is the fastest way back for a return visitor, but nobody sees it, so it can only be a layer. Trajectory is on theme and shows position at a glance; the margin (51 to 64 px) cannot hold names, so on wide screens it hides them until hover, which makes it a progress device, not navigation. Altimeter is the most physical and the most fun to drag, and the most to learn for a visit of a few minutes. Recommendation: Dock as the navigation at every size, Console as a keyboard layer over it; Trajectory only if a desktop progress line still earns its place after living with the dock; drop Altimeter.

Fonts for every draft folder come from node_modules and are not committed: after a fresh install run `node design/tools/copy-fonts.mjs`.

### Disk or today's ring (2026-12-07)
Owner likes the Disk and asked which looks better for the site. Compared at 1440 and 390 with the name: Disk. It is the only one people name as a black hole without help, it sits above the name instead of on it, and at rest it is calmer than today's bare ring, which reads as a ring around a dark coin. A quiet disk drawn on the letters was worse than both: the name's second image comes back as debris. Costs before it ships: bake the traced map into a texture, measure it against the 10 KB landing JS promise, and redo the Day morph (the tilted disk flattens into the orbit ellipse).

## Navigation look and feel (2026-12-07)
Owner on the navigation drafts: unreliable, hard to find what you are looking for, made for show. New brief: a NASA or SpaceX style control panel (a radio, analog or digital) that hangs from the top of the hero and drops over 80 to 90% of it, showing the sections; past the hero, a subtle side panel to pull out. Not sharp ("vibe-coded"), not too clean and digital, not realistic: an in-between. The audience includes founders, CEOs and clients. Opening: the panel peeks and is pulled open. Before drafting the navigation itself, a look-and-feel board so we agree first: design/look/ (the "design" preview, then /look/; `?mode=day`).

| Part | What it shows | Why |
| --- | --- | --- |
| 1 How real | One pair of keys (at rest, latched on) at four levels: Flat (the drafts), Soft, Tactile, Real | The owner can point at the level they mean |
| 2 Four kinds | A Apollo analog: latching keys with lamps, a counter readout, annunciators. B Shuttle cockpit: a screen lists the sections, a key beside each line. C Dragon touchscreen: tiles on glass, Missions largest, Transmit filled. D Field radio: sections as stations on a lit band, preset keys, a tuning knob | Same facts in each, each with its own way to pick; every control works, and each light switch flips the whole page |
| 3 Where it lives | The hero with the panel's lit edge hanging from the top, dropping to 86%; a page with a right-edge tab naming the section, sliding out a compact panel | Agree on behaviour before details |

| Decision | Reason |
| --- | --- |
| Panel radius 1.125rem, keys 0.625rem, small parts 0.375rem (draft tokens --hw-r-*) | The site's 2 px reads as cut paper; the owner wants moulded hardware, not sharp edges. The site keeps 2 px outside the panel until a level is picked. |
| Hardware colours mixed from the site's primitives (--hw-*, color-mix in oklch) | The panels stay in the palette in both modes; no new hues. |
| Day screens are cyanotype prints; anything lit on them is the print's white | Ink-coloured lamps and the radio needle vanished on the blue. |
| Pointing previews what is inside a section; pressing chooses | Answers "hard to find": you see the contents before committing. |
| Radio: pointing changes only the readout; the needle and knob move when you tune | The first version swung the needle on hover and fought the arrow keys. |
| Panels lay out by their own width (container queries); on phones the Apollo keys become a list with notes | Five keys in a row broke "Experiments" mid-word. |
| Key travel 3 px in 90 ms; the drop 480 ms; the side panel 320 ms; reduced motion makes both moves instant | A press is felt, not watched; the drop is a large, occasional move. |

Checks (Edge, 1440, 768 and 390, Night and Day): every key, line, tile, station and preset latches and updates its readout; the knob tunes by drag and by arrow keys; every light switch flips the page and the others follow; the strip under the dropped panel closes it; no console errors; no sideways overflow (the Shuttle screen first pushed phones 11 px sideways).

Critique: Level 3 (Tactile) is the in-between: height and a visible press with no texture. Level 2 is safe and could be any app; Level 4 is heavy and dates. Apollo is the most reliable: every section named, one press, a readout that says what is inside, and it looks most like flight hardware. Shuttle reads like the contents page with a note on every line, but it is the busiest, and amber on dark is a lot of one colour at night. Dragon is the fastest to scan and the best on phones, and it can rank (the work biggest, contact filled), but it is the least like hardware, the clean digital look the owner called not the best. The radio is the warmest and most memorable; its knob is the one control closest to "for show", since the presets do the same job. Open problem: at 86% the dropped panel covers the black hole and most of the name; near 70% the name stays in view. Recommendation: Apollo at level 3 for the hero panel, borrowing Dragon's ranking (Missions largest, Transmit set apart) so founders and clients find the work and the contact first; the side tab as a compact Apollo with the radio's needle showing where you are.

Fonts: `node design/tools/copy-fonts.mjs` now also fills design/look/fonts.

### Radio in one colour (2026-12-07)
Owner likes the tactile radio, but the hardware changing colour between Night and Day felt wrong; asked for one consistent colour, such as greys. Board section 3 shows the radio in three neutral greys (no hue), each on the Night page and the Day page; the radios keep their colours when the page flips (checked: the page mode changes, the radio's computed background does not).

| Decision | Reason |
| --- | --- |
| The device keeps one colour in both modes; only the page changes | A real object does not change colour with the room; this also makes Night and Day read as one site. |
| Neutral greys, chroma 0 | They sit between the cool night ground and the warm paper without leaning to either. |
| Amber is the only colour: lamps and the needle | One signal colour, already the site's Night accent. |
| Unlit lamps are dark, lit lamps bright | On and off differ in lightness, not only in hue. |
| On the light greys, a deeper amber (same hue) for lamps and the knob mark | The site's amber was nearly as light as the keys and a lit lamp read as missing. The dial stays dark, so its needle keeps the site's amber. |

Critique: Graphite is the strongest. On the Night page it stays quiet beside the black hole, on Day paper it is a confident dark object, and the lamps and needle read best on it. Aluminium is the most neutral between the two pages but, dropped over 86% of the hero, it would be a large bright slab over the black hole. Chalk is warm and friendly but glares on Night and nearly merges with the paper on Day. Recommendation: Graphite.

## Navigation research (2026-12-07)
Owner asked for more creative ways to show the navigation, from how other creative sites do it. What each one teaches:

| Site | How it navigates | Lesson for this site |
| --- | --- | --- |
| Teenage Engineering | A top bar of labelled groups, each with an icon and its contents listed underneath; the whole site map shows at once, nothing hidden behind hover | Put the contents on the faceplate: each preset key says what is inside |
| Radio Garden | Turn a globe under a fixed crosshair; whatever sits under it plays. Plain Browse, Search and previous/next sit beside it | The playful control is safe because plain fallbacks sit next to it |
| Bruno Simon's portfolio | Drive a car between sections of a 3D world (Site of the Month, Nov 2019) | Memorable, but slow for a visit of a few minutes; a game, which the brief rules out |
| Poolsuite | A 1990s desktop with windows | A strong world, but it reads as a costume |
| Infinite-canvas portfolios (Framer templates, Awwwards) | Work laid out on a plane you pan around | Good for wandering, poor at "where is the contact" |
| NASA's Eyes on the Solar System | Time controls (buttons and a slider) along the bottom; links carry the time | A scrubber suits browsing the Logbook by date, not the main navigation |
| Corentin Bernadou's portfolio (Codrops, 2026) | A highlight that follows the cursor across the links, sized to the hovered one | A small detail that is felt, usable on any navigation |
| Fullscreen menus (common on portfolios) | The menu takes the screen and carries the brand | Matches the hero drop |

Ideas for this site, to discuss: presets that list their contents (Teenage Engineering); past the hero, scrolling tunes the side radio, its band sliding behind a fixed needle, with presets and previous/next as fallbacks (Radio Garden); the orbit drawing as a map, sections as bodies on Day's orbit, labels always shown; a date scrubber inside Logbook only (Eyes); the console kept as a keyboard layer. Rejected for the main navigation: a world to drive through, a desktop OS, an infinite canvas: fun, but slow or game-like, and the owner's complaint was that things were hard to find.

## Navigation mockup (2026-12-07)
Owner picked Graphite and asked to build ideas 1 and 2 with the console, and to see idea 3 on its own. One draft page, design/nav-mockup/ (not shipped), on the mock site page. Its own bar switches Radio (ideas 1 and 2 plus the console) and Orbit (idea 3), and the drop between 86% and 70%. Also by URL: `?nav=orbit`, `&mode=day`, `&drop=70`, `&bare` hides the draft bar, `&still` skips the one-time hint.

### Radio
| Part | How it works | Why |
| --- | --- | --- |
| Faceplate (idea 1) | Hangs from the top of the hero; only its edge and a Sections tab show. Pull the tab down (it follows the finger, opens past a fifth of the way or on a flick) or press it. Esc, the scrim or the tab closes it. The page behind is inert and does not scroll | The navigation is the first object you meet, and a pull is the gesture the owner asked for ("peeks, pull to open") |
| Presets that list their contents | Five keys, Missions as the lead and Transmit as the one light key; under each key its contents (Thwip, Abante Minds, ORBIT; the three trays; crew card and sheet; form and channels). Every line is a link | The Teenage Engineering lesson: the panel is the site map, so nothing hides behind a hover |
| Dial | Pointing at a key swings the needle to its station and reads it out; pressing latches the key, the needle tunes in, then the plate lifts and the page travels | Press, then confirm, then travel: the order a real radio gives |
| Speaker grille | Takes whatever height the controls leave | 86% and 70% then differ in grille, not in controls: the keys stay the same size |
| Tuner (idea 2) | Past the hero, a graphite tuner: a strip on the right edge from 1280 px, a bar along the bottom below that. The band holds the section you are reading under the needle, drifting a little, and tunes across to the next one over the last fifth of the section. Previous and next keys (previous first returns to the start of the section, like a radio's seek), and a key that opens all sections as a sheet | The Radio Garden lesson: the playful control sits beside plain ones. Holding then tuning keeps the current name readable in a narrow window; a band that slid evenly put the next name under the needle for half of every section |
| Console | `/` or Ctrl K, type where to go ("games", "abm" for Abante Minds, "day"), Enter. 0 to 5 jump without opening it. No animation | It opens many times a visit; the panel is for looking, the console for knowing |

All graphite in both modes, amber the only colour; scrollbars on the graphite stay dark in Day.

### Orbit (idea 3)
The hero's black hole sits inside an orbit; the five sections are bodies on it, with number, name and what is inside, always labelled, each a link. Past the hero, a round graphite instrument in the corner shows the orbit with a probe that moves with your reading and the current body lit, beside a chip naming the section; pressing it opens the labelled map, "You are here" on the current body, with Night and Day. In Day the hole is the orbit's focus, as on Day's drawing.

### Checks
At 1440, 768 and 390, Night and Day, both navigations: every control above exercised by script (tab press and drag, Esc, scrim, presets and contents lines, 86/70, tuner previous and next, sheet, console typing and keys, orbit bodies, instrument and map). No console errors, nothing past the page edge, orbit labels clear of each other, the name and the draft bar.

### Critique log
- The tuner's band slid evenly, so late in each section the next station sat under the needle. Now it holds, then tunes; the lit station is always the one under the needle.
- The orbit map was squashed to a strip: the script measured a preset key's name instead of the hero's (both had the class `name`). Renamed; the orbit also keeps a readable tilt on wide heroes.
- The 86% plate left a large empty slab: the grille now fills it.
- Closed, the plate's controls showed in its edge strip; they now hide once it has lifted.
- On phones the tab touched the name: it now hangs beside the mode switch. The plate's own light lever is hidden there (the mode switch beside the tab does that job), the contents lines are smaller and the plate's foot is gone, so 86% fits a 390 by 844 screen without scrolling.
- Light scrollbars on the graphite in Day: the graphite now asks for dark ones.

### Open, for the owner
- 86% or 70%: on a laptop both fit; 70% shows more of the name. On a tablet 70% fits only with tighter spacing. On a 390 by 844 phone 70% is about 100 px short, so the plate scrolls. Recommendation: 86% on phones whichever you pick.
- Radio or Orbit. Radio is the more useful (contents on the plate, the tuner, the console). Orbit is the more distinctive and ties the navigation to the black hole, but it shows only the five sections, not what is inside them.
- The console is in the Radio draft only.

Fonts: `node design/tools/copy-fonts.mjs` now also fills design/nav-mockup/fonts.

## Navigation bar (2026-12-07)
Owner, after the navigation mockup: it does not look appealing or any better than the site with its hero; the only upgrades wanted were the black hole and a proper navigation bar. The hardware direction (faceplate, tuner, orbit map) is rejected; design/nav-mockup/ stays as a record only. The bar is built into the site, in the site's own type and colours.

| Decision | Reason |
| --- | --- |
| Fixed to the top on every page (sticky on the inner pages) | The old masthead scrolled away with the hero, so past the first screen there was no navigation at all |
| Home: clear over the hero in the hero's colours; a strip of the page's ground with a hairline once the page moves | The hero stays whole at the top; after that the hero and the sections slide under the bar instead of through its words. By day the strip is the paper margin above the print |
| From 1280 px the five sections sit in the bar; the one crossing a line 40% down the screen is marked (full ink, drawn underline, aria-current) | You can see where you are and jump anywhere. 1280 is the existing breakpoint: below it the five names, the ident and the switch do not fit on one line |
| Below 1280 px, Menu opens the five sections as a list under the bar, set like the contents (number, name, leader, what is inside), the current one marked. It closes on a pick, Esc or a tap outside | The old Menu only jumped down to the contents. Built on the popover attribute: no script to open or close it. Without popover support Menu still goes to the contents |
| Night / Day switch unchanged | It already worked |
| Anchors land below the bar (scroll padding = --bar-h) | Otherwise every jump hid the section's first line under the bar |
| On the home page the links are bare hashes | A review link with ?mode= reloaded the page on every jump and lost the mode |
| The section list lives in src/data/sections.ts | The contents and the bar read one list |

Checks: at 1440, 768 and 390 in both modes, by script: clear at the top, solid once scrolled, every link and menu row lands its section exactly at the bar's edge, the menu closes on a pick, Esc and outside taps, the current section is marked, nothing past the page edge, no console errors. `npm run audit`: no problems; the clear bar's text over the hero measured by pixels at 5.4 to 9.9:1 (axe reads the page ground through the hero's canvas for a fixed bar, so the audit now measures it like the hero's own text). `npm run contrast` passes. Landing JS 9.6 KB gzipped (was 9.2).

Found on the way: the Night / Day switch on a throttled phone takes 290 to 360 ms to the next paint against the 200 ms budget. The old masthead measures the same today (290 to 340), so it predates the bar; the bar's first version added about 40 ms through :has() selectors, now replaced by an attribute. Desktop and every other budget pass. Worth a look before the next deploy. (Corrected 2026-12-08: these were measured on a broken local build, see "Disk black hole in the hero". Rebuilt correctly, the same commit switches in 88 to 112 ms.)

## Disk black hole in the hero (2026-12-08)
Owner: the only upgrades wanted were the black hole and a proper navigation bar. The bar is done; this is the black hole: the Disk look from design/black-hole/ ("Black hole study"), approved there, now in the live hero. A thin hot disk nearly edge on (82°), its far side bent over the shadow and under it, Doppler beaming and gravitational shift; the name and the stars bend around it as before. Plate note: "Thin disk, traced".

| Decision | Reason |
| --- | --- |
| The light is traced once per size, in a Web Worker (src/scripts/hero/bake.ts), into four half-float textures; each frame reads them around the hole | Traced each frame, the draft cost too much for a hero. As a baking shader it cost about 0.5 s to link and 0.75 s at its first draw on this laptop (Intel UHD, Direct3D 11 through ANGLE), all of it blocking the page, while the trace itself took 2 to 3 ms. In JavaScript the same trace takes 110 to 260 ms at 1440, off the page's thread, and needs no float render targets, so more devices get the scene |
| The worker's maps checked against the shader's | Equal to half-float rounding: 0.1 to 0.9% of texels differ by more than 0.05 Rs, all on the photon ring, where a ray's path is chaotic |
| Each ray traced once and mirrored left to right | The hole and the disk are symmetric; only the gas's direction flips, so the mirrored ray takes the opposite Doppler cosine. Half the work |
| Map in units of Rs: k = Rs in CSS px, held to 8 to 24 texels per Rs; n = ceil((12.5 k + 48) / 32) · 64 texels a side (512 at 1440). A new map only when Rs changes by a fifth; the worker closes after each map | About one texel per CSS pixel at any density; whole blocks of mip level 5 for the glow; no idle thread kept |
| The scene starts when the first map is in; the static hero shows until then | No frame ever draws without the map. On this laptop it starts about 0.2 s later than before; on a slow phone, later still, with the static name in place |
| Programs link in parallel (KHR_parallel_shader_compile) and are set up only once a link is done | The three scene programs blocked the page for 100, 23 and 307 ms at load and at the idle warm-up; now none of that blocks here. Without the extension the first use waits, as before |
| Reads bounded: the disk's maps only within 10.6 x 5.9 Rs of the hole, its glow 52 texels beyond, the bend map within 12.5 Rs (the weak-field bend outside) | The disk's light reaches 10.45 x 5.75 Rs (traced offline); texture reads are this GPU's main cost |
| The gas turns in the scene shader at the Kepler rate (3.6 rad/s at 1 Rs, slower as r^-1.5) | The map holds where on the disk each ray lands, not the gas's phase, so turning costs two noise reads a pixel |
| Hole size: Rs = 0.0648 em of the name; rests 3.5 Rs above the letter tops | As in the approved draft: the shadow reads beside the name, and the letters behind the disk bend instead of vanishing |
| Morph to Day: the lens loses its mass over the first half; the traced disk gives way by 18% to a plain disk at the same tilt, which opens into the orbit (12% to 82%) while its light gathers onto its 5 Rs ring, the ring that becomes the orbit's line; the shadow shrinks into the occupied focus and turns to ink; the drawing develops last | Blending bent and straight positions smeared the stars into streaks; shrinking the mass keeps every frame a real lens. The tilted disk is already an ellipse, so it flattens into the drawing |

Found on the way, and fixed: with core.autocrlf, a Windows checkout has CRLF line ends, and the shader minifier's comment strip did not match before a CR, so a shader's first comment swallowed the rest of it ("Missing main()"). Every local Windows build and dev server since the minifier landed (Quality pass) showed a blank Night hero (no name, no lens) and Day without its drawing. The deployed site builds on Linux and was not affected. The minifier now splits on CRLF, and drops the spaces around punctuation after joining lines. Local numbers taken in that state are void, including the bar's switch latency above. Re-measured against the last commit rebuilt from LF files, back to back:

| On this laptop | Last commit | This change |
| --- | --- | --- |
| Long tasks in the first 6 s, 1440 at 2x (the density step's repaint included) | 86 to 224 ms each, 718 ms in all (one run) | 76 to 257 ms each, 272 to 466 ms in all (three runs) |
| Switch to next paint, throttled phone (npm run perf) | 88 to 112 ms | 88 to 120 ms; one run of five at 224 and 352 ms, not repeated back to back |
| GPU ms per frame, Night, 1x / 2x screen (adapted to 1.5x) | 0.8 / 1.9 | 0.9 / 1.5 |
| Switch fps at 2x, to Day / to Night (worst frame) | 50.6 (50 ms) / 42.7 (83 ms) | 60.0 (17 ms) / 58.1 (34 ms) |
| Main-thread ms per switch at 2x | 768 | 488 |
| Night held at 2x: frames over 20 ms | 21 to 25% | 20 to 80% (an empty shader: 30%) |
| Density this laptop settles at, 2x screen | 1.5x | 1.5x |
| JS, gzipped | 9.6 KB in 4 files | 12.8 KB in 5 files: 10.9 KB on the page, 1.9 KB in the worker |

At 1x both run 60 fps idle and switching. Held at 2x, both miss 60 fps here even with nothing drawn: filling and compositing a 2850 x 1800 canvas is the cost, so the ladder's step to 1.5x stands.

Checks: `npm run check`, `npm run contrast`, `npm run audit` (no problems), `npm run perf` (all budgets met), `npm run bench`; 1440, 768 and 390 in both modes at 1x, and 1440 and 390 at 2x; the morph slowed tenfold both ways; a resize that needs a new map; the dev server; the worker's path under the Pages base. No console errors.

Critique log:
- The Disk reads as a black hole at once, at every width, and matches the draft the owner saw.
- JS is 3.2 KB over the last commit and about 3 KB over the "about 10 KB" promise: 1.3 KB of it on the page, the rest in the worker, which loads after the page is up. Not cut further: the rest is the scene itself.
- The scene appears about 0.2 s later than before (the trace), behind the static name.
- About 30 to 36% into the switch, the traced disk's last light sits on the blue ground for a frame or two.
- On 2x screens with integrated GPUs the hero still runs at 1.5x, as it did; the name drawn by the canvas is a little softer there than the DOM name.

## Navigation bar drafts, round 2 (2026-12-08)
Owner: the bar still looks unfinished; reference niccolomiranda.com; the hero gets cut when the page scrolls under the bar; share other creative ideas, draft them and pick a winner. The drafts run on the real home page with the real hero (round 1 was judged on a mock page, which hid how it sat with the hero). A picker at the bottom switches them; by URL `?nav=live|a|b|c`, `&mode=day`, `&bare` hides the picker. Nothing here is pushed until one is picked; the losers are then deleted.

What niccolomiranda.com does (studied in the browser at 1440):

| Part | How it works | Lesson |
| --- | --- | --- |
| Bar | Three parts: a small line of text on the left, the wordmark centred, two lines for the menu on the right. Fixed, and made of the same paper as the page, so content slides under it with no visible edge | A bar looks finished when it is a composition (left, centre, right), not a row of links; and it should be the page's own ground |
| Menu | Takes the whole screen in the dark: three huge condensed lines (Index, Work, About), the current one struck through in red, social links small at the foot, a cross where the lines were. The page tears away like paper as it opens | One big moment is worth more than many small ones; the strike is a memorable "you are here" |

Why the hero gets cut today: once the page moves, the bar turns into an opaque strip of the page's ground with a hairline. The hero is a different ground, so the strip slices it: by day a paper band across the blue print, by night a hard line through the disk's glow. Fix, in every draft: the bar stays clear while the hero still fills its strip; it steps up out of the way while you scroll down and comes back on any scroll up (and whenever keyboard focus is in it or its menu is open); past the hero it is a strip of the page's own ground, so the sections slide under it with no seam, as on the reference. The fix works on today's bar too, whichever draft wins.

| Idea | Drafted | What it is | Why or why not |
| --- | --- | --- | --- |
| A Masthead | Yes | After the reference. Night / Day left, the mark centred, Menu right. Over the hero only the mark shows (the hero's giant name is right there); past it the name rises in beside the mark. Menu opens a full-screen index in the hero's ground (black by night, the blue print by day): the sections in the serif at 48 to 112 px, numbers and notes aligned, the current one struck through in the accent, a strike drawn on hover. Esc, Close or a pick closes it | Closest to the reference, and the most finished-looking |
| B Index bar | Yes | Today's bar, finished: the five sections in ruled cells with their numbers, like the contents; the current cell fills a hairline as you read through it. Below 1280 px the bar names the section you are in and Menu opens the contents | The safest: every section one click away on a laptop |
| C Corners | Yes | No bar. The name top left, Night / Day and Menu top right; past the hero, the next section bottom left and where you are (with a reading line) bottom right; crop marks in the four corners, like a print plate. Menu unfolds the contents as a small plate from its corner | The only one that can never cut the hero |
| Floating pill | No | One rounded pill at the top that expands into the menu | The most common pattern of the last two years; looks like an app, not like this site's print language |
| Side rail | No | The sections down the left edge | Tried as Trajectory in round 1: the margin cannot hold the names on wide screens |
| Menu with previews | No | Hovering a section shows a picture of it | Every screenshot on the site is still a placeholder |

| Decision | Reason |
| --- | --- |
| The drafts share one script (src/scripts/navdraft.ts) for the hero, the step-away and the current section | The fix behaves the same in each, so the owner compares looks, not bugs |
| Draft A's index is a modal dialog | Focus moves into it and stays there, Esc closes it, the page behind is inert |
| Draft A's lines rise from a mask, 60 ms apart, 400 ms; the index fades in 250 ms; nothing moves on close | An occasional, large moment; closing should be instant. Reduced motion: no rise, no slide |
| Draft C's bottom corners arrive only past the hero | The hero's own corner labels sit there |
| New tokens --menu-serif (48 to 112 px) and --strike (2 px) | The index's size and the strike or reading line; nothing hardcoded |
| The audit measures any bar marked data-over by pixels, like the live bar | axe reads the page ground through the hero's canvas for a fixed bar |

Checks (Edge, 1440, 768 and 390, Night and Day, by script): each draft at the top, mid-hero going down (bar away), coming back up (bar back, clear), past the hero (strip or chips in the page's ground) and with its menu open. Every menu row, cell and next link lands its section exactly at the bar's edge; menus close on a pick and on Esc; focus moves into A's index; the current section is marked. Nothing past the page edge (A's Close and C's plate first pushed phones sideways; fixed). `npm run check`, `npm run contrast` pass; `npm run audit` passes with each draft as the default (C first failed "content outside landmarks": its corners are now a header). No console errors.

Critique:
- A is the one that looks finished: a real composition, the name handing over from the hero to the bar, and an index worth opening. Its cost is one click on a laptop, where today's bar and B show the sections outright; the contents list on the page also lists them. By day the index as a blue print with the strike in paper white is the strongest single screen of the three.
- B fixes "unfinished" by structure (numbers, rules, a reading line) and keeps every section one click away. It is the least surprising, and it is still a row of links.
- C is the most distinctive over the hero: nothing but the plate and four small marks. Past it, the corners sit on the content: the switch's chip covered part of the Thwip heading, and the first lines of a section show above the name's chip as they scroll under. It needs more room around the content than this layout has.
- Recommendation: A. If one-click sections on a laptop matter more than the look, B.

## Navigation: collapsible side panel draft (2026-12-08)
Owner on round 2: "They all feel inconsistent, and the masthead feels like a 1 on 1 copy, and I don't like copying." Asked for a collapsible side panel to comment on. Drafts A, B and C are deleted (kept in the history at 49ffa5e); the picker now switches Live and Side panel (`?nav=live|side`, `&mode=day`, `&bare`). Not pushed.

Lessons kept, and from where: the navigation is made of the page's own material, so nothing slices the hero (the reference study in round 2); every section is reachable and the current one is shown at a glance (the owner's round 1 note, "hard to find"). Nothing else is borrowed: every part below is one the site already has.

| Part | How it works | Why |
| --- | --- | --- |
| Rail (from 1280 px) | 48 px down the left edge, inside the page margin: the mark (back to top), the panel toggle, the five section numbers, the current section written up the spine, Night / Day stacked | The numbers, mono labels and switch are the contents' and the bar's own parts; the spine is how a printed book names itself |
| The rail meets the hero | Over the hero the rail is clear, with only a hairline in the hero's ink; its ground (the page's ground and rule) starts exactly at the hero's bottom edge and follows it as the page scrolls; each mark takes the hero's or the page's colours by which side of that edge it is on | The rail never covers the hero: by day it turns to paper exactly at the torn edge. One object in every state, which answers "inconsistent" |
| Current section | Its number in full ink with a 2 px mark in the accent at the rail's edge; its name up the spine; the panel's row with a solid leader and an accent number | Where you are, without opening anything |
| Name on hover | Pointing at a number shows its name in a small paper label beside the rail (keyboard focus too) | Numbers alone are a code; the label is the cheapest way to read it |
| Panel | The toggle unfolds the contents from the rail's edge (250 ms reveal), set as on the page: name, dotted leader, what is inside. Each row sits level with its number on the rail, so opening reads as the names unfolding beside the numbers (checked: 0 px off at 1280, 1440 and 1920). Closes on a pick, Esc, a click outside or the toggle | The page's contents list is the site's navigation idiom already |
| Phones and tablets | The margin is too narrow for a rail: a Sections button top left and Night / Day top right, clear over the hero and on chips of the page's ground past it, stepping away while you scroll down. Sections slides the same panel in from the left over a dimmed page, with Night / Day at its foot; long notes drop under their names | The same panel at every size |
| Page columns | From 1280 px the columns start 32 px clear of the rail | At 1280 the margin is 51 px: labels sat 3 px from the rail's hairline |
| No top bar | Jumps land 32 px from the top on wide screens | Nothing to clear |

Found on the way: the rail first marked its items with a `data-hero` attribute, which the hero's script uses to find the hero; the hero then found a rail link and never started (no black hole, no drawing) with any navigation. Renamed `data-on-hero`, and the drafts' own lookups now ask for `section[data-hero]`.

Checks (Edge, 1440, 768 and 390, Night and Day, by script): the hero scene starts; rail numbers and panel rows land their sections exactly at the scroll padding; the panel opens, closes on Esc and on a pick; the rail, the spine and the panel mark the current section; nothing past the page edge or the panel's edge; no console errors. `npm run check`, `npm run contrast` pass; `npm run audit` passes with the side panel and with the live bar. Sheet: design/shots/nav-side-draft.png (not committed).

Critique:
- The strongest part is the edge: the rail is the page wherever the page is and nothing over the hero, so it never cuts the hero and never changes character.
- The numbers are terse. On a first visit "03" says nothing until you point at it or open the panel. The spine helps only for the section you are in.
- Opened, the panel covers the left 430 px of the page; over the hero it covers the tagline and part of the name. It does not push the page aside, so the page never reflows.
- The open panel has a lot of empty height above and below the five rows: the price of lining them up with the rail's numbers.
- On phones it is a button and a drawer, not a rail; the side panel only exists there when opened.
- Open questions for the owner: left or right side; numbers only, or the names always shown on the rail; should the panel stay open (pinned) and push the page, as app sidebars do.

### Second pass (2026-12-08)
Owner: "its okay, not the best but not the worst, can you improve the design for the navbar tenfold?" Each change answers a point in the critique above. Every part is still one the site already has: mono numbers, condensed caps labels, hairlines, dotted leaders that turn solid, the paper label, the live dot.

| Part | Now | Answers |
| --- | --- | --- |
| Index tabs | The five sections share the rail's height as tabs, ruled by hairlines: the number on top, the name read down the tab (Archivo condensed caps, as the page's labels). The spine is gone | "The numbers are terse": the rail reads without pointing at it. Settles the open question on names |
| Short screens | The names step down only as far as the screen needs: all of them; only the current section's (1280 x 720, 1366 x 657, 1536 x 730, measured); numbers only below that. Measured from the real tabs, not a guessed breakpoint | Most laptop screens would otherwise lose every name (they need 593 px; a 657 px screen leaves 401) |
| Reading line | Down the tabs' edge: dotted ahead, solid in the accent behind, the current section filling as you read it | The contents rows' leader (dotted, solid when current), drawn as progress: where you are and how much is left |
| Pointing at a tab | The paper label now says what is inside (Missions: Thwip · Abante Minds · ORBIT) | The label had only repeated the name |
| Index | The panel is an index, not a copy of the contents: each section with links to the parts inside it (the three missions, the three trays, crew card and profile sheet, message and Elsewhere). Rows enter one after another (60 ms apart, 250 ms each, none under reduced motion). Top-aligned, so no empty height between rows; the foot holds the hero's own "Now building: Thwip" and, on pointer screens, "Esc closes" | "A lot of empty height"; the panel now does something the page's contents list does not |
| Width | The panel is 26 rem (416 px), so the longest row fits with its number | "[PLACEHOLDER] entries" ran out of the 24 rem panel once the numbers came back |
| Phones and tablets | The Sections button names the section you are in ("02 Logbook") with a hairline of how far through it; it is spoken as "Index: 02 Logbook" | On phones the button now does a little of the rail's job |
| Toggle | The icon's divider slides across while the index is open | The icon shows its state |

Anchors added for the index: `#crew-card`, `#profile-sheet` (Profile), `#tx-form`, `#elsewhere` (Transmit). Logbook has no links inside yet: its entries are placeholders.

Checks (Edge, by script): 1440, 768 and 390 in Night and Day, and 1366 x 657, 1280 x 720, 1536 x 730, 1920 x 960 for the names. The hero scene starts; tabs, rows and inside links land (a mission lands 32 px lower: its own scroll margin); the reading line reads 1/1/1/0.38/0 in Profile; Esc and a pick close the index; nothing past the page edge; no console errors. Accessible names checked: "01 Missions", "Index: 02 Logbook". `npm run check`, `npm run contrast`, `npm run audit` pass.

Critique:
- Much better at a glance: the rail names the site and shows how far you have read without being touched, and the index is the quickest way to a single project.
- The names read sideways. That is the cost of a 48 px rail; it is slower to read than the old horizontal bar.
- On short laptops only the current tab is named, and the tabs re-divide the height when the section changes (up to about 20 px each, not animated).
- Open, the index still covers the left 464 px of the page; it does not push the page.
- "Esc closes" shows on any screen with a fine pointer, including a laptop with a touch screen in tablet use.
- Still open for the owner: left or right side; whether the index stays open (pinned) and pushes the page.

### Fast travel (2026-12-08)
Owner: "I don't want to teleport, I want a smooth fast travel type of vibe, like scrolling quick to the section, then this can pass as a draft." So with this, the side panel passes as the draft.

Every in-page link (the rail, the index and the links inside it, the hero's contents and "Now building", Back to top) now scrolls to its place instead of jumping, while the side panel draft is shown; the live bar (`?nav=live`) still jumps. Script: src/scripts/travel.ts.

| Choice | Value | Why |
| --- | --- | --- |
| Tool | A scroll driven frame by frame, not CSS `scroll-behavior: smooth` | The browser's smooth scroll has no duration or curve to set and differs by browser; it would also make every script's `scrollTo` smooth (the checks and shots rely on instant scrolls) |
| Duration | `--dur-travel` 300 ms for a screen or less, growing with the square root of the screens crossed, up to `--dur-travel-max` 800 ms | Short hops stay snappy; the whole page (5,046 px at 1440) takes 0.7 s, quick but still readable as a trip |
| Curve | `--ease-in-out`, the site's curve for things that move on screen | A quick start (moving within 33 to 50 ms), a rush through the middle (up to about 900 px a frame on the longest trip), a soft landing: the fast travel feel |
| Target | Read every frame, under the page's scroll padding and the target's own scroll margin | Lands exactly where a jump would (0 px off), and follows anything that shifts on the way |
| Stopping | Any wheel, touch, key or press stops it where it is; another link starts a new trip from there | You can always take the page back |
| Arrival | The link's own navigation then runs from where the page already is (0 px of movement): the address, `:target`, and where Tab goes next | Keyboard users continue inside the section they travelled to, as with a jump |
| Bars | While travelling, the phone's buttons do not step away (`html[data-travel]`) | You arrive with "02 Logbook" showing; it counts up the sections as you pass them |
| Reduced motion | Both durations are 0 under reduced motion: links jump, as before | Nothing travels for people who asked for less motion |

The hero's easing solver moved to src/scripts/tokens.ts (with `token` and `time`), so the scene and travel share one; the scene is unchanged. `scripts/perf.mjs` now taps the visible Night / Day switch; with the drafts on the page its first match was the hidden live bar's, so the check had failed since the side panel draft went in.

Checks (Edge, by script, frame by frame): top to Transmit at 1440, 0.7 s, every step forward, steady 60 fps by day; by night the same after a first pass (a cold browser drops one frame mid-page, with or without travel). Top to Missions 0.37 s; ORBIT from the phone index 0.55 s. A wheel mid-trip stops it; the mark returns to the top and clears the address; reduced motion jumps in one frame; the live bar still jumps. Click-through at 1440, 768 and 390 in both modes passes. `npm run check`, `contrast`, `audit` and `perf` pass (JS 15.2 KB gzipped with the drafts).

Critique:
- It reads as travel, not a jump, and it never fights you: a wheel or tap takes over at once.
- The middle of a long trip is a blur by design. Anyone who wants to see what they pass can scroll.
- The back button still jumps, as the browser restores the page; making it travel would mean taking over history, which is not worth the risk.

## Navigation shipped (2026-12-08)
Owner: "Yes, ship it." The side panel with fast travel is the site's navigation on every page.

- Components: src/components/Nav.astro (the rail, the top buttons below 1280 px, the index), ModeSwitch.astro (the Night / Day switch, three on a page), src/scripts/nav.ts (where the page is against the hero; the current section), src/scripts/travel.ts (fast travel). Deleted: Masthead.astro, the draft picker and src/components/drafts/.
- Other pages (404, specimen): the same navigation. With no hero the rail and the buttons are on the page's ground from the start; the links go to the home page's sections (`url('#missions')`), and land below the top as anywhere else; the mark goes home. The reading line shows nothing read there (it showed every section as read until fixed).
- Without popover support, the index buttons go to the home page's contents list, as the old Menu button did.
- The specimen's intro said "the switch above"; it now says "the Night / Day switch".
- `scripts/audit.mjs` measures navigation over the hero by `[data-over]` only; `scripts/og.mjs` hides `[data-side]` for the share image.

Checks: `npm run check`, `contrast`, `audit` (home, specimen and 404, Night and Day, 1440 and 390) pass; shots at 1440, 768 and 390 in both modes with no overflow; the click-through, travel and other-page scripts pass. `npm run perf` meets every budget but the switch latency on a throttled phone, which this machine also misses with the live version today (352 to 368 ms, against 88 to 112 ms when it shipped): the machine's load, not this change. CI treats timing budgets as warnings.

## Footer drafts (2026-12-09)
Owner: "Reference the footers of https://www.pheratech.com/ and https://vs-goods.store/ and let's try to create a creative version for that, make drafts, and I'll rate them. First let's settle on which one to add, then let's optimize it." Not pushed. On the home page, picked with `?foot=live|a|b|c` or the picker just above the footer (hidden with `&bare` and in automated checks). Default: B, the recommendation.

Lessons taken, not layouts (the owner rejects copies):
- pheratech.com: the footer closes the story by saying again what the page opened with (its hero line, at size); one next step; the page's grid shows faintly on the ground; small things on one strict band on the columns, back to top in the corner. Its full-screen dark panel, four-line headline and red button are not used.
- vs-goods.store: the name is the floor of the site, as wide as the page, and it answers your arrival at the end; one live object in the middle (a running clock); links pushed to the edges. Its wordmark between rules, its watch face and its rolling hover labels are not used.

All three share one base line (src/components/drafts/FootBase.astro): the mark and "© 2026 Ron Araneta", "Set in Instrument Serif, Archivo and Fragment Mono", Back to top (fast travel), on the section columns by subgrid. They differ only in the big idea above it, so they read as one site. Every piece is the site's own: the serif, mono labels, hairlines, the numbered sections, the hero's "Now building", the accent.

- A Back cover (pheratech lessons). "The long mission" in the margin rail, then "Research software for *space science.*" in the serif up to 128 px: the owner's words from the contents, so the page ends where its reading began. The twelve columns are drawn as layout guides, each column outlined so every gutter is a pair of hairlines, rising from the base line and fading before the closing line. "Now building: Thwip" under it; the five sections in a row at the foot. 80% of the screen tall.
- B Horizon (vs-goods lessons). The index and "Now building" (in the rail from 1280 px), then "Ron Araneta" as in the hero (Ron upright, Araneta italic) set to the full width of the columns (`--name-ems`, measured), standing exactly on a horizon line in the accent (`text-box: trim-end cap alphabetic`), with a faint amber dawn behind it at night (`--c-dawn`; none on paper). As the end comes into view the letters rise over the horizon one after another, tied to the scroll (`view-timeline`, compositor only). Without scroll-driven animations, or with reduced motion, they simply stand. Phones: two lines, each word on its own baseline.
- C Orbit clock (vs-goods lesson: a live object). The hero's day orbit (e 0.55) becomes a clock: a body goes round once a minute in time with the visitor's own clock, at true orbital speed (Kepler's equation): fast past the focus, slow far out. Twelve marks five seconds apart bunch where it is slow, and the area swept since the last mark is hatched like the day drawing: equal times, equal areas. The focus is the night's amber ring. Caption in the rail: "Plate 02 · One orbit a minute" and a live readout "e 0.55 · ν 117° · 23 s" (not in capitals: e and ν are symbols). On the right the contents list again, leaders and all. Runs only while on screen; still mode steps once a second.

Recommendation: B. It is the boldest and the most the site's own (the hero's name and the event horizon: the page ends on a horizon), costs nothing at run time, and the rise is the one moment of arrival. A is the safest and the closest to the reference in spirit. C is the most inventive, but it adds a second diagram to a page that opens with one, and a clock is a gimmick if nobody stops to read it.

Checks: `npm run check`, `build`, `contrast` pass; `npm run audit` passes (draft B, the default); axe and a footer keyboard pass on every draft and the live footer at 1440, 1280 and 390 in both modes: no violations, every link a visible stop with a ring. Shots at 1440, 768 and 390 in both modes, no overflow. `npm run perf`: every budget met but the switch latency on a throttled phone (416 to 896 ms); measured alternately on the same build, the live footer gives 312 to 456 ms and the drafts 336 to 408 ms, so it is this machine's load, as on 2026-12-08.

Noticed on the way, not changed: `.label` sets Greek symbols in capitals, so the hero's readouts show "ΘE" for θE and, by day, "E 0.55 · Ν 117°".

## Footer drafts, round 2 (2026-12-09)
Owner on round 1: "the footers all look static interactive. I want something interactive interactive. HORIZON is too plain and simple, I like the orbit clock idea but can use a much better rework, same with the back cover. They all feel generic". So Horizon is gone (FootB.astro and its tokens deleted), and the other two became toys: the visitor does something and the footer answers, nothing plays by itself. Not pushed. Picker: `?foot=live|a|c`, default A (the recommendation).

Both keep the round-1 base line and stay built from the site's own parts (the serif line, the page's grid, the figure plate, the hero's orbit and black hole, mono labels, the accent).

- A Back cover, now with gravity (src/components/drafts/gravity.ts). The page's real grid (both edges of every column, read from the layout, and a row every `--space-8`) is drawn on a canvas behind the closing line "Research software for *space science.*". Pointing dents the grid toward the pointer. Holding grows a black hole there (full in `--well-grow`, 1.2 s): the grid sinks into it, and the line's 32 letters are pulled in, stretched along the pull as they near it, and swallowed at its edge; the hole can be dragged through the line while held. Letting go, it stays where it is and evaporates (`--well-fade`), giving the letters back one at a time in reading order (`--well-give`, 28 ms apart), so the line rebuilds itself; each springs home on the hero's lens spring (`--spring-lens`, `--spring-lens-bounce`) and grows back from a fifth of its size on the way. Touch: a tap drops a hole that grows, holds and gives back by itself; a swipe scrolls as usual. Keyboard: "Drop a black hole". Physics: a softened (Plummer) pull, so nothing is flung at the centre; a pointer alone lends the letters a lean of a few pixels only. Screen readers get the line once, whole (the letters are hidden from them). Still mode (reduced motion, Save-Data, slow connections) and no script: none of it runs; the cover is round 1's, column guides and all. The loop stops when everything is home.
- C Orbit (src/components/drafts/plate.ts on kepler.ts). The orbit clock moved onto the site's figure plate (a prussian print by day, like the hero), and runs as before until the visitor throws the body: press anywhere, drag the way it should fly (longer is faster), let go. While aiming, the orbit it will take is drawn dashed in the accent with the drag as an arrow, and the readout shows e and the period, or "escaping". Every orbit keeps Kepler's time exactly (two-body mechanics from the position and velocity; a round trip from state to orbit and back is within a millionth of a unit): twelve marks equal times apart, the slice swept since the last one hatched, the line of apsides and the empty focus drawn. Too slow and it falls in (the ring flares: "Swallowed by the hole" at night, "Fell into the focus" by day); too fast and it escapes; a bound orbit that leaves the plate for more than 8 s is called lost. Either way the clock comes back. Earlier orbits stay as faint lines, four at most. Burn prograde, Burn retrograde (10% of speed where the body is, as a real burn) and Back to the clock work it by keyboard. On touch the plate scrolls like the rest of the page and the body is thrown by grabbing it (a 44 px handle follows it), so the plate is not a scroll trap. Runs only while on screen; still mode steps once a second.

Recommendation: A. It answers the first thing anyone does (pointing, then holding), it ends the page on the owner's words and plays with them, it costs nothing until touched, and its black hole is the hero's, so the page opens and closes on the same idea. C is the deeper toy and the most "space science" thing on the site, but it asks the visitor to read before playing and puts a second orbit diagram on a page that opens with one.

Weak spots, honestly:
- A: nothing says "hold" except the hint beside the line and the grid's dent; a visitor who never presses sees a quiet back cover. For about a second after letting go, letters overlap in flight (the line is unreadable while it rebuilds). By day the hole is a disc of paper with an ink ring, less striking than the night's amber.
- C: real physics is slow at the edges: a body dropped from mid-plate takes about 5 s to fall in, and a throw just past escape speed drifts for seconds before it leaves. The rail's text and buttons push the plate below the fold on phones.

Checks: `npm run check`, `build`, `contrast` (14 pass), `npm run audit` (no problems, with A and with C as the default) pass. axe and a footer keyboard check on both drafts and the live footer at 1440, 1280 and 390 in both modes: no violations, every link and button a visible stop with a ring. Played with real input (Playwright, both modes, 1440, 768 and 390): A pulls in 20 to 32 letters in a 1.6 s hold and all are home within 4 s; touch tap and the button pull in the whole line on a phone and give it back. C: a throw, two burns, a fall, the return to the clock and an escape, each with the right state and readout; on a touch phone a swipe over the plate scrolls 225 px (as over text) and throws nothing, and a drag from the body throws it. Still mode: A shows round 1's guides, C steps once a second. No console errors. `npm run perf`: the phone LCP misses some runs (1.6 to 3.5 s); measured alternately with round 1 built from its commit, round 1 misses as often (1.6 to 4.0 s), so it is this machine's load; switch latency as before.

Fixed on the way: the site's `.live` class (the breathing dot, 8 px wide) collided with a flag the gravity script set on the footer, which shrank it to 8 px; the flag is now `data-running`.

## Footer drafts, round 3 (2026-12-09)
Owner on round 2: "They all still look too basic for me, I want you to really utilize the reference websites I sent". So both references were studied live again, down to how they are built, and each draft now takes a reference's signature mechanics and composition at full strength. Each is rebuilt in this site's type, words, colours and Night / Day, never with the references' copy, logos or assets. Round 2 (A gravity, C orbit toy) is deleted: FootA, FootC, FootBase, gravity.ts, plate.ts. kepler.ts stays; the dial uses it. Not pushed. Picker: `?foot=live|d|e|f`, default D.

What the references do (studied 2026-12-09):
- pheratech.com: a fixed WebGL2 canvas behind the whole page draws a dark ground and a faint square grid. The pointer stamps a trail into a float texture that fades every frame. Where the trail is, the grid lines light up red and the cells fill with an ordered-dither dot pattern. The footer is transparent over it. Layout: the hero's headline restated at headline size on the left; a short paragraph and one big red button on the right; a rule; the logo and link columns; a last row with the year and Back to Top. On phones it stacks and the grid stays.
- vs-goods.store: the brand name is set edge to edge between two rules, its letters rising into place one after another (time-based, not scrubbed) once the logo is about 200 px into view. A watch face sits on the floor above it. It rolls sideways after the cursor on a spring with a little overshoot, rotating by distance over radius, so it rolls without slipping. Contact sits at the left edge, links stacked at the right edge, small items in the bottom corners. Labels roll over on hover: the word slides up and out and a copy slides in from below, on cubic-bezier(0.5, 0, 0, 1).

The drafts (src/components/drafts/):
- D Lit grid (FootD.astro, field.ts), after pheratech.com. The footer is the hero's ground (near-black by Night, the prussian print by Day). A WebGL2 field draws the page's real columns (both edges of every track, read from the layout) and a row every `--space-8`, one device pixel wide at `--field-line`. The pointer paints a trail into a small texture (a texel every 4 px, two textures in turn), stamped as soft capsules along its path and fading by two thirds in `--trail-fade`. The screen pass lights the grid lines along the trail and fills the cells with a 4×4 Bayer dither of dots every `--dither` device pixels. The light is the hero's: amber by Night; by Day the paper showing through the print, like the hero's lamp exposing the drawing. A resting pointer keeps a small lit spot under it. Left: the hero's own line, "A high-school builder making software for *space science.*", at `--close-serif`. Right: the owner's words from the contents ("Web games, creative experiments, and soon open-source Claude skills. Now building: Thwip.") and one big accent button, Transmit. Then the mark and name, Sections and Elsewhere columns (channel links stay [PLACEHOLDER]), and the year with Back to top. Touch paints where a finger lands and while it drags, until the page takes the gesture as a scroll.
- E Rolling dial (FootE.astro, Dial.astro, dial.ts), after vs-goods.store. "Ron Araneta" between two rules, edge to edge on the page's columns: the hero's serif, Ron upright, Araneta italic in the accent. It is sized from its container (`100cqi / --name-ems`). Its letters rise one after another (`--dur-rise`, `--stagger` apart, on `--ease-reveal`) when most of it is in view, and are set down again only once it is fully out below. The watch is the orbit clock (owner, round 1: "I like the orbit clock idea"): the hero's orbit (e 0.55) with the focus at the centre and a body going round once a minute in Kepler's time. Its twelve marks are 5 s apart, so they bunch where it is slow, and the slice swept since the last mark is hatched. The bezel has sixty even ticks and an accent pointer at the plain second; the two meet at 00 every minute. It sits on the name's top rule and rolls after the pointer on a spring (`--spring-roll`, `--spring-roll-bounce`), turning by distance over radius, within the page's columns. Touch: a sideways drag or a tap on the floor rolls it there; up and down still scroll. Contact ("Send a message", to Transmit) at the left edge, the five sections stacked at the right edge, both with rolling labels (`--dur-reveal`, `--ease-reveal`). Year and Back to top in the corners.
- F Both (FootE.astro with `lit`): E's footer on D's field. The pointer lights the grid, and the dial lays a lit track along the floor as it rolls. On the dark field the dial's face is the light one (the hero's text colour, inked in the ground colour).

Recommendation: F. It has the most to do: the grid answers every move, the dial is a toy you can chase across the floor, and the track it leaves ties the two together. It is also the strongest picture in both modes: a light watch on a dark field by Night, and a paper face on the print by Day. D is the pick if the footer should push one action (the big button); F drops it for VS/Goods' quieter contact link.

Weak spots, honestly:
- D: painting is the only thing to do; there is nothing to play with beyond it. The button leads to a form that cannot send yet. On touch the trail stops as soon as the browser takes the drag for a scroll.
- E: the dial is decoration (hidden from screen readers) and its time is not news. On phones it can roll only about 100 px each way. By Night its face (the plate colour) is dark on dark and has less presence than F's. The face's labels turn upside down as it rolls, as on the reference.
- F: on the drafts page, up to three WebGL contexts exist (hero, D, F); once one draft ships there are two.
- All: the year in the base row wraps onto two lines on phones. The only instruction is a one-line hint ("Move across the grid", "Point along the floor").

Checks: `npm run check` (0 errors), `build` (the footer's shaders ship minified: astro.config's GLSL plugin now covers field.ts too), `contrast`, `audit` (no problems, D as default), `perf` (all budgets met). axe and a footer keyboard check on D, E and F at 1440, 1280 and 390 in both modes: no violations, every link a stop with a visible ring. Played with real input (Playwright, both modes, 1440, 768 and 390): the trail follows the path and fades from its tail; the dial rolls to the pointer and settles with a small overshoot. Touch at 390: a tap on the floor rolls the dial right (97 px), a sideways drag rolls it back (-97 px), and a vertical swipe on the floor scrolls the page 235 px. The name rises at the bottom of the page on phones. Still mode: no field (the CSS guides show), no roll, the name standing, the dial's time stepping once a second. No console errors.

Fixed on the way: the name's rise waited for "200 px into view", which never comes at the bottom of a phone page; it now rises when 60% shows. `aria-label` on the name's paragraph was not allowed (axe); a visually hidden copy reads it instead. The floor and the name used the page margin, not the grid's padding beside the side rail, so they sat 22 px left of the columns; both are on `.grid` now.

## Footer shipped (2026-12-09)
Owner picked round 3's F: "F, but remove the lit grid that runs below the clock optimize then ship it". So the dial no longer lays a lit track along the floor as it rolls; the pointer's trail is the only light. It ships as src/components/Footer.astro on every page (home, 404, specimen), with Dial.astro and src/scripts/footer/ (start.ts, field.ts, dial.ts, kepler.ts). Off the home page its links go to the home page's sections, as the navigation's do. Deleted: the picker, draft D, the old one-line colophon and the drafts folder.

Optimised:
- Loaded on approach: the page loads 0.8 KB of footer script (the name's rise and a watcher). The field, the dial and the orbit maths (9.7 KB before gzip) load a screen before the footer comes into view, never with the first paint.
- The grid's columns in one step: the shader checked every column edge (up to 32) for every pixel of a full-screen canvas; now each pixel checks only its own track and its two neighbours, since the tracks are equal.
- Stops when nothing moves: a resting pointer's lamp spot fades after `REST` (1.5 s), and the field stops drawing about 3 s after the last stroke (it kept a loop running as long as the pointer was over the footer). Measured: 0 draws in a second with the pointer at rest. The dial writes its position only when it moves.
- Phones: the year and Back to top share one row at every width (the year wrapped onto two lines). The hint says "Drag along the floor" on touch screens and shows only when the dial actually rolls (it showed in still mode too).

Checks: `npm run check` (0 errors), `build`, `contrast` (14 pass), `audit` (no problems), `perf` (three of four runs met every budget; one missed one budget, in line with this machine's earlier load swings). axe and a footer keyboard check on home, 404 and specimen at 1440, 1280 and 390 in both modes: no violations, all 7 links reachable with a ring. Played with real mouse input on every page (both modes on home at 1440, 768 and 390): the trail lights the grid, the dial rolls and the floor stays dark under it. No console errors.

## Night remaster drafts (2026-12-09)
Owner: "The current version for the dark theme will be needing improvement. Let's create a remastered version for it. Go all out". Keep the hero black hole, the footer clock (the rolling orbit dial) and the mist (the lit grid behind the pointer); anything else in Night may change. Day must not change without the owner's go. Three drafts, on every page, picked with `?night=now|a|b|c` (remembered for the visit's browser) or the picker at the bottom right, which shows only by Night. Default A. "Today" is the shipped Night, for comparison. Not pushed.

How Day stays untouched: each draft's styles sit under `:root[data-mode='night'][data-night='x']`, so they never match by Day. Draft scripts load only for their draft, hide what they add by Day and stop working there. The section titles keep their original h2 (visually hidden in the drafts) and gain a separate title row (`.nt`, hidden from screen readers) that is `display: none` by Day. Day was shot still at 1440, 768 and 390, home and specimen, with every draft picked, and diffed against shots taken before the drafts: home is identical at every width. The specimen at 1440 differs by 3 px on the TA mark's edge, and two builds of the last commit differ by the same 3 px from run to run, so it is raster noise, not a change.

Shared by A, B and C: each section opens with a title row across the full width. Its number and label sit in the left columns, its name runs from the fourth column at `--title-night` (3.5 to 9.5 rem), and the section's content starts on the row below. On phones the row stacks.

The drafts (src/styles/night/, src/scripts/night/):
- A Spacetime. The page sits on a grid of its own columns and rows (the footer's guides, read from the layout), drawn faintly across every section on a fixed WebGL2 canvas. In the hero, the same grid lies on the stars' plane, so the black hole's lens bends it into rings around the hole. Below the hero, a small mass follows the pointer on the hero's lens spring and dents the grid where it goes; the lines near it brighten and turn amber. Hold the mouse on the page (not on a link or field) and the mass grows; after about a second it collapses into a black hole with a shadow and an amber ring. Let go and it evaporates in a flash. A hint follows the pointer ("Hold to collapse a mass", then "Let go"). Titles and entry names are in the serif; plates are open with a hairline; the crew card is the ground, see-through; the hazard tape becomes a level measuring band with `+` marks. Still mode draws the flat grid with no mass.
- B Flight director. A console strip runs along the bottom of every screen: mission elapsed time since the visit began, the section in view (LOC 03 EXPERIMENTS), a command line and UTC. Commands: help, any section by name or number (it flies there with fast travel), contents, top, whoami, now, log (the visit's flight log: signal acquired, each section acquired, each command), time, day, night, clear. "/" focuses it, arrows recall past commands, Esc leaves; on phones it says "Type help". In the hero, a tracking reticle (TRK 01 · Thin disk) follows the black hole as the lens moves. Each section's title row is a boxed number, the name in mono capitals and a status lamp that lights when the section is acquired. Values glow in amber phosphor; plates carry a graticule; the crew card stands square on a panel.
- C Photo lab. The sections lie on a warm darkroom bench. The hero is framed as a glass plate: a bench border, edge printing ("RA · Night plate 01", "Thin disk, traced", "▸ 01") and a five by five grid of reseau crosses over the sky. Every plate on the page carries crosses too (small ones on the posts). Pointing at a plate shows a loupe that magnifies what is under it 2.5 times. The crew card hangs by a clip from a drying line pegged across the profile; it swings when the pointer brushes past, can be dragged and let go, and a tap nudges it. Titles in the serif's italic; labels in the edge printing's amber; masking tape instead of hazard tape.

What all three keep: the hero's black hole, its lens and the switch's morph; the footer's dial and lit grid; the side panel and fast travel. A adds the grid to the hero's sky inside the same shader (one strength, `--lattice`, zero for the other drafts and by Day), B adds the reticle over it, C the frame and crosses.

Recommendation: A. It is the one idea that runs through the whole page: the hero's gravity bends the same grid that the sections stand on, and below the hero a visitor can make their own black hole and watch it evaporate. It stays clean and NASA-like, adds no new colour, and the bent grid around the hole is the strongest image of the three. B is the pick if the site should feel like a terminal first; C is the most unusual but the least space-like.

Weak spots, honestly:
- All: switching modes now changes the layout below the hero, because Night's sections no longer match Day's. The switch was built as one composition that only recolours; with any draft, the title rows appear or go at the switch. Making Day match would change Day and needs the owner's go. It also costs time: on the throttled phone profile, `npm run perf` measured the switch at 184 to 224 ms with a draft (A twice, B and C once each) against 136 to 200 ms for today's Night (twice), so the 200 ms budget is now missed about half the time. The pick's build-out should win this back, for example by letting the browser skip laying out sections that are off screen.
- A: one more WebGL context (three with the hero and the footer). Holding to collapse is a mouse act; on touch a press drops a mass where the finger lands, but a hold was not tried on a real phone and may meet the browser's long-press. The grid is faint by design (`--a-line`), so on a dim screen it can vanish.
- B: the strip covers the bottom 48 px of every screen (the page has room to scroll past it, and focus never lands under it). A command line is something many visitors will never type into; the reticle and lamps carry the look without it. Mono capitals for every name make long names wide.
- C: the warm bench ground and the hero's cool near-black are two grounds where today there is one. The loupe needs a mouse. The swinging card is a toy and risks the cute feel the owner has rejected before.

Checks: `npm run check` (0 errors), `build`, `contrast` (14 pass; the drafts' own pairs, from bench and panel grounds to edge print on the bench and ink on masking tape, computed separately: all pass AA, the lowest 6.5:1). `audit` with each draft (`NIGHT=now|a|b|c npm run audit`): no problems. The audit now hides review-only tools (`data-review`, the picker) and, in its pixel check, fixed bars that are not the text's own container: a full-page capture pins a fixed bar where it sits at scroll 0, over text that only passes under it. `perf` with each draft (`NIGHT=` as for the audit): every budget met except the switch latency above; JS 16.6 KB gzipped today, 18.5 to 19.3 KB with a draft. Played with real input (Edge, headful) at 1440, 768 and 390: A's mass, hold, collapse and evaporation; B's whoami and travel to Profile; C's loupe on the lead plate and the card's swing. Full pages at three widths for each draft. No console errors.

Fixed on the way: splitting the h2 titles into spans changed Day's text rendering by a few pixels, so the h2 stayed whole and the title row became its own element. C's swing wrote the card's transform by Day too and would have undone Day's tilt; it now writes only by Night. A's hint sat on the collapsed hole; it now steps out by the hole's size. C's drying line ran across the profile sheet and doubled its top rule; it now ends at the sheet between two pegs. The console is now a landmark, its command line shows the site's focus ring, and its transcript folds away when the command line loses focus.

## Night remaster, round 2 (2026-12-09)
Owner on round 1: "I like Flight director but not the colors, there are inconsistencies in the website, I also noticed an error in the light mode." So A and C are deleted: a.ts, c.ts, lattice.ts, a.css, c.css and their tokens, and the grid in the hero's shader. scene.ts is back to the shipped shader plus one line that reports where the hole is, for B's brackets. Flight director now comes in three colourways, picked with `?night=now|white|red|grey` or the picker (Night only, default white). Not pushed.

The light mode error: switching from Night to Day with B or C showed the name twice in the hero, a ghost just below it. Both gave the hero more bottom padding by Night (B to clear its console strip), so by Night the name sat 48 px higher. The switch moved the name back, but the scene draws it from the layout it measured, so the old copy stayed. Fixed at the root: the hero is laid out the same in both modes, and the console waits below the fold until the hero has scrolled clear of it (or something in it takes focus), then docks. A scripted check confirms the name's box is the same in Night and Day for every colourway at 1440, 768 and 390; with the old B it moved by 48 px. Docking first used a visibility observer, which never fires when one fast scroll carries the hero's foot from below the screen to above it; it now checks once a frame while scrolling.

Inconsistencies fixed in B:
- Colour. Amber was on almost everything: readouts, the boxed numbers, the plates' codes and corners, the send button, the tape, the tag. Now one rule: the signal colour only on what is live (the elapsed-time clock, the prompt and caret, a lit lamp, the tracking brackets, status dots, the footer's trail and the dial's pointer). Readouts are in the text colour, labels muted, boxes and plate corners in the strong rule. The hazard tape and the Remove before flight tag are warnings, not signals, so they are printed in the text colour.
- Type. Three faces mixed with no rule: mission names in the mono, the card's name in the serif, the footer's links and every readout in the sans. Now the mono is for the system (section titles; the names of missions, entries, trays and games; labels; readouts; the footer's links), the serif for the owner's own voice (the name in the hero, the footer and the crew card; the lead lines), the sans for reading.
- Alignment. The strip's text sat on the page margin, 26 px right of the columns at 1440. The strip and its transcript now sit on the page's own grid, under the side rail.

The colourways. Only roles change (the accent, the hero's accent and the bloom; grey also the grounds and rules), so every component follows:
- White phosphor: signal `--bw-signal` oklch(0.97 0.008 250), after the Apollo control room's black-and-white screens. Monochrome; the black hole's gold is the only colour on the page.
- Red light: signal `--br-signal` oklch(0.64 0.2 27), the dim red that observers and cockpits use at night to keep their eyes dark-adapted.
- Console grey: the sections on the consoles' painted grey (`--bg-ground` oklch(0.215 0.005 255)), panels a step lighter, the strip a step darker, and green GO lamps (`--bg-signal` oklch(0.8 0.13 152)). The hero and the footer keep the black of space, so the page reads as a console between two skies.
In all three the black hole keeps its gold (the scene reads its own primitives), and the footer's dial and lit grid stay; the grid's light and the dial's pointer take the signal colour.

Recommendation: White phosphor. It is the closest to the brief (modern, clean, NASA, terminal-like) and the most restrained: with no other colour on the page, the gold of the black hole is the one thing that glows, and the console reads as an instrument rather than a theme. Red is the most atmospheric but red in an interface reads as an alarm: the In development dot and every lit lamp look like faults. Grey is the most like a real control room, but its green sits close to the terminal-green cliché, and the page then has two grounds.

Weak spots, honestly:
- All: switching modes still changes the layout below the hero (the title rows come and go). See the perf numbers below.
- The console is no longer on the first screen; visitors meet it once they scroll past the hero. The `/` key brings it up anywhere.
- White: a lit lamp is white on black, so the lamps carry less signal than in red or grey.
- Red and grey: as above, alarm red and terminal green.

Checks: `npm run check` (0 errors), `build`, `contrast` (14 pass) and the 24 colourway pairs computed separately (all pass AA; text 5.29:1 at the lowest, red on the panels; borders 3.39:1, grey's strong rule on its panels). `audit` with `NIGHT=now|white|red|grey`: no problems. Day still shots at three widths on home and specimen with each colourway: identical to before the drafts (the same 3 px of raster noise on the specimen at 1440). `perf` on the throttled phone, two runs each: the switch took 176 to 312 ms with White phosphor (over the 200 ms budget in three of four switches) against 144 to 192 ms for today's Night (one run also logged a 1.4 s switch, which says this machine was busy); every other budget is met, JS 18.3 KB gzipped against today's 15.8. The cost is the title rows laid out at the switch; the build-out has to win it back. Played in the browser pane: Night to Day and back with White phosphor, no ghost; a fast scroll docks the console in Red light. Scripted at 1440: whoami and travel to Profile in each colourway; full pages at 1440 for all three, at 768 and 390 for White phosphor, at 390 for Console grey. No console errors.

## Night remaster, round 3: graphite and blue (2026-12-09)
Owner on round 2: "I want a mix of console grey and white phosphor, but darker grey, like not pure black, then no green, I prefer blue but not AI-slop blue. Identify which area's colors are best suited for which." So White phosphor, Red light and Console grey are replaced by one colourway, graphite, with three blues to choose from: `?night=now|cyanotype|limb|star` or the picker (Night only, default cyanotype). Not pushed.

Colour by area:

| Area | Colour | Why |
| --- | --- | --- |
| The sky: hero and footer | The night's blue-black, unchanged | The black hole's lens and the stars need a dark sky; a grey one would wash the ring out. It also frames the console between two skies. |
| The black hole, and the name it lights | Its gold, and ivory | The only warm colours on the page, and both come from the one light source. Left alone (the scene reads its own primitives). |
| The console: every section and the rail | Graphite, oklch(0.18 0.004 255) | "Darker grey, not pure black": between Console grey's 0.215 and the night's 0.135. Neutral, a little cool. |
| Raised parts: plates, crew card, skill cards | Graphite a step up, 0.215 (Console grey's old ground) | Panels set on the console. |
| The command strip and its transcript | Graphite a step down, 0.15 | Set into the console, like a bezel. |
| Titles, readouts, reading text on the console | White phosphor, oklch(0.94 0.006 250) | White phosphor's part of the mix: what the console shows. Cool, to sit on the cool grey; the warm ivory would look yellowed on it. |
| Labels | A cool grey, oklch(0.72 0.01 250) | Quieter than the readouts, 7:1 or better on every grey. |
| What is live, console and sky alike | The blue | The clock, the prompt and caret, lit lamps, the rail's current section, status dots, the tracking brackets, focus rings, the footer's light and dial pointer. One rule from round 2, kept. |
| Warnings: hazard tape, Remove before flight tag | White phosphor | Warnings are not live signals. |

The blues. None is the interface default (the saturated mid blue of oklch(0.62 0.21 260), on buttons and gradients everywhere): all three are light and low in chroma (0.045 to 0.09 against 0.21), used flat, never in a gradient, the bloom kept faint.
- Cyanotype, oklch(0.78 0.075 257): Day's own prussian blue (hue 257), lifted to read on graphite. The two modes then share one blue: Day prints in it, Night signals in it.
- Earth limb, oklch(0.77 0.09 232): the thin blue line of the atmosphere in photographs from orbit. Cooler and the most saturated of the three.
- Blue star, oklch(0.87 0.045 245): the colour of a hot blue-white star. The quietest, nearly White phosphor.

Recommendation: Cyanotype. It is the only blue with a reason inside the site (Day is the cyanotype), so the switch between modes keeps one colour; it is soft enough not to read as a tech-product blue. Earth limb leans cyan, which is a step toward the generic "tech" look; Blue star is so close to white that the live things barely separate from the readouts.

Weak spots, honestly:
- Two whites: ivory in the sky (the hero's name is drawn by the scene in the night's ivory), phosphor white on the console. Deliberate (warm light from the black hole, cool light from screens), and the edge is the hero's foot, but it is a difference a careful eye will see. If it reads as a mismatch, the console can take the ivory too.
- At rest there is little blue on screen: the rule keeps it to live things. Most of it shows once the console docks and the visitor moves.
- The mode switch cost from round 2 is unchanged (the title rows); colour only changed here, so perf was not run again.

Checks: `npm run check` (0 errors), `build`, `contrast` (14 pass) and every graphite pair computed separately (text 14.7:1 or better, labels 7.07:1 or better, blues 7:1 or better on every grey and on the sky, strong rules 3.18:1 or better). `audit` with `NIGHT=now|cyanotype|limb|star`: no problems. The name's box identical in Night and Day for each blue at 1440, 768 and 390. Day still shots at three widths on home and specimen: identical to before the drafts (the same 3 px of raster noise). Shots at 1440 for each blue (hero, contents with whoami, travel to Profile), full page at 390 for Cyanotype. No console errors.

## Night remaster, built (2026-12-09)
Owner on round 3: "I like the light mode blue", the Cyanotype blue (Day's own prussian, lifted). Flight director in graphite with that blue is now the Night, on every page; today's Night, the other blues and the picker are gone. Not pushed.

What changed in the build-out:
- The palette moved into the night primitives and roles in tokens.css, so the specimen's colour table and `npm run contrast` read what ships. The sky keeps `--night-ground`, `--night-text`, `--night-muted` and the ring's `--night-accent` (the scene's). The console: `--night-console` (graphite 0.18), `--night-panel` (0.215), `--night-bar` (0.15, a new role `--c-bar` for the strip), `--night-phosphor` (text), `--night-label`, `--night-rule`, `--night-rule-strong`, `--night-signal` (the blue, now `--c-accent` and `--c-hero-accent`). `--night-surface` is gone; the old rules' values are replaced. The contrast check now covers 24 pairs, every Night pairing the console uses (lowest: text 14.7:1, labels 7.07:1, the blue 8.76:1, strong rules 3.18:1 on panels).
- Files got lasting names: src/styles/night/console.css and titles.css, src/scripts/night/console.ts; class and token prefix `fd-` (Flight director) instead of the draft letter `b-`. The `?night=` switch, its saved choice and the audit and perf scripts' NIGHT setting are removed.
- The specimen page describes Night as a console, and its Night column shows the new values. This is the one change visible by Day (text on that reference page only); every other Day pixel is as before.

The mode switch, optimised. Round 1 measured the cost: Night sets the sections differently from Day, so a switch relays out the whole page, 70 to 90 ms on the throttled phone on top of the colour change, and the switch went from 136 to 200 ms (before the remaster) to 176 to 312 ms. The fix keeps Day exactly as it was: the sections' layout keys on a second attribute, `data-layout`, which the inline script sets with the mode at load and `setMode` updates one frame after a switch (src/scripts/mode.ts), after the frame that paints it. The tap now answers with the colours and the hero's morph first; the relayout lands a frame later. A rapid double toggle settles on the last mode. Measured with a CDP profile of the switch's first frames (six runs each way, throttled phone): to Day median 168 ms (was about 250), to Night median 196 ms (was about 260). The work is moved, not removed: the relayout still costs a long frame at the start of the morph, as before. Removing it would take `content-visibility` on the sections (a Day change, and it fights in-page travel) or one layout in both modes (title rows by Day too), both the owner's call.

`npm run perf`, A/B against round 3's build on the same machine (`PERF_DIST`, new, points perf at another build), two runs each, alternating. The switch on the throttled phone: to Day 184 ms against 280 and 344, to Night 296 ms against 336 and 352 (perf takes one tap, so it reads higher than the profile's medians). Night still often misses the 200 ms budget going to Night: what is left is the colour change restyling the whole page, the same cost the switch had before the remaster (136 to 200 ms). Night's LCP on the phone, 2.1 and 2.3 s against round 3's 2.3 and 2.9 s: no change from this build-out, but it sits near the 2.5 s budget and misses whenever the machine is busy (3.1 to 3.8 s while the browser pane drew the black hole). One run of each build had 1.2 s outliers from the machine, discarded. JS 18.3 KB gzipped (budget 170).

Checks: `npm run check` (0 errors), `build`, `contrast` (24 pass), `audit` (no problems), the name's box identical in Night and Day at 1440, 768 and 390, Day still shots at three widths on home identical to before the drafts (the specimen differs only in the text above). Played in the browser pane: a switch mid-page, a rapid double toggle, no stuck state, no console errors.

## Rejected
| What | Why |
|---|---|
| Rev 01 palette: near-black + international orange | Owner: "not my tempo". Picked by feel, not derived. |
| Rev 02 palette: navy + cobalt #2F5BFF | Owner: vibe-coded. It is the default "tech blue", close to the generic blue-purple failure mode. |
| Heavily rounded radio (44px shell, pill keys) | Reads as toy/app UI. Aerospace hardware is machined: small radii, chamfers, panel lines. |
| Geist as primary face | It is the create-next-app default. |
| Direction B, Event Horizon | Not picked. Its source image was not the owner's painting. |
| TypeScript 7.0.2 | Outside @astrojs/check's peer range. |
| Tailwind | Values would live in markup. One tokens file is easier to audit. |
| Crop marks on the cover | Beside the title block they read as rendering glitches. Kept on image plates only. |
| Masthead meta line (Doc, Rev) | Repeated the title block a screen lower. |
| Hardware navigation: graphite radio faceplate, scroll tuner, orbit map (design/nav-mockup/) | Owner: does not look appealing or any better; wanted a proper navigation bar. |
| 125% width on tag lettering | Did not fit a narrow tag. Condensed is what real streamers use. |
| Red at L 0.58, then 0.56 | Failed 4.5:1 as text on paper (0.58), then on sheet (0.56). |
| Day name in Archivo 125, uppercase (option B) | Owner picked the serif. B was louder on phones but read as a generic tech hero, left the print empty at 768, and broke the shared display face with Night. |
| Three modes, three compositions (Night lens, Day print, Low data orbit) | Owner: switching felt like three websites. Name face and position, ground, accent and effect all changed at once, and the switch hard-cut and reloaded the effect. Replaced by one scene, two lights. |
| Live Orbit and a Low data look | Owner dropped it. Low data is now the same design drawn on demand, not a third style. |
| RBF tag in the Day hero | Day only, so it broke one composition. Moves to Transmit. |
| Yellow and black construction tape | Two colours outside the palette and a dated web cliche. Built in accent and ground instead. |
| Crop marks outside figure plates | Two plates side by side put both sets of marks in one 24px gutter; they read as clutter and touched the text beside them. |
| Staggered, unequal mission pair | Missed alignment by 26px instead of reading as a stagger, and the unequal widths ranked projects the owner never ranked. |
| Direction A as built (light whiteprint) | Owner, after Phase 2: doesn't match their vibe, too basic, not creative enough. Prefers a dark site. Flat print with no imagery, depth or motion read as a tidy document, not a creative portfolio. |
| Horizon footer (draft B): the hero's name across the page, rising over a horizon as the end scrolls in | Owner: too plain and simple; scroll-tied motion reads as "static interactive". |
| Footer round 2: A, a back cover gravity pulls apart; C, an orbit you throw on the figure plate | Owner: "still look too basic"; wanted the reference sites really used, not lessons taken from them. |
| Footer round 3: D (the lit grid with the restated line and one big button) and E (the rolling dial on the page ground) | Owner picked F, which has both. |
| The dial lighting a track along the floor as it rolls (footer F) | Owner: remove it. |
| Night seams A Dusk (still blends) and C One ground (graphite everywhere, the night pooled round the hole) | Owner picked B, Handover. A lifted the hero's lower third at rest; C gave up the hero's deep night. |

## Lab bench mockups (2026-12-20)

Owner: "first let's differentiate what goes in work and lab", with a reference they like (a canvas of personal pieces you drag about to find), "I would like to try this in my own style and creative portrayal", and, on the arm's role, "I want to see all three concepts as a mockup design, or what would you recommend?". Content: "Design with placeholders". References: "We'll discover our own".

- **Work and Lab.** Work holds the serious projects (Thwip, Abante Minds, ORBIT) for people judging what the owner can do: scanned in seconds, every fact on the page. Lab holds the play (web games, creative posts, Claude skills, the logbook) for anyone curious: wandered and found. The drag-about canvas fits Lab, not Work.
- **Lab as a bench** (/drafts/lab/, components/drafts/Bench.astro, scripts/drafts/bench.ts, bench-ink.ts). A workbench seen from above, a cutting mat bigger than the window, dragged about with a glide when let go. The pieces lie on it as things, in the arm's ink: a game a cartridge, a post a print taped down, a skill a tag on a string, the logbook a clipped stack of notes. A plate at the middle says what to do. Lab's own arm is an overhead gantry: rails down the sides, a bridge across, a carriage along it, a head on a short arm with two jaws.
- **Two roles to pick from** (the third, "decide per section", is these two again): A, it fetches: pick a piece and the gantry runs over it, lowers, grips it by its top edge, lifts it and carries it to the reading place, where the reader slides out from under it; Put it back, Esc or a click on the bench and it carries it home. B, it follows: the head trails the pointer (or the piece tabbed to) with a lamp on the mat, and a piece picked rises and slides to the reading place on its own. My pick: A for Lab, where the arm is the fun.
- **Work as a list with a helper** (/drafts/work/, components/drafts/WorkRail.astro). Every project's facts in plain rows; a carriage on a rail down the list's left edge runs to the row pointed at or tabbed to and taps its number with its rod. Take it away and the list loses nothing.
- Every piece is a button in reading order, so the keyboard (Tab brings each into view; the arrows pan the bench) and screen readers get the list without dragging. axe clean on both, both roles, reading and not, at 1440 and 390. Still mode and reduced motion: everything goes where it is going at once.
- Open: on a phone the bench takes touch for dragging, so the page scrolls by the parts above and below it.

## Lab bench, full screen (2026-12-20)

Owner, after the gantry mockups: "let's focus on the lab for now, let's make the entire page be scrollable except the navbar just like carolyn lee's, I also don't want the arm to be all over the place. create three different arm designs that aren't the same concept." Answers: moving "Drag and wheel", the arm "One spot on screen", concepts "Pick-and-place arm, Scissor arm from the bar, Magnifier arm", the title "On the bench".

- **The bench is the screen** (/drafts/lab/). Under the bar, Lab is a cutting mat bigger than the screen; drag it (with a glide), or the wheel and the trackpad move it every way; the arrow keys too, and Tab brings each piece into view. The page itself never scrolls. "Lab", the intro and the how-to line are set large in the middle of the mat, where you start; the name and the build date are stamped in its far corner. The gantry is gone.
- **The arm stays put.** Each is mounted at one spot on the screen and reaches only its own length; the bench slides under it to bring a piece in reach. Switched by the draft bar (src/scripts/drafts/arms.ts):
  1. **Pick-and-place**: a flat two-joint arm on a turntable at the screen's foot, folded low along it at rest. It swings out, takes the piece on a suction cup, and a reading tray slides in from the side; it sets the piece on the tray, beside its words, and folds away. Put back, and it lifts it off, the tray slides away, and it lays the piece back where it was.
  2. **Scissor arm**: hung from a bracket under the bar. It swings on its pivot and stretches down to the piece, pinches its top edge, and pulls it up toward you, the piece growing as it comes; the words open beside it.
  3. **Magnifier**: a jointed arm from the screen's right edge holding a lens. Take hold of its rim to move it about; what is under the glass shows larger (a second copy of the bench, scaled, seen through a round hole). Pick a piece and the lens goes to it and focuses; you read it through the glass where it lies, the words on the other side.
- Checked headless at 1440 and 390, each arm: axe clean resting and reading; pick, read and Esc back, focus to the heading and back to the piece; the wheel moves the mat and never the page.

## Out-of-view arm drafts, and a blue bench (2026-12-20)

Owner, after the three bench arms: "I don't like the arm designs, I think it would be much preferable if I just navigated myself. Keep the push buttons for Work, Lab, About, and kill switch, and let's have an out-of-view robot arm be the one to click it, where it only comes out when we click the button." Also: "I also wonder if we can have the blue print be actually blue, similar to the shade of the old day hero, make it a toggle so I can judge the difference." Answers: three drafts "Up from below, In from the side, Folded in the bar"; it works "Away from home" (on home the hero's arm keeps pressing the switches); a click on a piece: "decide later. let's make it like carolyn lee's for now where nothing happens"; blue: "The Lab bench only".

- **The bench has no arm** (/drafts/lab/). You move about it yourself; the pieces only lie there. The pick-and-place, scissor and magnifier arms are gone, with the reader.
- **The bar keeps its switches** away from home: the same push buttons hang under it as under the hero's header, Kill behind its guard (Strip.astro's `hw`, used only by the draft for now).
- **An arm out of view presses them** (src/scripts/drafts/reach.ts). A twin of the hero's arm, drawn by the hero's own ink, with its hoses. It waits out of sight and comes out only on a click: it lines its claw up under the switch, pointing up, the rod slides out and pushes the button in, and it goes back. Kill takes three visits, as on the hero: nudge the guard aside, press the button, knock the guard back down. The keyboard and still mode work the switches at once, with no arm. Three mounts, switched by the draft bar:
  1. **From below**: under the screen's foot; it reaches all the way up with a long rod and drops back.
  2. **From the side**: off the right edge, not the left as first described: from the left it could not reach Kill on a wide screen. It swings in under the bar and back out.
  3. **In the bar**: a small arm folded flat behind the bar; out of sight it slides along to the switch, unfolds down past the bar's edge, curls up under the button, pushes it and folds back in.
- **Blue** (draft bar: Bench, Black or Blue): only the bench turns blue, the old Day print's blue (oklch 0.323 0.087 257) with its paper white for lines and words; the bar stays black. On blue the arm's body covers in the blue, as the hero's covers in black.
- On this draft page the buttons do not leave the page: a section's lamp lights where it would go, and Lab's comes back on.
- Checked headless at 1440 and 390, each arm, black and blue: Work pressed, Kill's guard opened; axe clean; no errors; the page never scrolls.

### Side arm designs (2026-12-20)

Owner: "from the side, but it feels too fast. make it feel realistic, a robot arm can't move that fast. Also for the blue mat, keep the blue inside the grid box, everything outside should be black/dark. I also want a different design for the arm, that's what I meant, make 3 to choose from." Answers: designs "Industrial six-axis, Hydraulic boom, Slim cable-driven"; "Side arm only" (the hero's arm stays as it is); "Real servo pace".

- **From the side only**: the below and in-the-bar mounts are dropped. The shoulder waits just past the right edge.
- **Real servo pace**: about 1.8 s coming out and 1.5 s going back. Each joint eases out of rest and into its stop, and the joints move one after another: shoulder, elbow, then wrist coming out; wrist first going back. On arriving it settles with a small shake that dies away. Then the rod slides out over about half a second, holds, and slides back.
- **Three machines** (src/scripts/drafts/arm-designs.ts), drawn in the site's pen hand, each part drawn once and moved, so the lines hold still:
  1. **Industrial**: a factory six-axis robot: round cast housings with bolt rings, a tapered upper arm with its motor pod, a motor can behind the elbow, a ribbed forearm, a wrist that rolls, a flange and a plunger.
  2. **Hydraulic**: an excavator's bent boom and straight stick, each driven by a ram that lengthens and shortens as it moves, hoses along the boom, a small ram for the tool.
  3. **Cable**: a light lab arm: thin tubes, a spoked pulley at each joint, and the cables running pulley to pulley.
- **Blue only on the mat**: the blue fills the mat's own box; past its edge the bench stays dark.
- Checked headless at 1440 and 390, each design: Work pressed, Kill's guard opened; axe clean; no errors; the page never scrolls.

### Industrial and hydraulic mixed (2026-12-20)

Owner: "keep blue, and a mix of industrial and hydralic, make 2 drafts of the arm thats a mix of both."

- **Blue is the mat's ground** on the draft; the black and blue toggle is gone. The arm stays the site's dark, a machine over the blueprint.
- **Two mixes** replace the three designs (src/scripts/drafts/arm-designs.ts), same side mount and servo pace:
  1. **Cast, rams**: the industrial robot's body, a tapered casting and bolted housings, moved by hydraulic rams instead of motors: one lifts the upper arm from below the shoulder, one runs over it to a heel behind the elbow, with their lines clipped along the casting. The industrial wrist and plunger.
  2. **Boom, servos**: the excavator's bent boom and straight stick, on the industrial robot's joints: a bolted servo housing and motor pod at the shoulder, a servo with its motor can at the elbow, a ribbed sleeve, the rolling wrist and plunger. One ram stays, lifting the boom.
- Checked headless at 1440 and 390, each mix on blue: Work pressed, Kill's guard opened; axe clean; no errors.
- **Picked: Cast, rams.** Owner: "Cast, rams but arm is still a bit visible". Folded, the lifting ram is at its longest and its barrel overshot its pin, about 40 px into the screen. Now the mount measures the folded arm and moves the shoulder out past the edge until nothing shows (checked at 390 to 1920 wide: every part at least 4 px past the edge).

## Work drafts, and Work's arm (2026-12-20)

Owner: "Start on Work". Answers: the layout "make it technical, like Andrej Karpathy's or other creative technical portfolios. The design isn't a priority, structure and organization matters."; the arm "I want another robotic arm for work, designed differently, coming from the nav bar. its not a mini arm, its the same size as the others."; ground "Dark"; drafts "2 for options". Then: the arm "Replaces the side arm on Work"; machines "Maybe something similar to the hero robot arm, but not a 1 on 1 copy" and "Telescoping column"; structures "Index + write-up".

- **/drafts/work/**, on the site's dark, with a draft bar that switches the arm and the layout apart, so either arm can be judged with either layout. The rail and carriage draft (WorkRail) is gone.
- **Index** (components/drafts/WorkIndex.astro): a listing, one line per project in columns (number, name, status, role, stack, year; on a phone number, name, status). A line opens in place (native disclosure) into its record: the one-liner, the outcome, a screenshot slot, the links; on a phone also the columns it had no room for.
- **Write-up** (components/drafts/WorkPosts.astro): each project an entry, everything open: a screenshot slot beside a metadata line (number, year, status), the name, the one-liner, role, stack and outcome, and the links.
- **The screenshot slot** (components/drafts/Shot.astro): a pen-drawn frame with a cross through it, the way a drawing marks a space for a picture, until the owner sends screenshots.
- **Work's arm presses the bar's switches** on Work, in place of the side arm, at the same servo pace. Both hang folded up out of sight in the bar and come out of its foot:
  1. **Jointed** (src/scripts/drafts/jointed.ts, the 'ink' design in arm-designs.ts): a cousin of the hero's arm: its round housings with face rings, bolts and hatched hubs, a tapered upper arm with a banded hose arched over it, a forearm with a neck, a labelled sleeve and a knurled cuff, and a plunger where the hero has its claw. Its shoulder is in the bar halfway along the switches; it swings down into the page and comes back up under the switch.
  2. **Mast** (src/scripts/drafts/mast.ts): a trolley runs along a track hidden in the bar to stand beside the switch; five boxy stages slide out of each other one after another, a coiled cable stretching beside them; at the foot a wrist swings a link out level and curls the plunger up under the switch. Going back it folds and draws the stages back up, the innermost first.
- **How**: the press logic (src/scripts/drafts/reach.ts) now drives any machine (src/scripts/drafts/motion.ts: out, rod, back). The Lab's side arm is the same jointed machine mounted at the side.
- Checked headless at 1440 and 390, each arm with each layout: axe clean; About pressed and Kill's guard opened; Work's lamp back on; no errors; parked, nothing shows under the bar.

### Work, centered; the jointed arm's one way out; fonts to try (2026-12-20)

Owner: "make the jointed consistently come out of the same place, find a workaround in reaching the buttons. for the layout, reference Andrej Karpathy's layout, his feels more centered and direct, no design. I want a similar feel with minimal design. Can we also look at possible fonts to use because the default font we are using is not my vibe". Fonts to try: "Space Grotesk + Space Mono", "All monospace (JetBrains Mono)"; packages: "Yes, add them".

- **One way out.** Up in the bar the jointed arm hangs folded on a post over one spot, halfway along the switches. A press: the post lowers it straight down out of the bar's foot (0.76 s), always there; only then does it unfold and reach the switch (1.25 s), settle and push. Going back it folds (1 s) and the post draws it back up (0.68 s). Its size is set so it reaches every switch from that spot.
- **Work, centered** (components/drafts/WorkDirect.astro), in place of the index and the write-up: the reference's structure in the site's own words: one narrow column in the middle (42rem), the heading, a count, a rule; each project a few plain lines: the year and its state in mono, the name (a link once there is a repository), a picture slot half as tall as it is wide, what it is, role, stack and outcome as sentences, then its links inline, lowercase, separated by a dot. No boxes, no columns, nothing to open.
- **Fonts to try**, switched on the draft bar, the whole page with the bar: the site's (Archivo, Fragment Mono), Space (Space Grotesk, Space Mono), Mono (JetBrains Mono for everything). Added as pinned, self-hosted packages (@fontsource-variable/space-grotesk, @fontsource/space-mono, @fontsource-variable/jetbrains-mono 5.3.1, OFL-1.1), loaded on this draft only; the ones not picked are removed.
- Checked headless at 1440 and 390, each arm with each font: axe clean, About pressed, Kill's guard opened, no errors, nothing shows parked. The Lab's side arm, on the same code, still passes.

### Picked: the jointed arm, and Space for the whole site (2026-12-20)

Owner: "Jointed, Space".

- **Work** (/drafts/work/) is settled: the centered column, its switches pressed by the jointed arm let down out of the bar at one spot. The draft bar and the mast (src/scripts/drafts/mast.ts) are gone.
- **The site's type is Space Grotesk** for everything you read **and Space Mono** for labels and numbers, on every page (tokens.css --font-sans and --font-mono; layouts/Base.astro loads them and preloads Space Grotesk's Latin file). Archivo, Fragment Mono and the trial JetBrains Mono are uninstalled. The weights stay as they were (500 display, 600 strong), inside Space Grotesk's 300 to 700.
- Checked: check, build, audit, perf and contrast pass; home, Work, Lab, the 404 and the specimen at 1440 and 390 load only the two Space faces, none scrolls sideways, no errors; the Work and Lab arms still press and open Kill.

### Work and the Lab, live (2026-12-20)

Owner: "push both lab and work to main", replacing the live Work and Lab views behind the blast door.

- **Work** (components/Work.astro) is the centered column; **the Lab** (components/Lab.astro, src/scripts/bench) is the full-screen blue bench, the mat's blue in tokens.css (--print-*). Both are views of the home page as before; the Lab view never scrolls the page.
- **The bar hangs its hardware on those two views only** (StripBar `hw`): the section buttons and Kill's guarded button. Each view has its own arm out of view (src/scripts/reach): Work's the jointed ink arm let down out of the bar, the Lab's the cast arm on rams from off the right edge. A click has the arm press the switch; the lamp lights at the bottom of the stroke, and as the rod comes back the door shuts over the arm going back. On those views the bar no longer steps aside on a phone, so the hardware and the parked arm never show.
- **Kill** from either view: the arm nudges the bar's guard aside, then presses the armed button; it hands each step to the strip ('kill:reach'), which keeps the state, asks, and crashes. The bar's guard follows the state, whoever moved it. The restart comes back on the home view.
- The keyboard, still mode and reduced motion work the switches at once, as everywhere. The arms and the bench load while the page is idle, or at once on the way to either view (41 KB of JS at landing, gzipped).
- The draft pages (/drafts/work/, /drafts/lab/), the mast and the Lab's second arm (boom) are gone.

### The arms, one feel (2026-12-20)

Owner: "give the hero arm the same feel as the lab and work arms, optimize their movements, I also found an error in lab's arm where it doesn't actually press work. The arm from work also comes down too near the about button, can we have it come down in the middle between kill and about. I also want the lab arm to come out folded before unfolding, like the work arm."

- **The hero arm is a heavier, slower servo** (src/scripts/arm/rig.ts): joint speeds down a quarter (1.8, 2.4, 3.15, 5.25 rad/s, base to wrist), accelerations down by almost half (8, 11, 15, 25), the claw at 5 u/s at most, its straight glide at 4.2 u/s. Its give is damped less (0.32, was 0.5), so it stops with a small shake that dies away, like the other two. Work's lamp lights 1.5 s after a click on a desktop, 2.3 s on a phone.
- **The Lab's arm comes out folded.** It slides in from the right edge on a rail (0.76 s), stops just inside, then unfolds and reaches (1.25 s). Going back it folds first (1 s) and the rail draws it out (0.68 s). Work's arm keeps its post; both now run the same steps.
- **The Lab's arm presses Work.** Its size had a cap, so from outside the edge it stopped short of the leftmost switch. It now unfolds from inside the edge and is sized by its reach from there.
- **Work's arm comes down halfway between About and Kill**, measured from the two switches at every width.
- Checked headless at 1440, 1024, 768 and 390: every switch pressed to the bottom of its stroke from Work and the Lab; Kill nudged open, asked and refused from the Lab; the hero's Work and Kill at 1440, 1024 and 390; reduced motion; no errors.

### The arms, on the page and joint by joint (2026-12-22, not pushed)

Owner: "let's ensure the arm stays within the bounds of the page. not being cut, let's also add the mechanical/feeling rework to the hero arm"; for the hero, picked "Joint by joint" (same drawing).

- **What was cut.** The Lab's arm hung 90 px past the foot of a 1440x900 window (it had grown to reach Work); pressing Kill from the Lab bent its elbow off the right edge; the hero's claw ran 23 px past a phone's right edge.
- **The side arms** (reach/jointed.ts): never bigger than the window lets them hang (150 px a unit at most); an arm kept small runs further in along its rail instead. For each switch it weighs how far the rod slides against where the elbow goes: the whole elbow on the page and under the switches first, then the rod about 0.7u out, then the lower elbow.
- **The hero arm keeps off the page's right edge** as it does off the wall, the bench and the hardware (rig.ts EDGE).
- **Joint by joint** (rig.ts LAG): on a long move each joint follows its target a little behind the one before it (0, 0.09, 0.2, 0.3 s, base to wrist), so the base sets off first and the wrist last; the lag runs out as the claw comes in, so it still lands exactly. The joints give a little more when they stop.
- **A fault found on the way.** At 1440x900 the map of where the claw can go was split by a wide gap, though the arm can reach there: the solver got stuck with the elbow up against the hanging switches. Crossing it, the arm went right round underneath. Where the solver sticks, the posture is now worked out directly, and a few passes even out the seams. Off a straight line, on average: 0.28u before, 0.12u now; the worst 1.20u, now 0.39u.
- Checked headless at 1440x900, 1366x650, 1024x768, 768x1024, 390x844 and 2560x1200: every press from Work and the Lab at full depth with every part on the page; the hero's Work and Kill; check, audit, contrast and perf pass; no errors.

### One pen, short trips, a calmer door (2026-12-22, not pushed)

After a council of five AI reviewers (stills only; averages: creative 8.8, technical 8.2, consistent 6.4, detail 6.2, navigation 5.2), the owner said "Do all six". About is untouched.

- **One pen** (src/scripts/pen.ts). The hero arm's stroke (pressure, taper, a slight wobble, heavier away from a light at the top left) now draws the hanging buttons, Kill's guard, both side arms and the door. The older hand that draws every line twice (rough.ts) stays only for things on paper: the Lab's pieces, the Say hello stamp, a missing screenshot.
- **Buttons**: a collar, a stem with three ribs and a broad flat cap, so they read as something to push.
- **Short trips** (src/scripts/trips.ts). In a visit, each arm plays in full the first time it presses, and the door plays in full once. After that a trip takes about 1.1 s (the new view shows at 0.6 s): on Work and the Lab the button goes in under the click with the arm out of sight; on Home the arm still presses while the door shuts (1.3 s). A second click hurries whatever is playing; a click on another section changes the destination. Kill always plays every step.
- **The door**: the slanted seam, one hazard stripe a side, panel outlines, four bolts a leaf. Vents, plates, arrows and inner hatching are gone. The drawing is 45 KB at 1440 (was 191) and 34 KB at 390 (was 120). It ran at 60 fps before and after, so the gain is calm and weight, not frame rate.
- **The Lab's arm keeps off the title**: it weighs its limbs, tool, rod and rail against each line of the title, picks which joint sets off first and which way the elbow opens, and moves its carriage along the rail. At the press nothing covers the words at eight sizes (one sample point brushed at 2560x1080); on the way it brushes a few letters for some frames at some sizes.
- **Kill** keeps every part, in the secondary grey until pointed at, focused or armed.
- **A click while a side arm goes back** waits until it is home, then is done. Before, a quick second click on Kill was dropped.
- **Code**: the drafts pages, the old footer, unused arm tools, unused tokens and the unused Instrument Serif package are gone. rig.ts is split by job: pose.ts (joints, clearances, inverse kinematics), field.ts (the reach map), rod.ts (the way to a switch) and rig.ts (the machine); the simulator gives the same numbers before and after. src and scripts went from 14,240 to 12,086 non-blank lines (15% less). Half is not possible with every feature kept.
- Checked headless: check, build, contrast, audit, perf (LCP 956 ms on a slowed phone, CLS 0, 39.7 KB of script gzipped, 60 fps); every side-arm press at eight sizes; the hero's presses at 1440 and 390; trips by mouse, touch and keyboard, Back, hurrying and changing destination; the crash won, lost, left by Esc in the tear, the game and the repair, and in still mode. No errors.

## Heavy (2026-12-23, not pushed)

The owner, on the short trips: "it feels too fast, extremely fast. It doesn't feel like how I expect it to realistically feel. I also want a rework on the buttons and bring back the arms. The hero arm also feels too crammed in its space." Their answers: heavy machinery; about 6 seconds a trip, every trip; the arms shown every time; heavy push buttons, "for the entire site I want the visitors to feel the weight as the rod pushed the buttons"; the hero the whole screen's stage, the arm attached at the centre left, creative placement of the name (the giant name behind the arm among the tries); on scroll, the arm pulls the next part in.

- **Pace.** The short trips of 2026-12-22 are gone (trips.ts, `--trip-*`, the short door, the skip). From the click to the door open: 6.0 to 6.8 s, measured on every trip at 1440 and 390 and on three trips each at 1366 and 1920. The arm runs on frames, so a busy computer makes it slower (7.8 s was the worst, with four test pages at once). The logo's way home has no button and no arm: the door only, 2.8 s. The door rolls evenly, seats and shakes once.
- **Weight** (src/scripts/weight.ts), one for every arm and button: the rod meets the cap, the load comes on before anything moves, it goes in slowly, gives way near the end and drops home. The arm sags under the load (hero: its springs; Work and the Lab: GIVE in jointed.ts). Home, a thud goes through the bar and the view, and a phone that can, vibrates. The section you are in keeps its button down (BUTTON.latch).
- **Buttons.** A bolted housing, a thick spring that squeezes, a broad cap; nearly twice as wide as before. Kill's guard grew with it.
- **The hero.** No foot, no wall line: the arm is bolted to the screen's left edge, 49% down, the screen its stage and its floor. The unit is 0.104 of the width (0.135 upright, 0.19 on phones) or 1/5.2 of the height.
- **Layouts** (`?hero=`): `giant` (default), the name across the floor behind the arm; `stack`, two lines at the right; `sign`, a steel plate on two chains that swings when the claw, a click or a thud moves it. On a phone, giant and stack are the same. One goes in, the others are deleted, once the owner picks.
- **The haul** (Haul.astro, arm/haul.ts, Hoist in rig.ts). The hero is sticky for 130svh. A lug pokes out of the floor. On scroll the claw takes it and lifts a steel panel with the project that leads Work, at its own pace however fast the scroll, sagging under it; it locks at the top with a thud and the arm keeps hold. Scrolled back, it is let down. The whole lift is planned ahead (`lift` in pose.ts: the smoothest run of postures with the claw straight down) and the lug hangs where that run gets highest. The card rides up on the panel's edge. Reduced motion: the panel follows the scroll, no arm.
- **Checked.** Check, contrast, audit (0 problems), perf (LCP 1.5 s on a slow phone, 0.2 s desktop, CLS 0, 43.7 KB of script), nine sizes, Kill, the crash's seven ways through, the card, the keyboard, reduced motion. Known: at 844x390 the Lab's arm crosses part of the title while it presses Work.

## Texture, name, footer (2026-12-23, not pushed)

The owner: "make the arm bigger. replace the RON wordmark with the logo and use Ron wordmark for Ron in Ron Araneta ... my site feels too plain, give it texture, I also like their footer [thedesignsociety.fr] ... Araneta when hovered per letter it does the typing/glitch/multiple characters animation ... Improve 100x". Their answers: the letters drawn to match RON; "I like the old screen, but improve tenfold on it"; "my blue in big blocks but I want it as a toggle to compare"; the arm dominates the screen; heavy metal plates; suggested links and placeholders.

- **Layout picked.** They asked for changes to the giant name behind the arm, so it stays; stack and sign, and `?hero=`, are deleted.
- **The arm** (arm/unit.ts, parts.ts). A unit is 0.142 of the width (0.17 upright, 0.21 on phones) or 1/4.15 of the height: 203 px at 1440x900, was 150. Every part is thicker too. It rests with its claw off to the right, over the end of the name. On phones 0.21 is the most that still reaches Kill at 360, 375, 390 and 430. The claw goes at 3.7 u/s, so the bigger arm looks no faster.
- **The name** (lib/glyphs.ts, Letters.astro, scramble.ts). A, E and T are drawn in the wordmark's cut corners, so RON ARANETA is one lettering. Under the pointer or a finger, a letter of ARANETA runs through nine other cut shapes, slower each time, and settles; the word does it once after the intro. The header has the TA mark.

### Old screen

The first version moved: jumping grain, a band and a colour split at every thud, a dip in the light under load, a poor signal at Kill. The owner: "the texture is too jittery and glitchy. I prefer how the reference website did it." So now it is a still picture on the reference's own measures (Screen.astro, over the whole site): scan lines 1 px in 3 at 0.18, on whole device pixels; grain at 0.035; a glare at the top left; a soft dark rim. The colour fringe stays on the name alone, and never changes. One difference: the reference's grain shifts ten times a second, which shows as flicker on a ground this dark, so here it holds still.

### Blue blocks

The footer (and the hauled panel, when it is in) is in the crash screen's blue, by moving the semantic colours inside `.block` (base.css). Blue was picked on 2026-12-23; the black version and its preview switch are gone.

### Finale

The first footer, steel plates to throw on a rail over the name in stripes, is gone (see "Finale: the name lifts the page").

- **Checked, before the two changes above.** Check, contrast, audit (0 problems), perf (LCP 1.6 s on a slow phone, CLS 0, 48.5 KB of script, 47 to 58 fps with the arm following the pointer). Trips 5.2 to 6.5 s. All three buttons and Kill have a way to be pressed at 18 sizes, and are really pressed at up to seven. The crash's ways through; the haul; plates thrown and clicked at 1440 and 390; reduced motion. Known: at 844x390 only the bottom row of plates fits under the bar.

## Finale: the name lifts the page (2026-12-23, not pushed)

The owner, on the plates: "I also don't like the footer mainly because of the way it is designed, and that it feels static, basic, and when transitioning it doesn't feel smooth like premium 100k usd websites".

- **The idea.** The footer lies under the page and the page is a slab that rises off it. What lifts it is the name: ten letters as pistons, tops against the slab's edge, until they are out as far as they go; then the slab goes on without them and they sink to rest from left to right, in a valley open under the links. On Home they stand exactly under the hero's own letters.
- **The letters** (lib/pistons.ts). The wordmark's cut capitals at any height: only the uprights grow, at chosen cuts, so corners, bars and strokes keep their size.
- **To play with** (scripts/finale.ts). The letters by the pointer come up, or down, to meet it; a press drives one into the floor and it climbs back. Each is a mass on a spring (1.35 swings a second, 0.62 damped), tied to its neighbours. A finger works too. Nothing runs at rest.
- **The words** (Finale.astro). Say hello, large, with an arrow in the letters' cut that runs through on hover; Sections and Elsewhere as plain lists; the build date. They come down into place as the slab goes up.
- **Smooth** (scripts/glide.ts). A mouse wheel moves a page in steps, so each notch is taken up and spent over about a third of a second, on every page. Trackpads, fingers and keys stay the browser's; so do the Lab and boxes that scroll themselves.
- **Limits.** The Lab has no footer. Under 32rem of height (a phone on its side) the footer follows the page instead of lying under it. Reduced motion: no smoothing, no springs; the letters stand at rest.
- **Checked.** 60 fps through the lift and no gap between letters and slab at 1440 and 390, wheeled both ways; eight sizes; keyboard, taps, links through the door, Kill, a won crash; audit 0 problems (scripts/audit.mjs now reads the footer uncovered); LCP 1.2 s on a slow phone, CLS 0.

## One voice on every page (2026-12-23, not pushed)

The owner: "use footer.design and awwwards websites for reference in improving the site 1000x", then "not the sites itself but use their library of sites as reference".

- **Studied.** From Awwwards' portfolio winners: wodniack.dev, art-yakushev.com, elliott.mangham.dev, phantom.land, madebynull.com. From footer.design: hushamsam.com, contentarchitecture.dev, Lantern, aperios-design.co.uk. bleibtgleich.com is listed, but its domain now holds an unrelated blog.
- **What they do that this site did not.** They keep one loud voice on every page, let type be the picture, and set the statement as large as the screen. Here the hero and the footer had that; Work and About fell back to small text and empty boxes.

### Work: names in the floor

Replaces the narrow Karpathy-like column (the owner's pick of 2026-12-20), in line with the brief above.

- Each project (components/Work.astro, scripts/work.ts) is a slab across the page with its name in it, as wide as the page, on the footer's pistons. One stands at full height on the blue, its facts over it; the others are sunk, their tops showing.
- The pointer, a tap or Enter on another raises it from the letter nearest the pointer outwards (0.95 swings a second, 0.86 damped, 35 ms a letter); the first goes down as it does. The letters of the one that is up follow the pointer, and a press drives one in. The stage keeps its height, so nothing below moves.
- As the door opens the three stand level, then the first rises. A link to #m-<id> opens on that project.
- The empty screenshot frames are gone (Shot.astro stays for the unmounted Haul). The type is the picture; when there are screenshots they need a place in the open slab.

### The cut alphabet

lib/glyphs.ts now holds A to Z in the wordmark's cut, and lib/pistons.ts says where each letter grows, so any project name can be set. A name with anything but letters and spaces stops the build with a clear message.

### About, at full size

The statement fills the first screen, its words coming up out of their lines as the door opens. Each thing made has a small drawing (gamepad, flask, tag, planet) that moves under the pointer; the three in the Lab link to it. Then the facts, a line each, and SAY HELLO across the page over the form. Its list of other channels went: the footer right under it has them. There the footer says See the work instead of Say hello.

### Checked

60 fps (95th percentile 16.9 ms) as names rise and in the footer's lift; no gap between slabs; six sizes for Work, seven for About; keyboard, touch, reduced motion; every arm trip at 1440 and 390; Kill; a full crash game; audit 0 problems, now on Work, Lab and About too (scripts/audit.mjs, AUDIT_ONLY); LCP 1.4 s on a slow phone, CLS 0, JS 49 KB.

## Smooth but mechanical, and the vibe test (2026-12-23, not pushed)

Owner: "the work is inconsistent, not creative ... half-baked. lettering sometimes looks too big ... I also want an interactive, creatively transitioned footer, not a basic slide up ... My name also repeats in hero ... and in footer ... optimize the arm to not be jittery, make it be smooth while still having that mechanical feel ... do a really effective visual test to find the vibe I'm looking for." So "One voice on every page" and "Finale" are rejected: Work, About and the footer are to be redesigned. Kept: the hero's arm (without the SIM card) and its texture, the blast door, Kill and its game, the arm pressing buttons, the Lab. Drafted stand-ins are allowed, marked as such.

**The arm.** The SIM card is gone. What shook, and what replaced it:
- The reach map held two families of postures and flipped between them: it now picks one posture a place, for comfort and for likeness to its neighbours, and evens them out (field.ts).
- The posture was solved step by step and chattered: it is now worked out exactly (`exactly`, pose.ts).
- The low ceiling under the buttons began as a step: it is now a slope (`RAMP`).
- An elbow rising into the ceiling was stopped dead by the guard: parts now brake in proportion to the room left (`brake`, `BRAKE`).
- The picture is drawn between the machine's steps, and the ink no longer redraws itself at rest.
- Weight kept: joints set off one after another, springs give under a stop, trips are as long as before.

Measured in the browser on a hand-like sweep: worst jump of the tip off its own curve 3.96 px before, 0.30 now; reversals of push 6.0 a second before, 0.9 now.

**References** (the owner's): webdesign.kernjosh.com, diegogomes.nl, pradyumna-design.com, niccolomiranda.com, mitchivin.com, thedesignsociety.fr, carolynlee.me. What they share: each is a world, not a page; you open, drag and find things that belong in it.

**The test** (src/pages/test.astro, components/Test*.astro, scripts/test-*.ts; a draft: delete before any push). Three worlds for Work, About and the footer, each with its own ending:
- Workshop: projects hang from a rail as drawn objects; swing, take down, throw, click to read; scrolling cuts the strings and it all falls into the footer.
- Machine: windows with weight, a live toy in each; scrolling backs out of the screen to the desk it stands on, whose keyboard is the footer.
- Manual: machines on paper that pull apart; pages fold over by the corner; the back cover has a paper plane to throw.
A slider sets the lettering's size, each world is rated, and a card asks for the pick, the ending, how alive, the arm, and what to drop.

## The machine on the bench (2026-12-23, pushed as db891a4; objects and wipe replaced, see "The screen, simpler")

The owner's answers to the vibe test: Workshop and Machine combined ("the ultimate version ... but don't make it
overwhelming"), Manual out; things to throw, drawn objects for projects, live toys inside them, windows to drag; letters at
120%; "Ready" (it answers when you pass, it does not move on its own); the arm's new movement kept; the same thinking for
About, Lab and the hero "without removing the arm concept and the blue print"; "don't overdo it to a point where its
annoying", and good for "CEOs, Founders, Recruiters".

**The one idea.** The site is what is on a screen, and the screen stands on the workshop's bench.

- **The ending.** Scrolling past a page backs the camera out of it. The page turns out to be on a monitor; a blue wipe turns
  the screen to SAY HELLO, a message you type on a drawn keyboard (or your own). GitHub, LinkedIn, Instagram and the CV hang
  as signs beside it. The projects drop out onto the bench. Lab has no ending of its own: its mat has no end.
- **Projects are objects**: a handheld for THWIP, a lamp for Abante Minds, a satellite for ORBIT. The same three stand on the
  name in the hero (the arm fetches the one you click and holds it), hang from a rail on Work, and lie on the bench.
- **Click opens a window** with a small toy that works, one line, and the facts. It drags by its bar; Escape, Close, or a
  throw off the edge shuts it. **Drag throws the thing.**
- **About** is the statement with four small drawings you can pull out of it (they hop back), a facts window, and a telescope
  that turns to look where you point; it opens ORBIT.
- **Lab** keeps the blueprint you move around. Its pieces now slide and open too.

Restraint, on purpose: everything sleeps until touched or passed; no sound; one line of instruction a page; nothing has to
be played with to read the site or reach the form; projects, form and links all work from the keyboard. With reduced
motion the ending cuts instead of zooming and things do not move by themselves. A phone's bench holds the three projects only.

A bar button pressed from the bench is pressed there (the first build went back to the hero's arm first: 13 s, now about 5).

Code: src/scripts/world/ (bodies: the physics; things: the drawings; windows, toys, wall, desk, shelf, bits, scope).
The toys and the project lines are stand-ins, marked [DRAFT] or [PLACEHOLDER].

## The screen, simpler (2026-12-23, pushed)

The owner's verdict on the bench: "make the footer monitor wider (if better), remove the objects that pop out in footer,
bring back the icons from machine into work ... remove objects that serve no value in hero like the ragdoll objects ...
make the monitor pixelate into transitioning, or like that retro feel". Then: icons "similar to the one during vibe test but
make it better 100x and minimal", and "for footer mix mosaic and dissolve". Loose objects are out for good: they had
nothing to do with the work.

- **Work** is a screen with three line icons and one window open already (THWIP, playable), so nobody meets an empty page.
  Each icon acts out its project once when pointed at: the swinger swings; the arrow in Abante Minds' own logo (supplied by
  the owner, the solid mono version, its exact shapes) flies out behind the brain and climbs in again from the foot of the
  A; the satellite goes round, behind the planet and in front. Bodies turn the site's blue, the name inverts, and a small
  square by a name says its window is open. Upright screens have the icons in a row, the window under them.
- **Hero**: the arm and the name, nothing else. The arm's carrying code is gone; its movement is untouched.
- **The ending**: the monitor is wide (up to 2.15 to 1) and bigger. The glass really is wider than the page: it goes on past
  the page's sides, which are the same dark ground, so it shows only from the bench. The signs hang in the room either side.
- **Mosaic and dissolve**: one wave, bottom to top, in an old screen's dither order. Each square coarsens from the page (4, 8,
  16, 32, 64 px), flips to the message's colour with a lit step, and sharpens back into SAY HELLO. It is tied to the scroll:
  it stops where you stop and plays back the way it came. The page's squares are the real page, drawn small once at the
  start (src/scripts/world/picture.ts); after that only squares that change are drawn (pixels.ts). With the CPU slowed four
  times it keeps 60 fps, with one frame of 50 to 170 ms as it starts. Still mode cuts.
- About's little drawings no longer fall out as you leave. Its facts window can now be dragged: it used to jump down onto the
  telescope at the first resize or drag, on the live site too.

Code: work.ts, picture.ts, pixels.ts, desk.ts; things, mount, wall, shelf and Thing.astro are deleted.

## Light, glass and a solid (2026-12-23, pushed)

The owner's notes, after "The screen, simpler": the original Abante Minds colours on hover; a footer monitor that "depends on
the size of the screen and it adapts to it, example, if the tab is in a size of a square the monitor will be a square"; a
better place for Work and About (answer: only the giant words); About's switches pressed by light: "angled mirrors come out
from the side mechanically like the robot arms then they use the light from the telescope to shine and reflect the light onto
the section that we pressed, the section part will drop down a solar panel where once the light hits, it transitions into the
blast door" (answers: three or more mirrors; Kill by light too, on its own panel); the arm behind ARANETA, glitching only
there and in varied ways, "to make the scramble more visible"; RON "a physical solid where it can't go behind or over".

- **Logo**: on hover, focus and play the mark turns its own blue and orange (--am-blue, --am-orange, sampled from the owner's
  picture), solid, with no line round it. The other two icons keep the site's blue.
- **Titles**: Work and About stand top left under the bar, in the text colour, at every size (a phone on its side had none).
- **Monitor**: always the window's own shape, only smaller. Below 6 to 5, SAY and HELLO take a line each.
- **RON is solid**: a step in the arm's floor (Geometry.block): what is over it and past its side is open, the rest is not. The
  reach map, routes, guards, brakes and the rod's plans all know it. One exception: on a screen so low that the arm's own mount
  is behind RON (a phone on its side), the shoulder and upper arm may dip behind it, or Kill could not be pressed.
- **ARANETA is a screen** (replaced the same day by "Whole parts, four ways to press"): the name lies over the arm, and what shows of the arm between its letters is broken up, a letter's
  cell at a time (arm/glitch.ts): torn, in squares, colours apart, held, or rolled. It changes only while the arm moves or a
  letter runs through its shapes, about 7 times a second. Outside the letters' box the arm is whole.
- **About's light** (reach/light.ts): the panel comes down under the pressed name, three mirror arms unfold from left, right
  and left, the telescope turns and shines, the beam goes mirror to mirror, the cells fill in blue, and the door shuts. The
  mirrors stand at the true angle between the light's way in and out. One clock: the door starts 3.3 s after the click and is
  open at 6.2 s, at every size. Kill's guard hangs over its panel: the light swings it aside, then charges it, and the usual
  prompt asks. Backed out at the bench, the page comes back up first. Keyboard and still mode go at once, as before.
- **A wait gone**: pressing Work from the hero, the arm stood under the button until a 4 s limit let it go on (on the live site
  too): turning to aim, its claw leaves the glide on purpose, and the glide took that for joints left behind. 4.9 s to 3.2 s
  on the arm's own clock, the same as Lab and About.

## Whole parts, four ways to press (2026-12-23; the owner picked Signal, see "Signal, from a dish")

The owner's notes, after "Light, glass and a solid": the solar panel "doesn't always hit", so other ways for About to press a
switch, as variations; the arm in parts, "if a part touches araneta its entire part would be affected", because the old cut
along the letters "feels weird"; no blue in Thwip's buildings; icons that play only while pointed at and need not finish; and
the blue preview, picked. Answers: Telescope extends, Grappling line and Signal dish; the solar panel fixed and kept to compare;
each part its own glitch; only what is in the notes.

- **The arm's glitch** (arm/glitch.ts): six parts, base, axis 1, axis 2, axis 3, claw connector, claw. One that reaches into
  ARANETA's box is drawn on a sheet of its own and put back broken up, all of it, what stands out past the letters too: torn,
  in squares, colours apart, held or combed, never two parts the same way at once. It comes on with how deep the part is, so
  nothing pops, and turns another way when a letter over it runs through its shapes. About 1 ms a frame.
- **Icons**: they play while pointed at or focused. Let go, each move runs to its nearer end at 3.2 times the pace, home in
  about a quarter of a second. Thwip's buildings and its game's windows have no blue.
- **Why the light missed**: scrolled at all, the page is already on its way out of the screen and the telescope with it. Now
  the page always goes back up to the telescope first, and holds still until the press is done. All four ways do this.
- **Telescope** (reach/extend.ts, recommended, and what the build has): the bar's own buttons come down, the telescope turns and
  its tube slides out in stages until the pad on its end pushes the button in, against its spring, as Work's and Lab's arms do.
  Kill as there: the first click moves its guard, the second presses.
- **Grapple** (reach/hook.ts): a pull ring comes down; a hook on a line flies through it, its prongs open, the line snaps
  straight, and a winch on the tripod hauls the ring down until it gives. It knocks Kill's guard aside on the way through.
- **Signal** (reach/dish.ts): a dial with a small dish on its foot; five waves from the telescope, each driving the needle up a
  step to its stop. The first blows Kill's guard aside.
- **Solar** (reach/light.ts): as before, now on the board the others hang from too (reach/hang.ts).
- All four: the door starts about 3.4 s after the click and is open at about 6.2 s. Keyboard and still mode go at once.
- To compare: a switch on the local preview only (Ways.astro), or `?about=extend`, `hook`, `dish`, `solar`. Once the owner
  picks, the other ways, Ways.astro, the lines in Base.astro and html[data-way] go.

## Signal, from a dish (2026-12-23)

The owner, on the four ways: "let's do signal, and replace telescope with a satellite dish". The other three ways, the preview
switch and html[data-way] are gone.

- **The dish** (world/antenna.ts, drawn in About.astro): a steel column on a slab, a turning head with the arm's own bolted
  housing, a panelled bowl three quarters on, a counterweight, and a feed horn on struts. It turns after the pointer, slower and
  heavier than the telescope did, always over the top. Alone it looks up. A click opens ORBIT, which is about satellites.
- **The signal** (reach/signal.ts): the dial and its small dish come down under the pressed name, both dishes turn to each other,
  the horn punches in, and five waves leave as wide as the big bowl and close in on the small one. Each drives the needle up a
  step; at the stop the switch is pressed. Kill's guard is blown aside by the first, and the usual prompt asks: one click.
- **The pen** has two new strokes, `oval` and `bent`: a curve inked in one go. As a polygon, a side at a time, a rim looked like
  rope.

Then: "make the satellite dish more minimalist and bigger". The dish is now a bowl with one patch of shade, a horn on two struts,
a joint, a plain column and a line for the ground; panels, bolts, counterweight, turning head and slab are gone, on the dial's
small dish too. The bowl is about two thirds bigger at 1440 by 900 and takes the room there is under the facts window. It looks
no lower than 14 degrees over level, so the column could be short.

### The dish in the round

"I don't feel the depth in the satellite, make it bigger and more identifiable as a satellite." The line-drawn dish was flat: it
only spun like a clock hand. It is now a real shape (`src/scripts/world/dish.ts`): a paraboloid of 16 panels turned in three
dimensions, each panel as light as the light on it, with a dark horn over it on three white legs, its back and hub showing from
the side. It turns to face the pointer, always a little up, never quite side on. The small dish on the dial is the same shape,
and the signal's rings leave the bowl in the same perspective. It stands under the facts window at the page's right margin, as
big as the room there allows.

Tried and dropped: bright rings round the inside of the bowl. On a pedestal they read as a desk fan.

Fixed on the way: a project window that a smaller screen had pushed in stayed there when the screen grew again. It now goes back
to where it was (`home` in `src/scripts/world/windows.ts`).

## A console for Ronsole; Abante Minds, for real (2026-12-24)

The owner asked for a cartridge console in the Lab, after the retro Nintendo ones, that plays through the Ronsole site (not
the games) when pointed at; and for Abante Minds to open two windows: its own, and a see-through one of the app on a phone.
Drafted three ways (handheld, top-loading, front-loading) and in three uses of colour. Picked: **the handheld, in colour
everywhere**.

- **The console** (`components/Handheld.astro`, drawn by `scripts/bench/console.ts`): our own machine, with no Nintendo name,
  logo or exact shape. It replaces the two empty game cartridges, beside the Lab's title, or over it on an upright phone or
  tablet. Pointed at, the cartridge goes home and the screen opens from a line on the tour (`scripts/bench/player.ts`). By
  touch the first tap plays and the second opens. With reduced motion the screen shows a still picture.
- **The tour** is a recording: `node scripts/ronsole-tour.mjs` films Ronsole's home page again (gameplay blocked) into
  `public/film/ronsole.mp4`, about 1.7 MB. The camera goes in on each cartridge as it comes alive, and back for the light switch.
  It is fetched only when the Lab opens.
- **Its window** (`components/Shelf.astro`): Ronsole's four cartridges in their own shapes, each a link to its game. Pointed at,
  one comes up and its own moving parts go. Art and wordmark are from the live page (its redesign of the same day); the
  wordmark is on the console's cartridge only, flat, in the cartridge's violet. On the case it looked "too cartoony" (the
  owner), so the case has the name small in Space Grotesk bold, one dark ink; the two must not share a lettering (the owner).
  The RON cut letters were tried on the case first: at that size their N reads as M.
- The hero's unit is set just before the name, not after it: with a heavier page a slow phone painted the name in between and
  then moved it (layout shift 0.243, now 0). Run the full `npm run audit` and `CI=true npm run perf` before every push.
- **Abante Minds' window** (`components/Quiz.astro`, `scripts/world/quiz.ts`, `data/questions.ts`): the app's own questions, to
  answer by keypad or keyboard, with a hint; a miss is told what slipped and sees the jumps on a line. It replaces the notes
  toy and the made-up line; the line is now the one in the owner's case study.
- **The phone** (`components/Film.astro`): an mp4 cannot be see-through, so the film holds only the phone and is cut to the
  phone's outline. 32 s, 1.6 MB, from the owner's four videos: an answer, a hint, a miss, a worked example, a level cleared, the
  7-day streak, the emerald tier, the reward road. Screens with a place name or the exam were left out. Fetched when opened.
- **Two windows at once** (`windows.ts`): side by side, the first narrower where it must be; on a phone the film lies over it.
  The window Work opens by itself goes back into its icon, if it was not touched. The old screen's lines keep off the film.
- The console, the cartridges and Abante Minds' window have their own colours in tokens.css (`--toy-*`, `--am-*`).
- **The owner's facts** (2026-12-24): each project window has its line, a few sentences on what is behind it, and its facts, from
  the owner's answers and repositories. No [DRAFT] lines are left. Thwip links to Ronsole and its code. Not linked: ORBIT's
  repository and Abante Minds' app and code (not answered yet).
- **ORBIT's toy** is its first mission: pick a launch speed for 400 km above the Earth, let go, and the game's own verdict comes
  back. The height is drawn larger than it is. It replaces the globe and its made-up satellites.
- LinkedIn and Instagram hang in the footer. Awards and the CV are left out until they exist, and the form still cannot send.

**Work and Lab, told apart (2026-12-24)** (owner: "Wouldn't that mean thwip should be off? Since its just a fun little side project?", then "Update Work").

- Work is what the owner can explain; the Lab is what they play with. So Thwip leaves Work and Ronsole, the site it is part of, comes in; the
  console in the Lab stays the toy. Order: Abante Minds, ORBIT, Ronsole.
- Ronsole's icon is the Lab's console as a line drawing: pointed at, its cartridge goes in and its screen lights. Its window keeps the
  swinging toy, after Thwip, so it is not the Lab's shelf again.
- The owner works with Claude Code, and the roles say so. ORBIT's says only that it is a team of two, until they answer for it.
- Abante Minds' window is open as Work opens, with its phone beside it (not on a phone, where it would lie over it). The film waits, still,
  until it is pointed at or asked for. What opened by itself goes away when another project is opened.
- No count of games: Ronsole is still growing. Facts are kept short enough that the last row shows at 1440 by 900.

**One phone, and every screen (2026-12-24)** (owner: "optimize the portfolio 1000x for all sizes. The Abante Minds Work display looks off and out
of place", then "fit every page on every screen not just Work"; picked: one playable phone, colour only inside it, Abante Minds still first).

- **One phone** (`components/Phone.astro`, `scripts/world/phone.ts`) replaces the navy question and the second window with the film. The film
  plays on it; pressed, or by Try a question, the app comes up from the foot of its screen on the film's first question, drawn as the app
  draws itself. What is said about it stands beside it in the site's own black and white. The answer comes up as a sheet, green or peach.
- On a phone the film is a small picture of the phone, and the app fills the window: the visitor is holding the case.
- **Room**: Work's window starts under what hangs from the bar and never lies on the big word. On a phone's side it stands beside the icons;
  where there is no room for that it waits to be opened. The Lab's console fits a phone's side whole, and its small print no longer shrinks
  with the mat.
- **Big monitors** (`--base` in tokens.css): a rem is the browser's own up to about 1780 px across, then grows with the screen, so 2560 shows
  the same page bigger, not a small one with room round it. The arm, the Lab's mat (px, scaled whole) and the message's monitor and keys
  follow it. The Kill switch lines up with the right margin there again.
- **First load**: the Lab's drawings are made in the browser as the Lab loads (`scripts/bench/draw.ts`), the same every time from their seeds.
  Written out they were a third of the page: 89 KB is now about 59 KB.
- **What a phone is** (`phone` in `scripts/tokens.ts`, the same words in every media query): under 35rem wide, or under 48rem and at least 32rem
  tall. A phone on its side (from 35rem wide, under 32rem tall) has rules of its own: its arm keeps off the words, and the message keeps Send.
- **Windows** (`scripts/world/windows.ts`): what is said of a project is always whole and its toy has the room that is left; on a phone's side the
  toy stands beside the words. On a phone a window opens under the icons if all of it fits there, over them if not. An arrow in its corner says
  there is more of it, and only then. Turned with a window open, the window is fitted again.
- The Lab is one screen less the bar: its foot was cut by the bar's height at every size.

**Back where it came from (2026-12-24)** (owner: "when I close each tab in work it always goes back to one area which bothers me, make it come out
from the origin and comeback like how apple animates their mac"; "RON's lettering size also doesnt match ARANETA's"; picked: the Dock's genie,
two lines of the same letters, every screen size).

- **Work's windows** (`scripts/world/genie.ts`): cut into strips across the way it goes, a window bends, is drawn into its own icon and pours out of it
  again; the icon takes it with a small bump. Clicked half way, it turns round. Before, it shrank about its middle and sank short of the icon.
- **RON and ARANETA** in two lines are one size of letter, on phones and upright tablets. The hero's arm stands in the middle of what is left between
  the words at the top and the name.
- **The Lab's first look** is composed for each shape of screen (`LOOKS` in `scripts/bench/index.ts`): what is in it is whole, the rest is out of it.
- The signs under the message hang in one even row on a phone; name and email stand side by side from 35rem; Work's icons are even thirds;
  a tablet's dish is whole.

**Picked up, and put back (2026-12-24)** (owner: "the windows would work differently in lab btw, its not the same as work"; picked: the piece picks
itself up).

- The Lab has no windows. Clicked, a piece lifts off the mat, straightens, grows and turns over on the way: what there is to say of it is on its back,
  on the mat's own paper and in its ink (`components/Held.astro`, `scripts/bench/held.ts`). A print is a sheet to draw on, a tag a bigger tag, the
  logbook a page whose lines stand on its rules.
- Its shadow stays on the mat, and it goes back there, at the angle it had, however the mat has moved meanwhile. Put it back, Escape, or a click on
  the mat; one is up at a time, and the next comes up as the last goes down. Half way it turns round.
- The console does not turn over: its screen is its face. It plays the tour in the hand, and the sheet with its cartridges slides out from behind it,
  beside it or under it. So a phone needs one tap now, not two.
- The mat is `overflow: clip`: hidden, it was scrolled as well as moved when a piece took the keyboard's focus.

**Out of the icon, smoothly; and the arms gone over (2026-12-24)** (owner: "make the tab opening smoother from the base because it looks awkward
also fix any bugs and problems in the site like robot arms etc then optimize and commit all and push").

- **Why it looked awkward**: the window began as a dark box lying over its own icon, waited, then was nearly whole two frames later, with its words
  smeared in the neck. **Now** (`scripts/world/genie.ts`) it comes out at the icon's edge that faces it, from a point, and never lies on the icon
  or its name; it sets off at once and grows evenly (`--win-open` 760 ms, `--ease-genie`); where it is too narrow to read, its paper covers the
  words, which come up as it widens; one clean line runs round it. The icon gives a little as it lets go.
- Over its icon, a window goes along its own length: on a phone's side it no longer leans.
- **Work's windows**: too wide for the room beside the icons, a window is made narrower rather than laid over them (from 440 px). Its words keep out
  from under the arrow in its corner. A toy in a narrow picture says less, so its words do not run into each other.
  Turned, or another size, an open window lies where it would lie newly opened, unless it was moved by hand.
- **The arms**: every view's arm pressed at seven sizes and interrupted every way (double click, a change of mind, a resize, a scroll, Back, Kill
  refused). One bug: Back, or an address, while an arm was at a switch was overruled when the press landed. Now that is where you go, and the press
  ends there. Back while the door is shutting is kept too.
- **The door** never skips: after a slow frame it goes on from where it was.

## The N comes off (2026-12-25, pushed 2026-12-25)
Owner: hide an easter egg for the curious; RON can be pulled off when the arm is clicked at it, but not the first time, it takes effort; and fix the spacing in RON.

- **Spacing.** Letters were set 5 apart by their boxes, so by eye R and O stood nearly twice as far apart as O and N. Now each pair gets the same air, measured over its height (`between` in `src/lib/glyphs.ts`), never nearer than 7 and never tucked in by more than 12. It holds for every word in the cut letters: RON, ARANETA, SAY HELLO. The owner's drawing (`ron-mark.svg`) has its N moved 1.5; no shape is changed. The share image is redrawn.
- **Which letter.** R and O sit under the arm's own mount, where the claw cannot get at them at any size. The N it can, so a click anywhere on RON goes for the N.
- **Three goes.** The claw bites the N's shoulder and pulls, the base leaning back into it. First: it gives a little and slips. Second: more, and the N is left crooked, which is the hint. Third: it breaks away, the page jolts, its light goes out and it stays in the claw as an inked plate with bolt holes. Behind it: a hatched hollow with four bolts. A click while it pulls counts as the next go.
- **After.** The arm carries it wherever it is pointed. A click on RON puts it back, and then one pull has it off again. A section's button makes the arm drop it, off the foot of the screen; the shut door puts it right. It is never in the way of a trip.
- **How.** `src/scripts/arm/letter.ts` works out, for each stage, how the claw can take it (the angle nearest 140 degrees that has a clear way in and out); `rig.ts` runs it. ARANETA does not break the claw up while it pulls, so it can be seen. In still mode each click is the next state at once.
- **An older bug, fixed.** Turning a phone could leave the arm wedged against RON for good, as the new stage put the name where the arm was. After any resize it now goes home first, through whatever is there, and takes orders once home.
- **Open.** What is hidden behind the N, if anything: the owner's to say. The hollow is bare.

## RON as a puzzle (2026-12-25, pushed 2026-12-25)
Owner: "like a puzzle, rearrange RON somewhere specific in the site and it shows a developer message; when picked up RON won't turn into a sketch, it stays solid white". Picked from questions: on the Lab's bench, spelling RON, the "Curious" words. This replaces what the section above says of R and O, of a letter's light going out, and of the name being put right behind the door.

- **All three come off**, from the right: the N by its shoulder (three pulls), the O and the R held round between the jaws (two pulls, and one; see "A real grip"). Each stands looser with its neighbour gone. Every size tested has a way to each (20 sizes).
- **Solid white** in the claw and as it falls, with a dark edge so it does not melt into ARANETA. The sockets stay ink.
- **Let go of, a letter goes to the Lab**: with a click on a letter still standing, or a section's button. A click on the hollow of the one in the claw puts it back. The readout says which are in the Lab. The name stays as it is until the puzzle is done, the page is reloaded, or the site restarts after Kill.
- **The plate** (`Plan.astro`, `bench/plan.ts`, `bench/plate.ts`) is always on the mat, out of the first look: three empty places, "Parts missing 3". With letters newly there the Lab opens on it. Drag a letter to a place, or click it (keyboard too) into the next one free; dropped on another they change places. "Out of order" till it reads RON.
- **Done**: a knock, "Complete", and a slip of paper slides out from under the plate with the message and Say hello, the mat gliding up with it where it needs to. Behind the shut door the letters go back on the front page and the plate is empty again.
- **A live bug, fixed**: the bench measured its mat while the Lab was out of sight, so after coming from the front page the first touch of any piece threw all of them off the mat.

## A real grip (2026-12-25, pushed 2026-12-25)
Owner: remove the box when clicking; the O's shaded middle; the arm goes through the solid letters. "I liked how N is pulled because you can feel a grip, but R and O felt like phasing."

- **The cause.** The claw took the O and the R at one point on their side with the N's grip, so its jaws ended behind the solid letter and nothing was seen to hold it.
- **The grip.** `letter.ts` now works from the letter's real outline (`graspAt`): the claw comes in open, touching nothing, the R beside the O included, and shuts until the jaws meet the letter. Of all the ways to do that the arm can reach, it takes the one with most of the letter in the jaws' way out (`grasps`). Where the letter is big for the claw it opens wider than usual (`WIDE`), as a real gripper would. With ARANETA right below, on phones and tablets held upright, it prefers a way that stays above that line. The letter then goes with the claw. The N is as it was.
- **The middle.** The hollow the O leaves is hatched as a ring, its middle clear; the pointer's cross is not drawn while the arm is at a letter; in the Lab bare mat shows through the O.
- **The box.** The corner marks round the spot clicked are gone, on every click. So are the phone's tap highlight on the hero and the outline round a section's title as it opens.

### Clear of the name, and always home (2026-12-25, pushed 6bdd6b4)
Found on the live site after the grip went out, and on the way to fixing it.

- **A held letter hung in ARANETA**, white on white, when the pointer stayed low or the arm came to rest. With a letter in it the claw now goes by a stricter map (`Field.only`): only the places where the letter's real outline is over the name. Left alone it does not park; it waits over the name, off the words, Say hello and the switches as far as the stage has room.
- **Stuck on the way home** (an older bug, live before the letters): from some places at the far left, most of all on a tablet on its side, the joints blocked each other turning straight to park. Where that way is blocked the arm now goes round by the map, and if it is ever held up it does the same.
- **Turned with a letter held**: the arm kept the old stage's waiting place, off the new one, and stood there. It is forgotten with the stage. The maps of the last four stages are kept, so a phone turned back is ready at once; with a click waiting they are built in bigger slices.
- **No hitch on the first pull**: how to hold the letters is worked out ahead, a few milliseconds at a time.
- **The Lab**: a letter let go of quickly lands on the place under the pointer; it used to slide past, since the letter trails the hand.

### Not frozen by a guess, and the prompt has the floor (2026-12-25, pushed a1bbe82)
Owner: "fix any bugs, but first my localhost website isn't responding properly".

- **The frozen site.** The page went into still mode (no arm, no motion) whenever the browser put the connection at "2g". That is only its guess, it falls that low for a moment on good connections, on localhost too, and the page then stayed frozen until it was loaded again. Now only what a visitor asks for gives still mode: Save-Data or reduced motion.
- **Kill asks alone.** On About, a section clicked while the dish was at Kill opened under the prompt; so did Back. A click made meanwhile now gives way to the prompt, and Back or forward is a No.
- **Slow computers.** The Lab's pieces and Work's windows move by a capped step a frame, so one slow frame does not make them jump. Where every frame is slow they now keep to their time, instead of crawling with no way back shown.
- **Looked at and left:** of several sections clicked in a hurry from the front page, the first wins, as designed.

## The bench (2026-12-25, draft)
Owner: "I am content with the current portfolio. But I want to take it up 1000 notches", with the current site and rmikaella.vercel.app as the two references; then "rebuild/use Rust for a faster site". Draft at /drafts/bench/.

- **Picked by the owner.** The whole site becomes one 3D bench with the arm bolted to it, the bar still jumping to Work, Lab and About. It opens as the ink sketch and turns real. All three ways of bringing things to be tried: A the arm in about 2.5 s, B the arm in about 6 s, C by itself in about 1 s. Placeholders for the owner's own things. three.js may be installed; Rust runs the motion.
- **What the reference teaches.** One real place instead of pages; things a person owns, seen from above, each a section; a way back that is always in the same spot; its own arrangement on a phone. Where it is weak: about 6.7 MB, and a black bar for 12 seconds and more on this computer. Ours has what it has not: a machine that does the handing over, and an opening worth watching.
- **The engine** (`engine/`, Rust, no dependencies; `npm run engine` builds `src/scripts/bench3d/engine.wasm`, which is committed, as the site's own build has no Rust). Six joints solved in closed form, so the claw lands exactly; straight lines where it takes and lays; a thing goes with the claw, never on its own. About 2 millionths of a second a frame. Rust does not make the page load or draw faster by itself; it makes the motion exact and next to free. `npm run engine-check` runs every thing, both layouts, all three ways, against the same file the page loads: it holds without slipping, touches nothing, lays back in place.
- **Held from the top.** Flat things hang from the claw by their far end, so nothing crosses them; the first try took them from below and the forearm hid them. Standing things lean back to show their front. The rest of the bench goes dark by height, so the words beside a thing read.
- **The mat** has each thing's place drawn on it: lift one and its drawing stays.
- **Drawn, then real** (`ink.ts`): only for the opening the picture is made of the real one, which way each surface faces, and how far it is; lines are drawn where those change, hatching where the light falls off. The lamp comes on and the real spreads from under it. After that the scene is drawn straight to the page.
- **Speed.** Parts that never move apart are fused (`fuse`), the shadow map is 1024 (its size was half of every frame), every shader is ready before the opening, nothing is drawn while nothing moves, and a slow computer gets a softer picture instead of a slower one. The built page: first picture about 2 s on a first visit here, 60 frames a second, about 325 kB packed. All surfaces are drawn by code; no models or pictures are loaded but the two films' stills.
- **Open.** Which way of bringing; the owner's things (list in PROGRESS.md). Then: the bar and the blast door on it, Kill, the message form, the letters' secret, a sling that hangs, what a browser without WebGL and still mode get.

### Two robots, one homelab (2026-12-25, same draft)
Owner, with ten reference pictures: "Two robots, one is the arm the other is Cael"; a pace "in between quick and heavy"; free to look round as on rmikaella's site; a real six-axis arm and a Cael that look "really good, not humanistic"; smooth, premium, wires neatly shown; no orange; a bigger blueprint mat with no outlines on it; a homelab; twisty puzzles. RON ARANETA off for now. This replaces the three ways (A, B, C), the name plate and the outlines above.

- **Picked by the owner.** Cael is a bench partner: it watches what you point at and the arm at work, fiddles with a cube when nothing happens, and tells who it is when clicked. Upper body only, a smooth head with a dark glass front. Colours and room on switches, to compare: white arm and silver Cael (first), black and silver, both silver, both white; dark lab or light studio. The homelab: rack, monitors on arms, electronics corner, 3D printer. Puzzles, the owner to finalise: 3x3, Pyraminx, Megaminx, 7x7, YuXin Corner Helicopter 2x2.
- **The robots are sculpted, not modelled** (`engine/models`, Rust; `npm run models` writes `robots.bin`): solids given as distances, so every joint, seam and window has a soft edge the light runs along, and how shut in each spot is comes with it. 41 parts, 150,000 triangles, 870 kB packed. No maker's shape or logo is copied.
- **One pace.** A thing is in front of you 3.4 to 4.3 s after the click and back in 2.5 s.
- **Cael really solves.** A two-phase solver in Rust, on its own thread: 60 scrambles out of 60, 20.6 turns on average, about 30 s to turn. Its hands take each face, hand the cube over when they must, and one always has it. Turn a layer by hand and Cael solves from there.
- **The camera is the visitor's** (`OrbitControls`, the reference's gentle glide): drag, zoom, move along; Reset view and a double click go back. Picking something flies to it; putting it back returns to the visitor's own view.
- **Everything still comes from somewhere.** New paint rises over a robot from the bench up; a room's lamps go down before the other's come up; the opening is white ink on black, or black ink on white in the studio.
- **Speed, measured on this laptop's built-in graphics.** The first build ran at 20 pictures a second. Shadows are thrown by one plain shape for each part that moves as one (227 draws to 44, `shade.ts`); plain colours share a mesh (`fuse`); points are shared (`weld`); floor, bench and mat are drawn last, so what is covered costs nothing; cables and poses are worked out only when something moved. Now 47 to 60 a second at 1600 by 900; at full HD the arm's first trip is still about 33, the rest about 50. Where the computer cannot keep up the picture is a little softer while it moves and sharp again once it rests.
- **Checks.** `npm run engine-check` runs the arm (nothing touched on the way, in either layout) and Cael (solves, holds, reaches). Looked at from 360 to 2560 across, sideways, in both rooms and in still mode.
- **Open.** The owner finalises the puzzles, the colours and the room. Then the owner's own things, and the rest of the site on the bench as listed above.

### On dark felt, by a window (2026-12-25, same draft)
Owner, with three pictures of arms: "dont put a table", take away the monitors, keyboard, 3D printer and the rest of the homelab, study rmikaella.vercel.app closely (its feel, its details, its surroundings), "the six-axis arm is not behaving as a six axis arm and only follows the mouse when Im up top", "the graphics are also mid". This replaces the table, the homelab, the two rooms and the floating panel above.

- **Picked by the owner.** The arm is a mix of all three pictures: a heavy white cast body on a toothed base, a big curved reach with black hoses in clips, an open wrist of thin cables, a dark three-finger hand. It reaches for the pointer and turns to face it from any side. An endless dark felt ground. Cael, the puzzles and the owner's things stay, close together. The blue mat is real cloth. Free photographed surfaces may be downloaded (all CC0; src/assets/bench/SOURCES.md). The first view is low and close. From the reference's feel: smooth flow, words on the things themselves, things to touch, handmade details, light and shadow.
- **What makes the reference look real**, taken as method, never as code or pictures: a long lens, one plane of felt into the dark, warm window light from behind the side, soft shadows that darken where things touch, photographed surfaces, few things seen close.
- **Why it did not behave as six axes**: the pointer was only followed where it met the table, so from low down it was nowhere. Now the pointer is a point in the room at the arm's own depth, and all six joints are solved for a hand that reaches it and looks at it: the heavy joints set off first, the wrist settles last.
- **Read it on the thing.** No panel. The console and the phone play their film, then a page comes up on their own screen; the globe's facts are on its luggage tag, Cael's posts on a clipboard, the logbook opens, SAY HELLO stamps a letter. The same words are on the page as text for screen readers.
- **The pass can be swung.** Card and sling are a rope of points in Rust (engine/src/sling.rs): taken by the card or anywhere on the loop, heavy and damped, back in its place 2 s after it is let go.
- **Speed.** 53 to 60 pictures a second at 1600 by 900 on this laptop's built-in graphics (the first build of this scene: 44, and much softer), 59 to 60 at full HD after the first trip, softer while it moves. How: one mesh and one material for each robot, all contact shades in one draw, soft shadows from points worked out before, the old-screen texture drawn by the bench instead of laid over it, a held screen drawn only when its film has a new picture and then fully sharp.
- **Memory.** On a computer short of it, frames stopped for 2 to 3 s with nothing working: the graphics share the computer's memory. The page's own copy of each print goes once the graphics have it, the opening's surfaces are half as large, the biggest prints smaller; the worst gap is now under 0.1 s.
- **Two faults the checks now catch.** The open logbook went through the stamp; and an empty hand going straight in or out could turn half round in one picture (axis 6 at 188 rad/s). Which way up it goes in is settled before it sets off; engine-check fails on any joint over 12 rad/s and on a cover that meets anything.
- **Loading.** First picture about 3 s here, built. The opening and the page share one set of shaders; everything is drawn once, unseen, before the opening starts.
- **Open.** The owner's things (list in PROGRESS.md), robot colours, the final five puzzles. Then the rest of the site on the bench: the bar, blast door, Kill, the message form, the letters' secret, what a browser without WebGL gets.

### Fewer things, a white arm, Cael in eight colours (2026-12-25, same draft)
Owner: take off ORBIT, the kill switch, every puzzle but the 3x3, the drink, Say hello, the logbook and Cael's info pad, "also take note of what is being removed"; "I also prefer the robot arm in both white and prefer to see more color suggestions for Cael".

- **What stays.** The arm, Cael with the 3x3, Ronsole, Abante Minds, the pass on its sling, the mat, a pencil, one sticker to come. All that came off is listed, with where to find it, in design/put-away/README.md, beside a copy of the draft as it was.
- **Closer together.** The mat is smaller and the robots stand nearer, so what is left is larger in the picture and the felt round it is quiet. Clicking Cael now goes up to the cube in its hands.
- **Colours.** The arm is always white with grey joints. Cael: White (the default, the pair the owner preferred), Silver, Black, Mat blue, Sage, Sand, Clay, Bronze. Still a switch, for the owner to pick from; src/scripts/bench3d/colours.ts.
- **Speed.** Mostly 56 to 60 pictures a second at 1600 by 900 with one single stall, 49 to 60 at full HD, now at 0.84 sharpness there while moving (0.59 before).
- **Open.** Cael's colour. Where ORBIT, Kill, contact and the logbook go once the whole site moves here: they have no place on the bench now.

### A bigger mat, a desk that is lived on (2026-12-26, same draft)
Owner: "fix phasing problems and make the blueprint desk mat bigger then put the phone and gameboy to the side and try to reverse engineer rmika's portfolio onto the desk mat"; then "include the TUF laptop and its stickers and the ziplock bag and coffee. It also doesn't need to be arranged properly ... just make sure the dimensions are correct".

- **A portfolio in a folder**: four sheets (personal file, projects, skills, learning) under a cover, spread by scrolling. Motion in leaves.js.
- **Real sizes** (layout.js; a unit is 5 cm): an ASUS TUF A14 31.1 by 22.7 by 1.8 cm; a glass 10 cm high on a 10.5 cm coaster; a zip bag 10 by 15 cm; a folder 28 by 18.5 cm; the phone 7.8 by 16.5 cm; the pass 7.8 by 11.5 cm; the mat 80 by 46 cm.
- **Stickers.** NVIDIA, OPENAI, ANTHROPIC, SPACEX and NASA were asked for as fan stickers: the names in the site's own cut letters, nobody's logo drawn. With them the owner's own: the TA mark, Ronsole, Abante Minds, ORBIT, THWIP.
- **Phasing is measured** (`scripts/phase-check.mjs`, part of `npm run engine-check`): the robots' real meshes and every thing on the mat, at every step of what they do, on both layouts. It fails when one is inside another by more than 3 mm.

### Things that open by themselves (2026-12-26, same draft, on the live site as a hidden page)
Owner: "Interact with rmikaella's entire site and have mine react the same way like the laptop interactions the phone the ID etc. also don't put the folder on top lay it on the side like it's tipping off from the laptop".

- **Picked by the owner.** A mix of both: laptop, folder, phone and pass open by themselves, smooth and quick; the arm still brings Ronsole and Cael keeps the cube. The laptop holds the Work projects in a working browser. The phone is contacts only. On the live site at /drafts/bench/: nothing links to it, and it is kept out of search.
- **The folder** leans off the laptop's side, its right edge on the mat and its left up on the lid, about five degrees: as steep as a laptop 1.8 cm high allows. Opened, it slips off and lies flat first.
- **The laptop**: the folder slips off, the lid turns up on the edge nearest the visitor, and the camera goes round behind the bench to face the screen (about 2.4 s). A browser with a tab each for Abante Minds, ORBIT and Ronsole: scroll, tabs, films, links that open. On small screens the page is a narrow one with larger words, as any page is. browser.ts, laptop.ts.
- **The phone** comes up off a slip of paper and lights on its lock screen: the real date and time, and a note each for GitHub, LinkedIn, Instagram and Say hello. Say hello goes to the site's own message form, which does not send yet. Under the phone lies a list of tools. handset.ts.
- **One at a time** (opens.ts): nothing sets off until the last thing is back where it lay and the arm's hand is out of the way; changing one's mind halfway turns it round where it is. Where each thing is comes from plain numbers (moves.js) that the page and the phasing test share.
- **The arm stands aside** while a screen is read, further round than it goes for a pointer; its free hand is kept higher over what lies about.
- **What was not taken from the reference**: its code, pictures, words, handwriting and people.
- **Checked** by mouse and by finger at 1920x1080, 1440x900, 768x1024, 844x390 and 390x844: every tab, note and link, opening one thing from another, turning back halfway.
- **Open.** ORBIT is on the laptop and contact on the phone now; Kill and the logbook still have no place on the bench.

### The real laptop, two jars, and light that fills the drawing in (2026-12-26, same draft)
Owner: "study the design of a TUF A14 and make it identical, then improve the windows screen look, then also add depth to the ID sling and ziplock bag and its parts. I also want to add two jars or anything that can hold these two separate packs of beads ... 2025 and the other 2026. Next turn the coffee into green matcha, also improve the display for Ronsole in the windows tab and make it show a recording of the site, and the favicons should be the same as the real sites. Lastly extend the robots' wires into the unknown and improve the sketch to 3D transition because right now it just for some reason blips ... also use real social media icons for the socials."

- **Picked by the owner.** A Windows 11 desktop; a recording of Ronsole's home page only; light that spreads slowly; jars one leans in to and rattles, with nothing said about what the beads mean.
- **The laptop** (laptop.ts) follows photographs of the A14: a lid that stops short of the back edge, a dark hinge block in a notch at each end, wide vents at the sides of the back and a fine comb between, its ports in their order, its own seven rows of keys with four small ones over them and a six-sided power key, a pad only a seam shows, the spec label by the right hand, ASUS on the chin and the mark dark on dark in the lid's corner. The stickers keep off that mark.
- **Windows** (browser.ts): the wallpaper is our own, folds in the mat's blue. Taskbar, clock and date are live; the three projects are on the desktop too; the window's cross goes back to the bench. On a phone the window fills the screen.
- **Tab icons** are the sites' own: Abante Minds' mark, Ronsole's favicon.svg. ORBIT runs in a terminal and has none, so it keeps the drawn orbit.
- **Ronsole's page is the recording**: `node scripts/ronsole-tour.mjs --window` films the live site, 21 seconds, as wide as the window, with a pointer to see. The handheld keeps its own film.
- **The beads** (jars.ts, engine/src/beads.rs) are real spheres in Rust: 39 for 2025 and 49 for 2026, colours and counts read off the owner's photos, so nearly right. A touched jar rocks on the rim of its foot, never into the cloth, and all is still after about two seconds. scripts/beads-check.mjs (part of engine-check) shakes them and fails if one leaves the glass or sinks into another.
- **See-through things** (clear.ts) close up along their edges and where they shine: glass, film and the pass's holder get their shape from that. The sling is 1.8 mm thick with a woven face and stitched edges, goes over itself where it crosses, and its hook passes through the card's slot. The bag has folds, welded ribs, a track of two ribs, two lips; its parts have legs, threads and pins.
- **Why the opening blipped.** The light went out over the whole bench in about half a second, and in the same moment the robots came to life, so a small computer drew the scene twice a picture and dropped frames; then the picture changed to another smoothing. Now nothing stirs until the light is everywhere, so the bench is drawn once and only the light moves: mostly 60 pictures a second here while the light goes out, with none to two late ones a run. In one of five runs, with memory nearly full, it stood still twice for almost a second; that did not come back. Just after, as the robots come to life, some pictures still take 50 to 80 ms. It goes evenly for about 3 seconds; hatching turns to shade, shade to colour, the line sinks in. At the end the drawn page differs from the last lit picture in 2 dots of 100,000. Picking something meanwhile hurries it.
- **Cables**: three from each robot, off to either side and beyond what the fog lets anyone see.
- **Checked**: types, build, contrast, engine and phasing (the pencil is in it now, after it was found in a jar on the phone layout), pictures at 1440x900 and 390x844. Not clicked through: the owner does that.

## Bench: the council, and only what is the owner's (2026-12-29)

The owner asked for a council on the draft, and whether to show robots, or other things, they have not made. Five separate AI reviewers (stills and facts only): a reader with thirty seconds, an art director, a robotics engineer, a performance engineer, a first-time visitor.

- **All five**: the opening takes too long; the robots outshine the work; the owner's name is not in the headline; the placeholders and the colour switch look unfinished; the robots need a line saying what they are; the bag of electronics and the company stickers go. **Planned robot projects**: three would leave them out, two would show them if plainly marked as planned.
- **Picked by the owner**: the opening first; the bag and all five company stickers off; every adjustment its own commit and push, straight to the live site.
- **Done**: the bag, which also took about 1.3 s of the wait by itself (a profile, not a stopwatch: the computer was busy); the stickers, with the owner's own five larger; a line under the mark, "The robots are 3D models made for this site. I haven't built one yet.", and the same in Cael's words for screen readers.
- **Open**: how the opening gets shorter still, the name in the headline, which robots the owner plans to build.

## Bench: drawn at once (2026-12-29)

Owner: "yes, build the opening that way": the ink drawing shown right away as a picture while the 3D loads behind it, then the light spreading as before.

- **The picture** is the bench's own drawing, traced off it (scripts/ink-stills.mjs) in the pose the robots start in: how much ink there is at each dot, 112 to 134 KB, one of five loaded by the shape of the screen (src/scripts/bench3d/stills.js).
- **It lines up** because the page places it by the camera's own rule (HOLDS). On a screen wider than 1.37 to 1 the camera never moves nearer or further, so there one picture is right for all; the narrower ones each serve a small range.
- **No jump**: the light goes out from the same picture (ink.ts `given`), not from a second drawing, so nothing changes when the bench takes over from the page.
- **The pen** is a sheet sliding off the picture, which the browser moves by itself: it goes on evenly while the page is busy building.
- A picture that has not come by the time the bench is ready, or a window resized meanwhile: the bench draws its own, as before. "Play the opening" does too. Still mode shows the picture whole. Where there is no WebGL the drawing stays.
- **Checked** on this computer: the drawing is there after about 0.2 s and the bench after 4 to 6 s, where the screen was empty until then. Picture and bench are a dot or less apart at the middle of the range on fourteen sizes. Still mode, no picture, a resize meanwhile, the replay, seven visits in a row: no errors.

## Bench: the owner's own laptop (2026-12-30)
Asked: "copy my laptop 1 to 1, including the stickers", from eight photographs. Picked: "Exactly as it is today" (over whole
hinges with worn stickers, and over like new).
- An ASUS Vivobook 16, X1605VA: 35.87 x 24.95 x 1.99 cm (ASUS' specifications), its 16 inch 16:10 screen. It replaces the TUF A14.
- The lid's photograph was straightened, and everything on it placed by that: the maker's panel with two letters half rubbed
  off, the code window, three cats, the bear and the sundae. The five worn ones are cut out of the photograph
  (assets/bench/stickers.webp), so their wear is the real wear. The code window is drawn again: its small title cannot be read,
  and is left out rather than made up.
- The hinge cover is missing, so the barrels, the clips and the gap show. The clip-on stands are folded under it.
- The keyboard is measured the same way, 17.2 keys to a row; its letters are Jost (OFL), the nearest free face.
- Left out on purpose: the label under it, which carries a serial number. The photographs stay out of the repository.
- The owner's other stickers (their mark, Ronsole, Abante Minds, ORBIT, Thwip) lie where those leave room. The company stickers
  taken off on 2026-12-29 stay off.
- The folder now leans on the lid's one empty corner, so it hides no sticker; jars, list and phone moved to make room.
- scripts/bench-look.mjs: pictures of the bench on one sheet, to look at once.

## Bench: a new Ronsole, on while it is pointed at (2026-12-30)

The owner sent a picture of a machined pocket arcade they like: "heavily reference the handheld but not copy it". Taken from it: metal plates with a screw at each corner, a coloured seam round a dark body, a wheel and keys on its sides, a dial, pill keys, a cartridge that stands out, stickers. Our own: the layout, the violet seams, red and blue keys, Ronsole's letter on the dial, its name on a plate, and its own games as the stickers.
It is dark at rest. Pointed at with a mouse it comes on as the Lab's does: the cartridge goes in, the dial turns, the light comes on, the screen opens from its middle and the film plays from its start. Pointed away it goes back, the screen first. Held up (a click, a touch, the keyboard) it is on until it is laid back. In still mode it is on or off at once, with a still picture.
The film's colours were washed out: a film's texture and a still's reach the shader in different colour spaces, so the shader is told which it has (`live`).

## Bench: an iPhone 13 mini (2026-12-30)

The owner's own phone, to size (131.5 by 64.2 by 7.65 mm, a 5.4 inch screen), in Midnight. Its screen protector is cracked; the glass under it is not. No picture of the crack came, so it is drawn: struck by the top right corner, long cracks from there, a crushed spot, and one more from the lower left.
Its lock screen follows the owner's: a tall clock of glass with a tree standing before it. Their wallpaper is a photo with a company's sign and two figures that are not theirs, so the idea was drawn anew as a placeholder "as I make a new one": late sky, the corner of a stone building with the owner's mark on it, and on its ledge Cael with a newspaper and a small robot taking a picture. `scripts/wallpaper.mjs` paints it in two layers (`wall-back.webp`, `wall-front.webp`), so the clock can stand between them; replace those two to change it.
The notes are the ways to reach the owner, as before. The clock is short enough that nothing on them is hidden, and their letters are at least 11 px on a 1280 by 800 screen.

## Bench: the laptop's screen is a real one (2026-12-30)

The owner: "improve it 1000x times 10, make the tab dimensions realistic and instead of recordings can I actually hover my games in ronsole as if we're at the real site?" So the screen is no longer a picture on the glass but page (`components/bench/Desktop.astro`), and `desktop.ts` keeps its four corners on the glass's four with a `matrix3d`. Letters are sharp, and everything in it is pointed at, typed to and read out as anywhere else. Sizes are Windows 11's and Chrome's in the laptop's own dots: taskbar 48, tab strip 41, tab up to 240 by 34, window buttons 46.
- **Ronsole** is the live site in a frame. It is asked for once the lid is up and let go of when the laptop is shut. On the live site it is of the same origin, so Escape is heard in it.
- **ORBIT** is playable. `orbit.ts` is the owner's Python line for line, over a small terminal of ours. The same keys were given to both, 150 random games: 262,660 lines, the same to the letter. When their Python changes, change it here too.
- **Abante Minds** is there under our own tape, in the owner's words "so not much can be shown while the PC version isn't optimized". Take the tape off (`.tape`, `.slip`) when that version is ready.
- Windows move by their bar, minimise, fill the screen and close; the first button of the taskbar opens a small menu. Escape goes back to the bench.
- On a phone the glass is 230 px high, too small to use: there it is three large icons, and each opens over the whole page, its cross leading back.
- The bench rests while the laptop is read: before, its film made every frame be drawn.

## Bench: the blog, as four things and on the laptop (2026-12-30)

The owner wanted their blog, Ron Archive, in the site: things that can stand for it, all there at once to compare, and the blog itself on the laptop. They ticked all four that were offered, "Latest posts on it" for what a click does, and the bench draft only.
- **One kind of thing, four bodies.** `keeps.ts` holds what they share (where they stand, being touched, the camera, turning to the next post); `cards.ts`, `tape.ts`, `printer.ts` and `journal.ts` are the bodies. To take one off: its size in `KEEPS` and its place in `LAYOUTS` (layout.js), its line in keeps.ts, its card and name in bench.astro.
- **What each does.** The drawer slides out and a card stands up, turned over for the rest of a post. The play key goes down, the reels turn and a typed sheet comes up. The printer feeds its strip line by line. The journal opens, a rubber stamp says what kind of day it was, and a real leaf turns.
- **The words** are a copy, `src/data/archive.json`, fetched from the blog's public feed by `npm run archive`. It leaves out paragraphs that name what this repository may not.
- **Three sizes of type** each: wide, tall, and `low` for a phone on its side, where the thing is held nearer. On the smallest of those the line at the top says only the name, and the one beside the buttons is left out: both lay over something.
- **On the laptop** the blog is the live one in a frame. The blog's own server allows that for this site's address only, and for its public pages only: its studio and sign-in still refuse every frame. So on localhost it does not show; `LIVE=1 node scripts/bench-look.mjs ...` looks at the build under the live address. Its link to the portfolio would put this site in its own laptop, so that link lays the laptop back.

## Bench: the journal is picked (2026-12-30)

Asked which of the four fits best, with the blog's pictures in mind, the owner took the journal: "yes, the journal but technically you can readjust the photo size to fit". Then: "put the other three objects away".
- **Pictures are stuck in like things in a journal**, each on a page after its post's words: sized to fit the page whole, never cropped. They come with the posts (`npm run archive`).
- **Touching a picture leans in to it**; another touch or Escape goes back to the page, and only then does a touch turn it. On a phone a wide picture already fills the width, so it gains little there.
- **The stamp comes down on the page where a post begins.** On the tall layout, where a post's later pages are leaves of their own, those only have the small mark.
- **The other three are put away** (design/put-away/README.md). The view is as near again as before them, the arm and Cael stand where they did on the tall layout, and the journal moved in between them on the wide one.

## Bench: the robots off, the clock on, and Compare (2026-12-30)

The owner liked Cael and the arm "but it can be misleading": put away for later (design/put-away/README.md), and what is left moved closer together, as the site they admire does but not as a copy of it.
- **The ESP32 clock is theirs**, their first project, after their photographs: "Clock and closed box", "Visitors own time". The photographs are never committed.
- **"I want to see all 3 to compare"**: three ideas for the look (switched on, drawn, both) and drafts of other things for the drink, pass, tools and folder, on a panel, kept in the address (`choices.ts`). The panel first let every click through: controls are tested by real clicks since.
- **The council of five** then asked for a board on the pinout, a fuller drawing set, a clock plugged in properly, and a larger headline. All but the headline are in; that waits for the owner.

## Bench: templates for the owner's own (2026-12-30)

Owner: "give me sizes or templates of everything I can customize, so that when I paste it here it can be registered as what to use instead of a placeholder", then "include their current placeholders for reference". They will work in Canva or Figma, in a drawing app and by hand; want their handwriting as a font; the ID picture is a drawing or avatar; and both versions of each thing.
- **The size of each is read off the code**, a few times larger, and the script checks each against its size on the desk.
- **Light blue is the guide**, as it can be taken out of a photograph; four black corners straighten one.
- **Six ideas for the tools** are drawings only (design/tools-ideas). Which project uses what is from src/data/missions.ts.

## Bench: the tools as keys, and as a roll (2026-12-31)

Owner, of the six drawn ideas: "I prefer either keys or tool roll". Both are built for real, to pick by using them.
- **Keys**: nine moulded caps in a tray. One pressed stays down and the clock's screen says what was made with it. Held up beside the clock, not in the middle, as the answer was out of sight at first. Pygame is a switch with no cap.
- **Tool roll**: the canvas is really wound (`coil` in moves.js: it keeps its length), so it unwinds rather than swapping one shape for another. Straps first, then the canvas; shut the other way round. On a phone it hangs upright, so the names read across. Pygame's pocket is empty, its name only stitched.
- **What each made** is from the owner's own projects. Java has none, so it says "Still learning".

Owner picked: "Keys" (2026-12-31). The other three are put away (design/put-away/README.md). With no list under it the phone
lies by itself on both layouts, so nothing steps aside for anything any more. The key has a template (13).

## Bench: the binder and the macropad (2026-12-31)

Owner's file and ten pictures (star scrapbook page, "Vouloir c'est pouvoir", Dossier, Bird Strike, iPod Forever): the journal should
"match the feeling and vibe", with texture in the paper; the keys a "1000x improvement"; logos instead of names as a toggle. Built overnight.
- **Answers**: clear ring binder; posts typed, notes by hand; all four pad bodies and all three logo colours in Compare; the toggle both as a
  switch on the pad and a button, starting on logos; a draft pull request, not main.
- **Scraps**: the owner's own project pictures, and NASA photographs in the public domain in grainy black and white. The reference pictures
  themselves are not in the repository. Tapes, vellum, film, stitches and stars are drawn.
- **Layouts** go by the post's number, not chance, so a page looks the same each time. Three for the left page, five for a page's empty foot.
- **One page at a time** (phones) had no scrapbook at all, as it lives on the left: the print now goes under the words.
- **Found on the way**: in the built site tokens.css loads after the page's own style, so the old screen's lines were seven times too strong.
  The page now says `html:root`. The dev server never showed it: look at the build.

## Bench: the picks, and the clock wired for real (2026-12-31)

Owner, of Compare: "For the Idea, let's do both, for the drink let's do glass, coaster. for the about, let's do the sling. for the
portfolio, let's keep it at folder. for the keys let's use tall, a window." Logos in "always their own" colours, screens "dark until hovered
and used". The panel, and what was not picked, are out of the code.
- **Names and logos**: each cap rolls to its other face, one after the other across the pad, in place of a swap.
- **The clock's screen**: "Name, typed out, and what it is" (picked). No projects, as those need context.
- **Screens**: "Go dark again" (picked) once the pointer or the hand is gone.
- **The board**: the owner saw the wires going into its side. It is now a 30-pin DevKit V1 with its pins down, and the black plugs push up on
  to them from below ("Plugs from below", picked, over a breadboard). It stands propped on its plugs, its other pins on the cloth.
- **The wires**: "Real, and wires move" (picked). Points on a line with weight and a stiffness, kept out of the cloth, the box, the screen, the
  board and each other. Hung once as the page loads, about a tenth of a second, then still until the pointer passes; at rest in about two seconds.
- **On a phone** the gap behind the board is too tight for the long arch, and the wires fell over the screen's face. They are shorter there and
  go straight across.

## Bench: the old portfolio in a tab, and sound (2027-01-02)

Owner: "is there a way we can display the old look into this new one? maybe a new tab", without costing speed; would background music fit,
as the macropad is to sound "thocky and creamy"; "ask the council and if yes help me make".
- **The old site**: /2026/, in the laptop's browser. Nothing is fetched before its tab is opened (656 KB then), 61 pictures a second with it
  open, as with Ronsole. Its arm draws all the time, so the frame is emptied when the tab is left. Kill works inside it and leaves the bench alone.
- **The council** (five AI reviewers, judgement and not research): key sounds 5 of 5 yes, background music 5 of 5 no: it plays over
  the projects and the visitor's own music, in offices and over screen readers. A few other things quietly (cube, beads, binder, lid), never on
  hover, for the camera or in the opening. Three said on from the first touch, the one for accessibility said off; a switch in sight, remembered.
- **The sound**: made in code, no file. A first try had three quarters of a key below 250 Hz, which small speakers cannot give; now about a fifth.
  A press starts on the way down, about a millisecond after the touch, and the key has its own sound on the way up. The card is let go of after 4 s.
- **The owner's answers, the same day**: keys "Deeper, softer"; sound on at first; "the 3x3 should sound like magnetic GAN cubes"; the bead jars, the
  journal and the laptop too; no push yet. The keys' middle went from about 470 Hz to 265, half of it still above 250 Hz for small speakers. The
  cube's layer glides as it leaves its quarter and snaps within 8 degrees of one, however it is turned. The journal's rings do not
  open, so they are silent: its elastic, cover, pages and stamp are heard.

## The bench is the home page (2027-01-02)

Owner: "I want this 3d bench to be my new official portfolio and the old portfolio to sit in a old portfolio tab accessible in my new
site and directly navigating, optimize the site, commit and push".
- **The swap**: `/` is the bench, `/2026/` the old portfolio, whole, out of search engines. Three ways to it: a link in the header, the
  laptop's tab, its address. It has a link back, hidden in the laptop. Old links to its views are sent on; /drafts/bench/ leads home.
- **Starting faster**: the same edges found about three times quicker (`weld`), each thing's shaders asked for as soon as it is made, and
  the page given a turn between things, so that the drawing and the pointer go on. Here the longest freeze went from 3.3 to 7.1 s down to
  0.6 to 0.8, the first picture from 7 to 18 s to about 6.6. The journal's pictures (1.2 MB) come once the bench is at rest.
- **Words first**: the 3D code is asked for after the first paint.
- **Measured like the host**: the checks' server now compresses as GitHub Pages does; without it the phone numbers were too slow.
- **The budget**: 280 KB of JavaScript for the bench against 170 before: three.js cannot fit in 170. The old portfolio keeps 170.
- **Open**: the message form, Kill, the letters and the logbook are only on the old portfolio. Contact on the bench is the phone.
