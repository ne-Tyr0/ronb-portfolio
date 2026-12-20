// The sections in page order. The hero's header and the bar that follows the page both read this. Each is a view of
// its own behind the blast door (src/scripts/views.ts). The strip is laid out for three switches; contact is not one
// of them (the owner: not in the strip): the hero's Say hello stamp opens on the message form at the end of About.
export const sections = [
  { title: 'Work', id: 'work' },
  { title: 'Lab', id: 'lab' },
  { title: 'About', id: 'about' },
] as const;
