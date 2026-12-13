// Helsides skjermbilder av bygget (dist/) i tre bredder. Kjør npm.cmd run build først.
// Feiler ved horisontal scroll, JS-feil, eller innhold som blir sittende usynlig etter scroll-reveal.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { preview } from 'vite';

const flater = [
  ['desktop', 1440, 900],
  ['nettbrett', 820, 1180],
  ['mobil', 390, 844],
];

mkdirSync('tests/shots', { recursive: true });
const server = await preview({ preview: { port: 4173 } });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const feil = [];

try {
  for (const [navn, width, height] of flater) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.addInitScript(() => sessionStorage.setItem('ungpluss-oppstart', '1')); // uten oppstartsskjermen
    page.on('pageerror', (e) => feil.push(`${navn}: JS-feil: ${e.message}`));
    page.on('console', (m) => m.type() === 'error' && console.warn(`${navn}: konsoll: ${m.text()}`));
    await page.goto(url, { waitUntil: 'networkidle' });

    // Scroll gjennom siden som en besøkende, så alle reveals får fyre.
    await page.evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 2) {
        scrollTo({ top: y, behavior: 'instant' }); // ikke myk rulling: den når ikke fram før neste steg
        await new Promise((r) => setTimeout(r, 120));
      }
      scrollTo(0, 0);
    });
    await page.waitForTimeout(900);
    // 3D-heroen: vent til laptop og telefon er lastet (eller mangler) og alt står stille.
    await page.waitForFunction(() => {
      const l = document.querySelector('canvas.helt-3d');
      return !l || (['klar', 'mangler'].includes(l.dataset.enheter) && !l.hasAttribute('data-tegner'));
    }, null, { timeout: 60000 });

    const sjekk = await page.evaluate(() => ({
      forBred: document.documentElement.scrollWidth > innerWidth,
      skjult: document.querySelectorAll('[data-reveal].vent').length,
    }));
    if (sjekk.forBred) feil.push(`${navn}: siden er bredere enn skjermen (horisontal scroll)`);
    if (sjekk.skjult) feil.push(`${navn}: ${sjekk.skjult} element(er) ble sittende usynlige etter scrolling`);

    await page.screenshot({ path: `tests/shots/${navn}.png`, fullPage: true });
    console.log(`${navn}: tests/shots/${navn}.png`);
    await page.close();
  }
} finally {
  await browser.close();
  await new Promise((ferdig) => server.httpServer.close(ferdig));
}

for (const f of feil) console.error(f);
process.exit(feil.length ? 1 : 0);
