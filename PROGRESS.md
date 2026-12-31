# PROGRESS

Where things stand. Keep this file under about 60 lines: when something is done, move its line to the top of "Done" in
[design/progress-log.md](design/progress-log.md), which holds everything before 2026-12-29. Do not read that file whole.

## Now
- **Waiting for the owner's look, in a draft pull request from `claude/sweet-lamport-ff1ce8`** (2026-12-31, not on the live site): the journal as a clear ring binder with scrapbook pages, the tools as a macropad, and names or logos on its keys. To pick in Compare: the pad's body (Mix is shown first, Claude's pick), the logo colours, and what the keys start with. Why each: design/log.md, "Bench: the binder and the macropad".
- The bench draft is live at https://ne-tyr0.github.io/ronb-portfolio/drafts/bench/, without the robots, closer together, with the ESP32 clock and a Compare panel.
- **Waiting for the owner's pictures.** design/templates has one template for each of 36 things, sheets for their handwriting, the words, and what is on each thing now. Nothing loads by itself: when one comes (in `design/templates/filled/` under its number, or pasted in the chat), flatten a photographed sheet by its four black corners, take the light blue out, put it in src/assets/bench, draw it where the table's last column says, look at it, and commit each by itself. The handwriting becomes a font file.
- The tools are nine keys (owner: "Keys", 2026-12-31), now on a macropad. The list, the pinout chart and the tool roll are put away in design/put-away/tools.
- Paused on the owner's "Not yet": the council's larger headline (`.lede h1` clamp(1.25rem, min(2.7vw, 4.3vh), 3rem); on an upright phone clamp(1.0625rem, min(6.2vw, 2.9vh), 2.25rem) and `.lede` inset-inline var(--margin)). Good at 1280x800, 390x844, 360x640, 768x1024; the other sizes are not checked.
- The live site itself is unchanged since a1bbe82 (2026-12-25), and the owner is content with it.

## Next
1. What the owner picks in Compare, then the panel goes. The council's pick: Both, with the drawing set, the nameplate and no coaster.
2. The rest of the site on the bench: the bar, the blast door, Kill, the message form, the letters' secret, the logbook, and what a browser without WebGL gets.

## Open, for the owner
- Which robots they plan to build, for a line marked as planned.
- Screens on the bench: dark until used, or always on. What ORBITALIS is. Whether "space science" in the headline has a project behind it, or the headline changes.
- The phone's wallpaper is a placeholder until the owner makes theirs: replace `wall-back.webp` and `wall-front.webp` in src/assets/bench (scripts/wallpaper.mjs).
- The tape over Abante Minds on the laptop comes off when its PC version is ready. A picture of the real crack in the phone's protector would let it be drawn as it is.
- Where Kill and the logbook go on the bench.
- A form service: Say hello cannot send yet (then set `endpoint` in src/data/transmit.ts).
- Things to send: a public photo, what the sling and the pass say (no school name), handwriting, favourite things, CV, awards, certificates, first logbook entries, why they made Ronsole.
- Whether ORBIT was built with Claude Code too; whether to link Abante Minds' app or code.
- A licence for the code: none yet, so all rights are reserved.

## Small things left
- The journal shows the blog as it was at the last `npm run archive`: run it after new posts. The laptop always shows the real one.
- Roofed! and Chismis are on Ronsole's site, but not in src/data/ronsole.ts (the Lab's shelf and the handheld's film).
- README.md still describes the site as it was on 2026-12-15.
