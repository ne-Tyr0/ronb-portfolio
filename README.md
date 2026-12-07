# Ron Araneta · portfolio

The personal site of Ron Araneta, a high-school builder making software for space science.

Live: [ne-tyr0.github.io/ronb-portfolio](https://ne-tyr0.github.io/ronb-portfolio/)

Status: the design system, layout and every section are built. Project content is still marked
`[PLACEHOLDER]` and fills in as it is written.

## The idea

One page, two kinds of light, one scene.

- **Night, Event Horizon.** A point-mass gravitational lens bends the name, using the real thin-lens
  equation, with an amber photon ring on a starfield. The pointer steers the lens.
- **Day, Cyanotype.** A prussian-blue sun print with a torn paper edge. The pointer is a UV lamp that
  exposes an orbit drawing, drawn to scale from the orbit equation.

The Night / Day switch is a morph, not a page swap: the lens relaxes, the photon ring stretches into the
orbit's ellipse, and the hero crosses from black to the prussian print on paper. Save-Data, a 2G connection or reduced
motion get the same scene drawn on demand only. Without WebGL, without a usable graphics chip (where
WebGL would run in software), or without JavaScript, the hero is the typeset name.

## Built with

- [Astro](https://astro.build) 7, static output, TypeScript strict
- Plain CSS: every colour, size, space, radius and duration comes from `src/styles/tokens.css`
- One WebGL fragment shader for the hero, loaded after first paint
- Self-hosted fonts from Fontsource: Archivo, Fragment Mono, Instrument Serif
- No UI framework and no third-party JavaScript in the page; no paid services

## Measured

`npm run perf` on the built site, phone profile throttled like Lighthouse mobile (4x CPU, 150 ms RTT,
1.6 Mbps):

| Metric | Result | Budget |
| --- | --- | --- |
| Largest Contentful Paint | 1.2–1.5 s | 2.5 s |
| Cumulative Layout Shift | 0 | 0.1 |
| Night / Day switch, tap to next paint | 320–352 ms on the last run (712–928 ms before the hero performance pass) | 200 ms |
| JavaScript on the landing page, gzipped | 9.2 KB | 170 KB |

`npm run bench`, the hero on the development laptop's integrated GPU (Intel UHD), 1440 x 900:

| | 1x pixel density | 2x pixel density |
| --- | --- | --- |
| Scene renders at | 1x | 1.5x (adapted; full 2x where the GPU holds 60 fps) |
| Idle frame rate, Night / Day | 60 / 60 fps | 60 / 60 fps |
| Frame rate while switching | 59–60 fps | 59 fps |
| Scene GPU time per frame | 0.2–0.5 ms | 0.5–1.0 ms |

Not yet at budget: the switch's tap to next paint (see DESIGN.md, "Hero performance pass").

`npm run audit`: axe-core finds no WCAG 2.2 AA violations on any page, in either mode, at 1440 and
390 px. Text over the hero canvas is measured pixel by pixel (axe cannot see behind a canvas). A keyboard
pass checks the skip link, that every Tab stop shows a focus ring, and that focus never gets trapped.

## Run it

Node 24.

```sh
npm ci
npm run dev        # http://localhost:4321
```

| Script | What it does |
| --- | --- |
| `npm run check` | Astro and TypeScript diagnostics |
| `npm run build` | Static site in `dist/` |
| `npm run contrast` | WCAG contrast of every colour pair the modes use |
| `npm run audit` | axe-core, contrast over imagery, keyboard pass (needs a build) |
| `npm run perf` | Performance budgets and the no-WebGL / reduced-motion fallbacks (needs a build) |
| `npm run shoot` | Screenshots at 1440, 768 and 390 into `design/shots/` (needs a build) |
| `npm run og` | Regenerates the share image `public/og.jpg` (needs a build) |
| `npm run bench` | The hero's GPU, frame and switch costs on this machine, at 1x and 2x, and the density it settles on (needs a build) |

The browser scripts drive an installed browser through `playwright-core`: Edge on Windows, Chrome
elsewhere. Set `BROWSER_CHANNEL` to choose.

## Layout

```
src/
  pages/          index (the one-page site), 404, specimen (the design system, unlisted)
  components/     one file per section: Hero, Missions, Logbook, Experiments, Profile, Transmit
  data/           the content, kept apart from the layout
  styles/         tokens.css (every design value), base.css
  scripts/hero/   the WebGL scene and its loader
scripts/          audit, performance, screenshots, contrast, share image
```

## Deploy

GitHub Pages, from `.github/workflows/ci.yml`: every push to `main` runs the checks, and only a passing
run deploys.

`dist/` is plain static files, so any free static host can serve it. The build reads two environment
variables: `SITE`, the public origin (for canonical and share URLs), and `BASE`, the path the site lives
under (`/` at a domain root, `/<repo>` for a GitHub Pages project site). Every internal link and asset URL
follows `BASE`, and on GitHub Pages the workflow sets both, so adding a custom domain needs no code change.

## Process

The design decisions, rejected options and critique notes behind every section are in
[DESIGN.md](DESIGN.md). Built with [Claude Code](https://claude.com/claude-code).
