# Put away

What the owner had taken off the bench (the home page; a draft at /drafts/bench/ until 2027-01-02), kept so any of it can come back.

## 2026-12-25

`bench-before-2026-12-25.tar.gz` is the whole draft as it was just before (page, scripts, engine source, meshes, surfaces, checks, tokens); `bench-before-2026-12-25.png` is how it looked. To bring one thing back, unpack the archive somewhere else and copy its part over: do not unpack it over the working files.

| Taken off | What it was | What it did for the site | Where it is in the archive |
|---|---|---|---|
| ORBIT | A globe on a stand with a luggage tag | The third Work project, its facts on the tag | things.ts `globe3`; words in src/data/missions.ts, unchanged |
| Kill switch | A red button on a black box | Looks only: Kill was not connected here yet | things.ts `extras` |
| Pyraminx, Megaminx, 7x7, Corner Helicopter 2x2 | Four puzzles before Cael | Cael held each one up | puzzles.ts `puzzle`; layout.js `PUZZLES`, `packCael` |
| The drink | A can, [your drink] | A placeholder for a favourite thing | things.ts `can3` |
| Say hello | A stamp, and the letter it stamped | The way to the message form (not connected yet) | things.ts `stamp3`, `letter3`; layout.js `pressed` |
| Logbook | A leather book that opened | The first entries were still to come | things.ts `book3` |
| Cael's info pad | A clipboard Cael held up | Who Cael is, and three posts from Ron Archive | things.ts `notes`; words in bench.astro `posts`, `CAEL` |
| Four robot colourings | Black arm, both silver, and so on | The arm is white now; only Cael's colour changes | paint.ts `ways` |

On 2026-12-26 the iced coffee became an iced matcha (desk.ts `matcha`); the coffee is in commit f8acb14.

On 2026-12-29 the zip bag of electronics came off, after a council of five reviewers: it hinted at hardware work the owner has not
done. It is in commit d2dbafe (desk.ts `bag`; layout.js `LOOSE.bag` and its two places).

The engine (Rust) can still stamp and hold puzzles up; nothing asks it to.

The site at large is not changed by any of this: ORBIT, Kill and the message form are all still on the live site.

The same day the five company stickers came off the laptop (ANTHROPIC, NASA, OPENAI, NVIDIA, SPACEX): beside the owner's work they
could be read as places they had worked with. They are in commit d2dbafe (laptop.ts `stickers`).

## 2026-12-30

The laptop's first screen, drawn as pictures with films of the projects (`src/scripts/bench3d/browser.ts`), gave way to a real one (`desktop.ts`). It is in git as of commit 164c4ac.

The same day the card box, the tape recorder and the receipt printer came off. They and the journal were four things that could
stand for Ron Archive, side by side to be compared; the owner picked the journal, with the blog's pictures in it.
`bench-before-2026-12-30.png` is how the four looked. All of it is in commit e886452: `cards.ts`, `tape.ts` and `printer.ts` whole;
in moves.js `BOX`, `TAPE` and `PRINTER` with what follows each; in layout.js their sizes (`KEEPS`) and places (`keeps`); their
checks in scripts/phase-check.mjs and their words in bench.astro. The view was a little wider for them (stills.js `HOLDS`), and on
the tall layout the arm and Cael stood one unit further back.

### The arm and Cael

The owner likes both, but a robot arm and a robot on the bench can read as things he has built, so they are off for now and kept
for later. The last commit with everything of theirs working is `fe4a8d7`; bench-before-robots-off.png shows it.

- `robots/`: `arm.ts`, `cael.ts` (their bodies on the page), `paint.ts`, `colours.ts` (Cael's coats), `models.ts`, `unpack.ts`,
  `robots.bin` (their meshes), and as they were: `layout.js` (where each stood, `pack()`), `arm-check.mjs`, `cael-check.mjs`,
  `phase-check.mjs` (with their real meshes).
- Still in `engine/`: how both move (`arm.rs`, `cael.rs`, exports `setup`, `pick`, `point`, `cael_*`) and how they are sculpted
  (`models/`; `npm run models` writes to `robots/robots.bin`).
- To bring them back: read `git show fe4a8d7:src/scripts/bench3d/index.ts` and `engine.ts` beside today's.
- What they did is done by the page now: Ronsole comes up by itself, the 3x3 lies on the bench and turns itself.

## 2026-12-31

The tools stood four ways side by side in Compare; the owner picked the keys (`keys.ts`). `tools/before.jpg` shows the other
three, the list under the phone, the pinout chart and the tool roll. The last commit with all four working is `41e138a`.

- `tools/paper.ts`: the list (`buildTools`, out of handset.ts) and the chart (`buildChart`, out of others.ts).
- `tools/roll.ts`: the roll, whole. The rest of it is in commit b5bfb0b (`git show b5bfb0b`): in moves.js `rolled`, `coil` and
  `strapAt`, in layout.js `ROLL`, in opens.ts `wide`, and `--b3-canvas` in tokens.css.
- With the list, the phone lay on it and stepped aside first: in 41e138a, layout.js `off` and `PHONES`, moves.js `phone`,
  opens.ts `off`.

## 2026-12-31: what was compared

The owner picked, and the Compare panel went with what was not picked. All of it is still in commit 7773a6d, whole and working
(`/drafts/bench/` there has the panel):

| What | Picked | Not picked | Where in 7773a6d |
|---|---|---|---|
| Idea | The bench with its drawing | The bench alone, the drawing alone | choices.ts, index.ts `drawings`, `tell` |
| Drink | Glass on a coaster | Glass alone, a whisked bowl, none | desk.ts `bowl` |
| About | The pass on its sling | A nameplate | others.ts; layout.js `PLATE`, `vary` |
| Portfolio | A folder | A drawing set | folder.ts `title`, `as` |
| Keys | Tall, with a window | Flat, toy, mixed | pads.ts `flat`, `toy`, `mixed` |
| On the keys | Marks, and a switch to names | (both kept) | |
| Mark colours | Always their own | Pale, or their own when pressed | caps.ts, keys.ts `paint` |
| Screens | Dark until pointed at or used | Always on | things.ts, handset.ts `rest` |
