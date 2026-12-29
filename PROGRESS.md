# PROGRESS

Where things stand. Keep this file under about 60 lines: when something is done, move its line to the top of "Done" in
[design/progress-log.md](design/progress-log.md), which holds everything before 2026-12-29. Do not read that file whole.

## Now
- The bench draft is live at https://ne-tyr0.github.io/ronb-portfolio/drafts/bench/. New on it: the owner's blog, Ron Archive, as four things side by side (card box, tape recorder, receipt printer, worn journal) and as the real site on the laptop. The owner compares the four and picks; the others then go to design/put-away.
- Also waiting for their verdict there: their own laptop with a screen that works, the new Ronsole and the iPhone 13 mini.
- The live site itself is unchanged since a1bbe82 (2026-12-25), and the owner is content with it.

## Next
1. The council's list for the bench (design/log.md "Bench: the council, and only what is the owner's"): the name in the headline, the work before the robots, the placeholders and the colour switch gone.
2. The rest of the site on the bench: the bar, the blast door, Kill, the message form, the letters' secret, the logbook, and what a browser without WebGL gets.

## Open, for the owner
- Which robots they plan to build, for a line marked as planned.
- Cael's colour: eight on a switch on the draft.
- The phone's wallpaper is a placeholder until the owner makes theirs: replace `wall-back.webp` and `wall-front.webp` in src/assets/bench (scripts/wallpaper.mjs).
- The tape over Abante Minds on the laptop comes off when its PC version is ready. A picture of the real crack in the phone's protector would let it be drawn as it is.
- Where Kill and the logbook go on the bench.
- A form service: Say hello cannot send yet (then set `endpoint` in src/data/transmit.ts).
- Things to send: a public photo, what the sling and the pass say (no school name), handwriting, favourite things, CV, awards, certificates, first logbook entries, why they made Ronsole.
- Whether ORBIT was built with Claude Code too; whether to link Abante Minds' app or code.
- A licence for the code: none yet, so all rights are reserved.

## Small things left
- The four things show the blog as it was at the last `npm run archive`: run it after new posts. The laptop always shows the real one.
- Roofed! and Chismis are on Ronsole's site, but not in src/data/ronsole.ts (the Lab's shelf and the handheld's film).
- README.md still describes the site as it was on 2026-12-15.
