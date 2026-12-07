// @ts-check
import { defineConfig } from 'astro/config';

// The hero's shaders are written for people, with comments and spacing; the bundle ships them without.
// Inside the template literals that hold GLSL (they start with a precision line), comments go, lines are
// trimmed and joined, and preprocessor lines keep a line of their own. Nothing else is touched.
/** @type {import('vite').Plugin} */
const glsl = {
  name: 'minify-glsl',
  enforce: 'pre',
  transform(code, id) {
    if (!id.replace(/\\/g, '/').endsWith('/src/scripts/hero/scene.ts')) return null;
    const minify = (/** @type {string} */ src) =>
      src
        .split('\n')
        .map((l) => l.replace(/\/\/.*$/, '').replace(/\s+/g, ' ').trim())
        .filter(Boolean)
        .map((l) => (l.startsWith('#') ? `\n${l}\n` : l))
        .join(' ')
        .replace(/ ?\n ?/g, '\n')
        .replace(/\n+/g, '\n')
        .trim();
    return { code: code.replace(/`\s*(precision highp float;[^`]*)`/g, (_, src) => `\`${minify(src)}\``), map: null };
  },
};

// The deploy sets SITE (the public origin, e.g. https://name.github.io) and BASE (the path the site is
// served under, e.g. /ronb-portfolio for a GitHub Pages project site; / for a custom domain or any host
// that serves from the root). Locally both are unset: no canonical URL, served at /.
export default defineConfig({
  site: process.env.SITE || undefined,
  base: process.env.BASE || '/',
  devToolbar: { enabled: false },
  vite: { plugins: [glsl] },
});
