// Mission files: the owner's projects. Owner-supplied facts only; anything missing stays [PLACEHOLDER]
// (AGENTS.md content rule). From the owner's answers of 2026-12-24 and their own repositories: Abante Minds' case study,
// ORBIT's proposal and code, Ronsole's readme. The first entry is open as Work opens. Work is what the owner can explain, the
// Lab what they play with: so Ronsole the site is here, and Ronsole the console is there. The owner works with Claude Code,
// and the roles say so (ORBIT's not asked yet).
export interface Mission {
  id: string; // anchor: #m-<id>
  name: string;
  line: string; // one line: what it is and who it is for
  about: string; // what is behind it, in a few sentences
  toy?: 'swing' | 'orbit'; // the small toy after it in its window (src/scripts/world/toys.ts)
  after?: string; // what the toy is after, if not the project itself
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
    id: 'abante-minds',
    name: 'Abante Minds',
    line: 'Grade 6 math practice that installs from the browser and works offline.',
    about: 'Short practice for learners on a phone, often without a reliable connection. Each topic is a path of small levels, and every answer gets a reply: a drawing when it is right, a hint when you are stuck, the steps when it is wrong.',
    play: 'Try a question.',
    status: 'In beta with a first group',
    role: 'Solo, with Claude Code',
    stack: 'JavaScript, a service worker',
    outcome: '13 topics, no account needed',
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
  {
    id: 'ronsole-site', // the Lab's console opens a window of its own, 'ronsole'
    name: 'Ronsole',
    line: 'A site of small games, each one its own cartridge.',
    about: 'Every game has its own shape, lettering and colours, and the site around them stays black, white and grey. Adding a game means adding one folder. The toy above is after Thwip, one of the games, where each web is a real pendulum.',
    toy: 'swing',
    after: 'Thwip, one of its games',
    play: 'Hold to swing. Let go to fly.',
    status: 'Live, still growing',
    live: true,
    role: 'Solo, with Claude Code',
    stack: 'Astro, JavaScript, some React',
    outcome: 'Thwip has 20 speedrun maps',
    year: '2026',
    links: [
      { name: 'Open Ronsole', href: 'https://ne-tyr0.github.io/ronsole/' },
      { name: 'See the code', href: 'https://github.com/ne-Tyr0/ronsole' },
    ],
  },
];
