// The sections in page order. The hero's header and the bar that follows the page both read this.
export const sections = [
  { title: 'Work', id: 'work' },
  { title: 'About', id: 'about' },
  { title: 'Contact', id: 'contact' },
] as const;

/** The sections draft (/drafts/sections/, DESIGN.md "Sections behind the door"): Lab out of About, and Contact a part of
 *  About rather than a section. The strip has room for three switches. */
export const draftSections = [
  { title: 'Work', id: 'work' },
  { title: 'Lab', id: 'lab' },
  { title: 'About', id: 'about' },
] as const;
