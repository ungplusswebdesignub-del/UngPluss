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
const browser = await chromium.launch();
const feil = [];

try {
  for (const [navn, width, height] of flater) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on('pageerror', (e) => feil.push(`${navn}: JS-feil: ${e.message}`));
    page.on('console', (m) => m.type() === 'error' && console.warn(`${navn}: konsoll: ${m.text()}`));
    await page.goto(url, { waitUntil: 'networkidle' });

    // Scroll gjennom siden som en besøkende, så alle reveals får fyre.
    await page.evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 2) {
        scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 120));
      }
      scrollTo(0, 0);
    });
    await page.waitForTimeout(900);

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

  // Redusert bevegelse: ingenting skal skjules eller animeres.
  const rolig = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  await rolig.goto(url, { waitUntil: 'networkidle' });
  const skjult = await rolig.evaluate(() => document.querySelectorAll('.vent').length);
  if (skjult) feil.push(`redusert bevegelse: ${skjult} element(er) er skjult`);
  await rolig.close();
} finally {
  await browser.close();
  await new Promise((ferdig) => server.httpServer.close(ferdig));
}

for (const f of feil) console.error(f);
process.exit(feil.length ? 1 : 0);
