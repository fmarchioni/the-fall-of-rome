// Turns the Vite build (dist/) into a page that works when opened with a double
// click (file://): browsers refuse to load module scripts from separate files
// there, so JS and CSS are inlined. The font stays a separate, unmodified file
// next to the page, as its license asks (no renaming, no conversion):
//   npm run build:standalone   ->   dist-standalone/fall-of-rome.html
//                                    dist-standalone/fonts/C64_Pro_Mono-STYLE.woff2
//                                    dist-standalone/fonts/license.txt
//                                    dist-standalone/sprites/<unit>/<pose>.png

import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const DIST = 'dist';
const OUT_DIR = 'dist-standalone';
const OUT = join(OUT_DIR, 'fall-of-rome.html');
const FONTS = join(OUT_DIR, 'fonts');

rmSync(OUT_DIR, { recursive: true, force: true });
mkdirSync(FONTS, { recursive: true });

let html = readFileSync(join(DIST, 'index.html'), 'utf8');
const local = (url: string) => join(DIST, url.replace(/^\//, ''));

// Stylesheet inlined; the font URL becomes relative to the page and the file is copied as is.
html = html.replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/, (_, href: string) => {
  const css = readFileSync(local(href), 'utf8').replace(/url\(["']?\/fonts\/([^)"']+\.woff2)["']?\)/g, (_m, font: string) => {
    copyFileSync(local(`/fonts/${font}`), join(FONTS, basename(font)));
    return `url(fonts/${font})`;
  });
  return `<style>\n${css}\n</style>`;
});
copyFileSync(join('public', 'fonts', 'C64_TrueType-license.txt'), join(FONTS, 'license.txt'));
// Battle sprites: loaded by relative path, so they sit next to the page.
if (existsSync(join(DIST, 'sprites'))) cpSync(join(DIST, 'sprites'), join(OUT_DIR, 'sprites'), { recursive: true });

// Music is for local play only (rights not checked): the distributed page is silent.
html = html.replace(/\s*<script src="musica\/musica\.js"><\/script>/, '');

// Script: inline module (no fetch, so it runs from file://). "</script" must not
// appear inside the code or it would close the tag early.
html = html.replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/, (_, src: string) => {
  const js = readFileSync(local(src), 'utf8').replace(/<\/script/gi, '<\/script');
  return `<script type="module">\n${js}\n</script>`;
});

if (/(src|href)="\/(assets|fonts)\//.test(html) || /url\(\/fonts\//.test(html)) {
  throw new Error('Some resources were not inlined.');
}

writeFileSync(OUT, html);
console.log(`${OUT}: ${(Buffer.byteLength(html) / 1024).toFixed(0)} KB, font in ${FONTS}`);
