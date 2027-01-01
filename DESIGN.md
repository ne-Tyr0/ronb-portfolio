# DESIGN

What holds today, in short. The whole decision log, with reasons, rejected drafts and measurements, is
[design/log.md](design/log.md): about 100,000 tokens, so never read it whole.

**Finding a decision.** A comment in the code that says `DESIGN.md "Some title"` means the section with that title in
design/log.md. List the titles with `grep -n "^##" design/log.md`, then read only that section's lines.

**Adding one.** A new decision goes at the end of design/log.md, under its own title: what the owner asked and picked,
what was decided and why, what was checked, what is open. Change this file only when something here stops being true.

## Rules
- Only facts the owner supplied. [PLACEHOLDER] for what is missing. No school, no location; contact by form, never a raw email.
- Free static hosting only. No paid fonts, APIs or services.
- Budgets: LCP under 2.5 s, CLS under 0.1, INP under 200 ms, 170 KB of script on the landing page, 60 pictures a second.
- Every design value comes from src/styles/tokens.css.
- Every page fits every screen, from 360 to 3440 across and on a phone's side.
- A reference gives its mechanics, never its code, pictures or words.

## The old portfolio (/2026/)
The home page until 2027-01-02, kept whole. Out of search engines; a link leads back to the bench, except inside the laptop.
- **Look.** One dark mode in a near-black (#161616) and a near-white (#e9e9e9); blue only on the Lab's mat and the big blocks. Space Grotesk and Space Mono. Everything is drawn in one ink hand. The old-screen texture is a still picture.
- **Views.** Home, Work, Lab and About behind a blast door. An arm presses every switch, each view its own; About's is a signal from a satellite dish. A trip takes its whole time, about 6 s.
- **Home.** The ink arm on a full-screen stage, behind ARANETA, where the parts of it that touch the name glitch. RON is solid; its letters come off and are a puzzle in the Lab.
- **Work** is what the owner can explain unaided: Abante Minds, ORBIT, Ronsole. Windows go into their own icon and out of it. **Lab** is what they play with: pieces are picked up off the mat and laid back.
- **Ending.** The page turns into SAY HELLO, with the message form.
- **Kill** asks first, then crashes the site into a game. Still mode serves reduced motion and Save-Data.

## The bench (the home page since 2027-01-02)
- **Ways to the old portfolio**: "Old portfolio" in the header, the laptop's tab, and /2026/. Old links to the home page's views (#work, #lab, #about, #contact, ?kill) are sent on to it.
- **Words first.** The headline, the links and the ink drawing are up before the 3D code is asked for. Budget 280 KB of JavaScript (three.js is most of it); the old portfolio keeps 170.
- The whole site as one real place: endless dark felt in warm window light, a blue cloth mat, no table. Low and close at first, then free to look round.
- No robots for now: the arm and Cael are put away for later, as they could be read as things the owner has built. Things lie close together on the mat; Ronsole comes up by itself and the 3x3 turns itself.
- The owner's first ESP32 project: a real 30-pin DevKit V1 wired to a 0.96 inch screen with the visitor's own time, plugged into the laptop, beside its closed box. The jumper wires push on to its pins from below (`clock.ts`); they hang by weight, rest on what is under them, and sway when the pointer passes (`wires.ts`). Still under reduced motion.
- The mat is a drawing: a ruler in real centimetres, captions, and the planets where they stand on the day, round the drink.
- **The tools** are nine keys on a tall macropad with a window (`keys.ts`, `pad.ts`, caps in `caps.ts`, marks in `logos.ts`). Held up beside the clock, a pressed key clicks down and the clock's screen types the tool's name and what it is: no projects, nothing that needs context. What Ron learns next is a switch without a cap. The slide switch on the pad and the button below roll the caps from logo to name. Logos keep their own colours.
- **Screens** are dark until pointed at or used, and go dark again after.
- Everything that can be the owner's own has a template and its present placeholder in design/templates (`node scripts/templates.mjs`).
- Laptop (Work), folder, phone (contacts) and pass open by themselves. Two bead jars rattle. Real sizes; a unit is 5 cm.
- The laptop and phone are the owner's own, as they are today, wear and all: a Vivobook 16 (X1605VA) with its stickers, an iPhone 13 mini in Midnight under a cracked protector. The Ronsole is a machine of our own, dark until it is pointed at or held.
- The site as it was before the bench is at `/2026/` (`src/pages/2026.astro`) and in a tab on the laptop. It is fetched when first looked at, and let go of when its tab is left. When the bench becomes the home page, index.astro's content moves there.
- Sound: only what a visitor touches, never music, never by itself. The macropad (deep and soft), the cube (a light magnetic one), the bead jars, the journal and the laptop's lid, each at the moment it is seen to happen; the rest is silent. Made in code (`thock.ts`, what it is; `sound.ts`, when), on from the first touch. "Sound" in the top corner turns it off, and is remembered.
- The laptop's screen is page, not picture, pinned to the glass: Ronsole live, ORBIT playable (`orbit.ts`, the owner's Python line for line), Abante Minds under tape until its PC version is ready. On a phone each opens over the whole page.
- The owner's blog, Ron Archive: live on the laptop (only under the live address), and as a clear ring binder with its newest posts (`binder.ts`, `journal.ts`). Posts are typed, notes are by hand. The left page is a scrapbook (`scraps.ts`): torn vellum, tapes, prints, card, red film. Its pictures are the owner's own or NASA's in the public domain (src/assets/bench/SOURCES.md), nothing else. With one page showing, as on a phone, the print goes under the words. Touching a picture leans in to it.
- three.js draws; the motion is Rust. Nothing may go through anything else, and a held thing is visibly gripped.
- Opens drawn, then real: the ink drawing is a picture that is there at once, drawn on while the bench is being built; then the light spreads out of it for about 3 s while nothing stirs. After anything there or the camera moves: `node scripts/ink-stills.mjs` between two builds.
- Nothing on it may hint at work or ties the owner does not have.
- Taken off, and how to bring it back: design/put-away/README.md.

## What the owner has turned down
- Fades and things that appear out of nowhere. Jittery motion or texture. Motion that only runs by itself or with the scroll.
- Loose things to throw about with no purpose. Orange. Rounded, toy-like interfaces. Several weak drafts instead of one finished one.
