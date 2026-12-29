# Ron Araneta · portfolio

The personal site of Ron Araneta, a high-school builder making software for space science.

Live: [ne-tyr0.github.io/ronb-portfolio](https://ne-tyr0.github.io/ronb-portfolio/)

Status: rebuilt as one dark, monochrome page (2026-12-15). The Work and About sections are plain versions
on the current content until their own designs land; project content is still marked `[PLACEHOLDER]`.

## The idea

One page, one dark mode, monochrome: a near-black (#161616) and a near-white (#e9e9e9), neither at the
extreme, and the greys between them. No accent colour.

- **Hero.** A robot arm bolted to the left wall, drawn live in ink from the owner's sketch. It follows the
  pointer joint by joint, grips on a click, picks up the SIM card on its bench, and reaches for the links in
  the header. Arrow keys and Space drive it too. Save-Data or reduced motion get the arm
  drawn once, at rest.
- **Work, About, and the footer** with the message form.

## Built with

- [Astro](https://astro.build) 7, static output, TypeScript strict
- Plain CSS: every colour, size, space, radius and duration comes from `src/styles/tokens.css`
- The arm on one 2D canvas, drawn only while something moves
- Self-hosted fonts from Fontsource: Archivo and Fragment Mono
- No UI framework and no third-party JavaScript in the page; no paid services

## Measured

`npm run perf` on the built site, phone profile throttled like Lighthouse mobile (4x CPU, 150 ms RTT,
1.6 Mbps):

| Metric | Result | Budget |
| --- | --- | --- |
| Largest Contentful Paint | 1.4 s | 2.5 s |
| Cumulative Layout Shift | 0 | 0.1 |
| A tap on the arm, to next paint | 160 ms | 200 ms |
| JavaScript on the landing page, gzipped | 16.1 KB | 170 KB |

On a desktop at 1440 x 900 the arm follows the pointer at 59 fps.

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
  pages/          index (the one-page site), 404, specimen (the design system, unlisted)
  components/     one file per part: Hero, Work, About, Footer, Nav (the bar that follows the page), Intro
  data/           the content, kept apart from the layout
  styles/         tokens.css (every design value), base.css
  scripts/arm/    the robot arm: its rig, its ink, its SIM card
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
