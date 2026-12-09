// @ts-check
import { defineConfig } from 'astro/config';

// The hero's shaders are written for people, with comments and spacing; the bundle ships them without.
// Inside the template literals that hold GLSL (they start with a precision line), comments and the spaces
// around punctuation go, lines are trimmed and joined, and preprocessor lines keep a line of their own.
// Nothing else is touched.
/** @type {import('vite').Plugin} */
const glsl = {
  name: 'minify-glsl',
  enforce: 'pre',
  transform(code, id) {
    const file = id.replace(/\\/g, '/');
    if (!file.endsWith('/src/scripts/hero/scene.ts') && !file.endsWith('/src/components/drafts/field.ts')) return null;
    // Lines split on CRLF too: a Windows checkout can have them, and a comment left in would swallow the rest.
    const minify = (/** @type {string} */ src) =>
      src
        .split(/\r?\n/)
        .map((l) => l.replace(/\/\/.*$/, '').replace(/\s+/g, ' ').trim())
        .filter(Boolean)
        .map((l) => (l.startsWith('#') ? `\n${l}\n` : l))
        .join(' ')
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        // No space around punctuation ('-' keeps its spaces, so 'a - -b' never becomes a decrement).
        .map((l) => (l.startsWith('#') ? l : l.replace(/ ?([=+*/<>!&|,;(){}?:]) ?/g, '$1')))
        .join('\n');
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
