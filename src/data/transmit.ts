// Transmit: the contact form and the other channels. Privacy: no raw email on the page; the form
// forwards messages instead.
// Forwarding is on hold (owner, 2026-12-06): no form service yet. While endpoint is unset the form renders
// disabled, with an Offline notice before it. To go live, set endpoint to the service's form URL, then add any
// hidden field or spam trap that service requires in src/components/About.astro.
export const endpoint: string | undefined = undefined;

// Channels the owner has named: GitHub (the project repositories; picked 2026-12-23), Instagram (creative
// posts), LinkedIn and a CV. Links stay out until supplied.
export const channels: { name: string; href?: string }[] = [
  { name: 'GitHub', href: 'https://github.com/ne-Tyr0' },
  { name: 'LinkedIn', href: 'https://www.linkedin.com/in/ron-araneta/' },
  { name: 'Instagram', href: 'https://www.instagram.com/ne_tyr0/' },
  // Not ready yet (owner, 2026-12-24): { name: 'CV' }
];
