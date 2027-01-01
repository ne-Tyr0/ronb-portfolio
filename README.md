# Ron Araneta · portfolio

The personal site of Ron Araneta, a high-school builder making software for space science.

Live: [ne-tyr0.github.io/ronb-portfolio](https://ne-tyr0.github.io/ronb-portfolio/)

The portfolio before this one is kept whole at [/2026/](https://ne-tyr0.github.io/ronb-portfolio/2026/).

## The idea

The whole site is one workbench in 3D: a blue mat on dark felt, in warm window light, with the things that say who
Ron is lying on it. Look round it, and pick things up.

- **Laptop.** The work, in a working browser: Ronsole live, ORBIT playable, the blog, and the old portfolio in a tab.
- **Folder, phone, pass.** The portfolio's sheets, the ways to get in touch, and who Ron is.
- **And the rest.** Ronsole's handheld, a journal with the blog's posts, an ESP32 clock that tells the visitor's own
  time, a macropad of tools, two jars of beads, and a 3x3 that turns.

It opens as an ink drawing that turns real. Where a browser cannot draw it, the same content is plain text.

## Built with

- [Astro](https://astro.build) 7, static output, TypeScript strict
- [three.js](https://threejs.org) for the drawing, Rust (WebAssembly) for the motion
- Sound made in code, only from what a visitor touches
- Plain CSS: every colour, size, space, radius and duration comes from `src/styles/tokens.css`
- Self-hosted fonts from Fontsource, mainly Space Grotesk and Space Mono
- No UI framework, no paid services

## Measured

`npm run perf` on the built site, phone profile throttled like Lighthouse mobile (4x CPU, 150 ms RTT,
1.6 Mbps):

| Metric | The bench | The old portfolio | Budget |
| --- | --- | --- | --- |
| Largest Contentful Paint | 0.9 s | 1.4 s | 2.5 s |
| Cumulative Layout Shift | 0 | 0 | 0.1 |
| JavaScript, gzipped | 256 KB | 83 KB | 280 and 170 KB |
| A tap on the arm, to next paint | | 168 ms | 200 ms |

The bench's words and drawing are up first; the 3D code comes after them.

`npm run audit`: axe-core finds no WCAG 2.2 AA violations on any page at 1440 and 390 px. Text under the
arm's drawing is measured pixel by pixel (axe cannot see through the canvas). A keyboard pass checks the
skip link, that every Tab stop shows a focus ring, and that focus never gets trapped.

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
| `npm run contrast` | WCAG contrast of every colour pair the page uses |
| `npm run audit` | axe-core, contrast over imagery, keyboard pass (needs a build) |
| `npm run perf` | Performance budgets and the reduced-motion fallback (needs a build) |
| `npm run shoot` | Screenshots at 1440, 768 and 390 into `design/shots/` (needs a build) |
| `npm run og` | Regenerates the share image `public/og.jpg` (needs a build) |

The browser scripts drive an installed browser through `playwright-core`: Edge on Windows, Chrome
elsewhere. Set `BROWSER_CHANNEL` to choose.

## Layout

```
src/
  pages/          index (the bench), 2026 (the old portfolio), 404, specimen (the design system, unlisted)
  components/     the old portfolio, one file per part; bench/ for what is shown on the bench
  data/           the content, kept apart from the layout
  styles/         tokens.css (every design value), base.css
  scripts/        bench3d/ draws the bench; arm/ and the rest belong to the old portfolio
engine/           the bench's motion, in Rust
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
[design/log.md](design/log.md), and what holds today is in [DESIGN.md](DESIGN.md). Built with [Claude Code](https://claude.com/claude-code).
