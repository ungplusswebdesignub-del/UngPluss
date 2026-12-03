// Helsides skjermbilder av bygget (dist/) i tre bredder. Feiler ved horisontal scroll.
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
let feil = 0;

try {
  for (const [navn, width, height] of flater) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.goto(url, { waitUntil: 'networkidle' });
    const forBred = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    if (forBred) {
      console.error(`${navn}: siden er bredere enn skjermen (horisontal scroll)`);
      feil++;
    }
    await page.screenshot({ path: `tests/shots/${navn}.png`, fullPage: true });
    console.log(`${navn}: tests/shots/${navn}.png`);
    await page.close();
  }
} finally {
  await browser.close();
  await new Promise((ferdig) => server.httpServer.close(ferdig));
}

process.exit(feil ? 1 : 0);
