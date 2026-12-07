// The design drafts load the site's fonts from a fonts/ folder beside each page (http, not file://: browsers
// refuse fonts across file:// origins). Those copies come from node_modules and are not committed, so after a
// fresh clone and `npm install`, run: node design/tools/copy-fonts.mjs
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const design = join(dirname(fileURLToPath(import.meta.url)), '..');
const modules = join(design, '..', 'node_modules');
const fonts = [
  '@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2',
  '@fontsource/fragment-mono/files/fragment-mono-latin-400-normal.woff2',
  '@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2',
  '@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2',
];
for (const draft of ['frames', 'black-hole', 'navigation', 'look', 'nav-mockup']) {
  const to = join(design, draft, 'fonts');
  mkdirSync(to, { recursive: true });
  for (const f of fonts) copyFileSync(join(modules, f), join(to, f.split('/').pop()));
  console.log(`${draft}/fonts: ${fonts.length} files`);
}
