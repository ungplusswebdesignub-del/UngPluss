import { existsSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

const bildemappe = 'public/assets/furefjellet/';

// Furefjellet-bilder som ikke er lagt inn ennå, skal aldri gi ødelagte bildeikoner eller 404 i konsollen:
// et skjermbilde som mangler blir en plassholder med filnavnet, og QR-blokken fjernes til en QR-fil finnes.
export function manglendeBilder(html: string, finnes = (fil: string) => existsSync(bildemappe + fil)): string {
  const qr = ['qr-furefjellet.svg', 'qr-furefjellet.png'].find(finnes);
  html = qr ? html.replaceAll('qr-furefjellet.svg', qr) : html.replace(/\s*<figure class="qr">[\s\S]*?<\/figure>/, '');
  return html.replace(
    /(<(?:div|button)[^>]*class="skjerm[^"]*)("[^>]*data-fil="([^"]+)"[^>]*>)\s*<img[^>]*>/g,
    (hele, start: string, slutt: string, fil: string) => (finnes(fil) ? hele : `${start} mangler${slutt}`),
  );
}

const bildePlugin: Plugin = { name: 'manglende-bilder', transformIndexHtml: (html) => manglendeBilder(html) };

// base må matche reponavnet: siden ligger på ungplusswebdesignub-del.github.io/UngPluss/
export default defineConfig({
  base: '/UngPluss/',
  plugins: [bildePlugin],
  // 3D-heroen (Three.js med GLB-laster, ca. 160 kB gzip) ligger i en egen fil som lastes etter første maling.
  build: { chunkSizeWarningLimit: 700 },
});
