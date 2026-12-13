import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { manglendeBilder } from '../vite.config';

const html = readFileSync('index.html', 'utf8');
const css = readFileSync('src/style.css', 'utf8');
const synligTekst = html
  .replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, ' ')
  .replace(/<[^>]+>/g, ' ');
const attributtTekst = [...html.matchAll(/\s(?:alt|aria-label|content|title)="([^"]*)"/g)].map((m) => m[1]);

describe('innhold', () => {
  it('har e-post og alle sosiale kanaler', () => {
    for (const lenke of [
      'mailto:Ungplusswebdesignub@gmail.com',
      'https://www.facebook.com/profile.php?id=61596279431928',
      'https://www.instagram.com/ungplusswebdesignub/',
      'https://www.tiktok.com/@ungpluss?lang=en',
      'https://www.youtube.com/@Ung-PlussUB',
    ]) {
      expect(html).toContain(`href="${lenke}`);
    }
  });

  it('lenker til Furefjellet, og alle bilder den viser (også via visningsknappene) finnes i public/', () => {
    expect(html).toContain('href="https://ungplusswebdesignub-del.github.io/Furefjellet/"');
    const bilder = [...html.matchAll(/(?:src|data-pc|data-mobil)="(assets\/furefjellet\/[^"]+)"/g)].map((m) => m[1]);
    expect(new Set(bilder)).toEqual(
      new Set(
        ['01-hero-desktop.png', '02-3d-utforsk.png', '03-delomrade-panel.png', '04-mobil-hero.png', '05-mobil-3d.png', '06-mobil-delomrade.png', 'qr-furefjellet.svg'].map(
          (f) => `assets/furefjellet/${f}`,
        ),
      ),
    );
    // QR-koden er valgfri: byggesteget fjerner QR-blokken til filen er lagt inn.
    for (const bilde of bilder.filter((b) => !b.includes('qr-'))) {
      expect(existsSync(`public/${bilde}`), `mangler public/${bilde}`).toBe(true);
    }
  });

  it('3D-modellene er gyldige GLB-filer og holder seg innenfor størrelsesbudsjettet', () => {
    for (const [fil, maksKB] of [['laptop.glb', 350], ['telefon.glb', 100], ['laptop-taster.png', 100]] as const) {
      const sti = `public/assets/3d/${fil}`;
      expect(existsSync(sti), `mangler ${sti} – kjør npm.cmd run modeller`).toBe(true);
      const innhold = readFileSync(sti);
      if (fil.endsWith('.glb')) expect(innhold.subarray(0, 4).toString()).toBe('glTF');
      expect(innhold.length / 1024, `${fil} er for stor`).toBeLessThan(maksKB);
    }
  });

  it('bilder som mangler blir plassholdere, og QR-blokken fjernes til QR-filen finnes', () => {
    const ingen = manglendeBilder(html, () => false);
    expect(ingen).not.toMatch(/<img[^>]+assets\/furefjellet/);
    expect(ingen).toContain('class="skjerm mangler"');
    expect(ingen).not.toContain('class="qr"');

    const bareQrMangler = manglendeBilder(html, (f) => !f.startsWith('qr-'));
    expect(bareQrMangler).not.toContain('class="qr"');
    expect(bareQrMangler).not.toContain('mangler"');

    const qrSomPng = manglendeBilder(html, (f) => f !== 'qr-furefjellet.svg');
    expect(qrSomPng).toContain('src="assets/furefjellet/qr-furefjellet.png"');
  });

  it('bruker ingen oransje – handlingsfargen er petrol, markeringer på mørk bunn er turkis', () => {
    const kilder = [css, html, readFileSync('public/favicon.svg', 'utf8'), readFileSync('src/terreng.ts', 'utf8'), readFileSync('src/enheter.ts', 'utf8')];
    for (const kilde of kilder) expect(kilde).not.toMatch(/korall|#ff6b35/i);
    expect(css).toMatch(/\.knapp-primar\s*\{[^}]*background:\s*var\(--petrol\)/);
  });

  it('har prisene fra forretningsplanen', () => {
    expect(html).toMatch(/<span>fra<\/span> 5&nbsp;000 <span>kr<\/span>/);
    expect(html).toMatch(/<span>fra<\/span> 12&nbsp;000 <span>kr<\/span>/);
    expect(html).toContain('href="#priser"');
  });

  it('nevner hele teamet', () => {
    expect(synligTekst).toContain('Nathaniel, Oscar og Leonard');
  });

  it('bruker norsk typografi i synlig tekst', () => {
    for (const tekst of [synligTekst, ...attributtTekst]) {
      expect(tekst).not.toMatch(/"/); // bruk «»
      expect(tekst).not.toMatch(/\s-{1,2}\s/); // bruk –
      expect(tekst).not.toMatch(/—/); // bruk –, ikke em-strek
    }
  });
});

describe('bevegelse', () => {
  const tillatt = new Set(['opacity', 'transform', 'none']);

  it('overganger animerer bare transform og opacity', () => {
    const egenskaper = [...css.matchAll(/transition:\s*([^;]+);/g)].flatMap((m) => m[1].split(',').map((del) => del.trim().split(/\s+/)[0]));
    expect(egenskaper.length).toBeGreaterThan(0);
    expect(egenskaper.filter((e) => !tillatt.has(e))).toEqual([]);
  });

  it('keyframes animerer bare transform og opacity', () => {
    const blokker = [...css.matchAll(/@keyframes\s+[\w-]+\s*\{([\s\S]*?)\n\}/g)].map((m) => m[1]);
    expect(blokker.length).toBeGreaterThan(0);
    const egenskaper = blokker.flatMap((b) => [...b.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1]));
    expect(egenskaper.filter((e) => !tillatt.has(e))).toEqual([]);
  });

  it('animasjonene er alltid på – ingen bryter eller systeminnstilling skrur dem av', () => {
    expect(css).not.toContain('prefers-reduced-motion');
    expect(css).not.toMatch(/(animation|transition):\s*none !important/);
    expect(html).not.toContain('bevegelse-bryter');
  });
});
