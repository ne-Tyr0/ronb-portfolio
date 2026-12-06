// Profile: the crew card and the profile sheet. Owner-supplied facts only; the rest is [PLACEHOLDER]
// (AGENTS.md content rule). Privacy: no school name, no location, no formal name.
const TBD = '[PLACEHOLDER]';

export const card = {
  name: 'Ron Araneta',
  role: 'Builder', // "A high-school builder making software for space science." (Phase 0)
  callsign: 'Romeo Alpha', // R.A. in the radio alphabet, from the domain shortlist. Provisional: owner may drop it.
  now: 'Thwip', // the mission the hero's "Now building" names
};

export const sheet: { label: string; value: string }[] = [
  { label: 'Education', value: 'High school' },
  { label: 'Long mission', value: 'Research software for space science' },
  { label: 'Learning', value: TBD },
  { label: 'Skills', value: TBD },
  { label: 'Awards', value: TBD },
  { label: 'CV', value: TBD },
];
