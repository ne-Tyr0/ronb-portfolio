// @ts-check
import { defineConfig } from 'astro/config';

// The deploy sets SITE (the public origin, e.g. https://name.github.io) and BASE (the path the site is
// served under, e.g. /ronb-portfolio for a GitHub Pages project site; / for a custom domain or any host
// that serves from the root). Locally both are unset: no canonical URL, served at /.
export default defineConfig({
  site: process.env.SITE || undefined,
  base: process.env.BASE || '/',
  devToolbar: { enabled: false },
});
