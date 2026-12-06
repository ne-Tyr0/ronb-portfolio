// Mission files: the owner's projects. Owner-supplied facts only; anything missing stays [PLACEHOLDER]
// (AGENTS.md content rule). Supplied so far: the three names, ORBIT's repository name, and that Thwip is
// in development. The first entry leads the section; Thwip leads because the hero's "Now building" names it.
export interface Mission {
  id: string; // anchor: #m-<id>
  name: string;
  alias?: string; // repository name, when it differs from the mission name
  line: string; // one line: the problem it solves and who it is for
  status: string;
  live?: boolean; // being built now: the status gets the live dot
  role: string;
  stack: string;
  outcome: string;
  repo?: string; // repository URL; left out until supplied, and the link shows as a placeholder
}

const TBD = '[PLACEHOLDER]';
const LINE = `${TBD} One line: the problem it solves and who it is for.`;

export const missions: Mission[] = [
  { id: 'thwip', name: 'Thwip', line: LINE, status: 'In development', live: true, role: TBD, stack: TBD, outcome: TBD },
  { id: 'abante-minds', name: 'Abante Minds', line: LINE, status: TBD, role: TBD, stack: TBD, outcome: TBD },
  { id: 'orbit', name: 'ORBIT', alias: 'CS5E-Project', line: LINE, status: TBD, role: TBD, stack: TBD, outcome: TBD },
];
