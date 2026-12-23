// Mission files: the owner's projects. Owner-supplied facts only; anything missing stays [PLACEHOLDER]
// (AGENTS.md content rule). Supplied so far: the three names, ORBIT's repository name, and that Thwip is
// in development. The first entry leads the section; Thwip leads because the hero's "Now building" names it.
export interface Mission {
  id: string; // anchor: #m-<id>
  name: string;
  alias?: string; // repository name, when it differs from the mission name
  line: string; // one line: what it is and who it is for. A DRAFT until the owner writes it (shown marked as one)
  thing: 'handheld' | 'lamp' | 'satellite'; // what it is in the workshop (src/scripts/world/things.ts)
  toy: 'swing' | 'notes' | 'globe'; // the stand-in toy in its window (src/scripts/world/toys.ts)
  play: string; // how to play it
  year: string;
  status: string;
  live?: boolean; // being built now: the status gets the live dot
  role: string;
  stack: string;
  outcome: string;
  repo?: string; // repository URL; left out until supplied, and the link shows as a placeholder
}

const TBD = '[PLACEHOLDER]';

// The lines are stand-ins the owner asked for (2026-12-23), to be replaced before the site is published.
export const missions: Mission[] = [
  { id: 'thwip', name: 'Thwip', line: 'A one-button swinging game for your browser.', thing: 'handheld', toy: 'swing', play: 'Hold to swing. Let go to fly.', status: 'In development', live: true, role: TBD, stack: TBD, outcome: TBD, year: '[YEAR]' },
  { id: 'abante-minds', name: 'Abante Minds', line: 'Turns loose notes into a map of ideas.', thing: 'lamp', toy: 'notes', play: 'Pull a note, the rest follow.', status: TBD, role: TBD, stack: TBD, outcome: TBD, year: '[YEAR]' },
  { id: 'orbit', name: 'ORBIT', alias: 'CS5E-Project', line: 'Watch real satellites pass over your own sky.', thing: 'satellite', toy: 'globe', play: 'Drag to turn it.', status: TBD, role: TBD, stack: TBD, outcome: TBD, year: '[YEAR]' },
];
