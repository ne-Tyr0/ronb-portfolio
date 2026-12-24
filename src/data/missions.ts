// Mission files: the owner's projects. Owner-supplied facts only; anything missing stays [PLACEHOLDER]
// (AGENTS.md content rule). From the owner's answers of 2026-12-24 and
// their own repositories: Thwip's readme, Abante Minds' case study, and ORBIT's proposal and code. The first entry leads the section; Thwip leads because the hero's "Now building" names it.
export interface Mission {
  id: string; // anchor: #m-<id>
  name: string;
  line: string; // one line: what it is and who it is for
  about: string; // what is behind it, in a few sentences
  toy?: 'swing' | 'orbit'; // the small toy after it in its window (src/scripts/world/toys.ts)
  play: string; // how to play it
  year: string;
  status: string;
  live?: boolean; // being built now: the status gets the live dot
  role: string;
  stack: string;
  outcome: string;
  links?: { name: string; href: string }[]; // ORBIT's repository isn't linked yet
}

export const missions: Mission[] = [
  {
    id: 'thwip',
    name: 'Thwip',
    line: 'Swing across the city on a web. The trick is letting go.',
    about: 'One button does everything: it webs a ring to swing from, or pins an enemy to a wall. Each web is a real pendulum, so the speed you carry in is the speed you fly out with. The art and the sound are all made in code, with no asset files.',
    toy: 'swing',
    play: 'Hold to swing. Let go to fly.',
    status: 'Playable, still in development',
    live: true,
    role: 'Solo, design and code',
    stack: 'JavaScript, HTML canvas, Web Audio',
    outcome: 'Three modes, 20 speedrun maps',
    year: '2026',
    links: [
      { name: 'Play Thwip', href: 'https://ne-tyr0.github.io/ronsole/play/thwip/' },
      { name: 'See the code', href: 'https://github.com/ne-Tyr0/Thwip' },
    ],
  },
  {
    id: 'abante-minds',
    name: 'Abante Minds',
    line: 'Grade 6 math practice that installs from the browser and works offline.',
    about: 'Learners preparing for an entrance exam need short practice on a phone, often without a reliable connection. So each topic is a path of small levels, and every answer gets a reply: a drawing when it is right, a hint when you are stuck, the steps when it is wrong. There is no account. Progress stays on the phone.',
    play: 'Try a question.',
    status: 'In beta testing with a first group',
    role: 'Solo, design and code',
    stack: 'JavaScript, a service worker for offline use',
    outcome: '13 topics, from decimals to probability',
    year: '2026',
  },
  {
    id: 'orbit',
    name: 'ORBIT',
    line: 'Pick a launch speed, and see if your spacecraft stays in orbit.',
    about: 'In a textbook the numbers are fixed. In ORBIT you choose the speed, launch, and see how far off you were. The first version runs in a terminal, with three tries a mission and a leaderboard. Next come drawn orbits, and mass and distance to change too.',
    toy: 'orbit',
    play: 'Drag to set the speed. Let go to launch.',
    status: 'First version playable, in development',
    role: 'One of a team of two',
    stack: 'Python, with Pygame next',
    outcome: 'Four missions: Earth, the Moon, Mars, Venus',
    year: '2026',
  },
];
