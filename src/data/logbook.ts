// Logbook: short notes on what the owner is building and learning. No entries supplied yet, so every field
// is a placeholder (AGENTS.md content rule). Newest first. When real entries exist this becomes an MDX
// content collection with a page per entry, and href points at it.
export interface Entry {
  no: number;
  date: string;
  title: string;
  summary: string;
  href?: string;
}

export const entries: Entry[] = [3, 2, 1].map((no) => ({
  no,
  date: '[DATE]',
  title: '[PLACEHOLDER] Entry title',
  summary: '[PLACEHOLDER] A line or two on what was built or learned.',
}));
