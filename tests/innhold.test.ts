import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const html = readFileSync('index.html', 'utf8');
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

  it('lenker til Furefjellet og har plassholdere for Oscars filer', () => {
    expect(html).toContain('href="https://ungplusswebdesignub-del.github.io/Furefjellet/"');
    for (const fil of ['01-hero-desktop.png', '02-3d-utforsk.png', '03-delomrade-panel.png', '04-mobil-hero.png', 'qr-furefjellet.svg']) {
      expect(html).toContain(`src="furefjellet/${fil}"`);
    }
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

  it('feiler på feil typografi (selvsjekk)', () => {
    expect('han sa "hei" - ok').toMatch(/\s-{1,2}\s/);
  });
});
