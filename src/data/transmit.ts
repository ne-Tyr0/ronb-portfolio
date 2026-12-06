// Transmit: the contact form and the other channels. Privacy: no raw email on the page; the form
// forwards messages instead.
// Forwarding is on hold (owner, 2026-12-06): no form service yet. While endpoint is unset the form renders
// disabled, with the Remove Before Flight tag pinned to its button. To go live, set endpoint to the
// service's form URL, then add any hidden field or spam trap that service requires in Transmit.astro.
export const endpoint: string | undefined = undefined;

// Channels the owner has named: GitHub (the project repositories) and Instagram (creative posts).
// Links stay out until supplied.
export const channels: { name: string; href?: string }[] = [{ name: 'GitHub' }, { name: 'Instagram' }];
