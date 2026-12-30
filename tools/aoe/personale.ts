// Build PERSONALE del gioco e della pagina di prova delle battaglie, con gli sprite di AoE: da non distribuire.
//   npm run build:personale  ->  dist-personale/fall-of-rome.html e battaglia.html (doppio clic, da file://)
// È separata da build:standalone, zip e catalogo, che non la vedono.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { build } from 'vite';

const OUT = 'dist-personale';
async function costruisci(pagina: string): Promise<string> {
  const r = await build({
    configFile: false, publicDir: false, logLevel: 'warn',
    build: { write: false, assetsInlineLimit: 0, modulePreload: false, rollupOptions: { input: pagina, external: [/^\/fonts\//] } },
  });
  const file = (Array.isArray(r) ? r[0] : r) as { output: { fileName: string; type: string; code?: string; source?: string | Uint8Array }[] };
  const testo = (fine: string) => {
    const o = file.output.find((f) => f.fileName.endsWith(fine));
    if (!o) throw new Error(`manca ${fine} nella build`);
    return o.code ?? String(o.source);
  };
  const css = testo('.css').replace(/url\((["']?)\/fonts\//g, 'url($1fonts/');
  const js = testo('.js').replace(/<\/script/gi, '<\\/script');
  const html = testo('.html')
    .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`)
    .replace(/<script type="module"[^>]*><\/script>/, '')
    .replace('</body>', () => `<script type="module">${js}</script></body>`);
  if (/(src|href)="\/assets\//.test(html)) throw new Error('Risorse non incorporate.');
  return html;
}
// Il gioco (index.html) prende il nome che ha nella versione distribuita.
const pagine = await Promise.all([['index.html', 'fall-of-rome.html'], ['battaglia.html', 'battaglia.html']].map(async ([da, a]) => [a, await costruisci(da)]));

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT);
for (const [nome, html] of pagine) writeFileSync(`${OUT}/${nome}`, html);
cpSync('public/fonts', `${OUT}/fonts`, { recursive: true });
if (existsSync('musica')) cpSync('musica', `${OUT}/musica`, { recursive: true });
if (existsSync('sounds')) cpSync('sounds', `${OUT}/sounds`, { recursive: true });
cpSync('soldati-originali', `${OUT}/soldati-originali`, { recursive: true });
cpSync('fortezza-romana', `${OUT}/fortezza-romana`, { recursive: true });
if (existsSync('public/stemmi')) cpSync('public/stemmi', `${OUT}/stemmi`, { recursive: true });
cpSync('public/sprites', `${OUT}/sprites`, { recursive: true }); // battaglie del gioco moderno
if (existsSync('aoe-locale')) cpSync('aoe-locale', `${OUT}/aoe-locale`, { recursive: true });
else console.warn('aoe-locale/ manca: omini disegnati come pedine. Lancia prima npm run aoe:atlanti.');
console.log(`${OUT}/fall-of-rome.html (gioco) e ${OUT}/battaglia.html (prova) pronti`);
