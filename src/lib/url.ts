// Site-relative links that survive a base path: a GitHub Pages project site is served under /<repo>/,
// a custom domain or the other free hosts at /. BASE comes from the build environment (astro.config.mjs).
const base = import.meta.env.BASE_URL.replace(/\/$/, '');

/** url() is the home page; url('#missions'), url('favicon.svg') are under the base. */
export const url = (path = '') => `${base}/${path.replace(/^\//, '')}`;
