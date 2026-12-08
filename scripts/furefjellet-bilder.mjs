// Tar porteføljebildene av live-siden til Furefjellet: npm.cmd run bilder
// Oscars egne filer med samme navn kan erstatte disse når som helst.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const url = 'https://ungplusswebdesignub-del.github.io/Furefjellet/';
const mappe = 'public/assets/furefjellet';
mkdirSync(mappe, { recursive: true });

const browser = await chromium.launch();
try {
  const pc = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await pc.goto(url, { waitUntil: 'networkidle' });
  await pc.waitForTimeout(9000); // 3D-modellen har en innledende kamerabevegelse
  await pc.screenshot({ path: `${mappe}/01-hero-desktop.png` });

  await pc.getByRole('button', { name: /Utforsk i 3D/ }).click();
  await pc.waitForTimeout(3000);
  await pc.screenshot({ path: `${mappe}/02-3d-utforsk.png` });

  // Pinnen ligger under et gjennomsiktig lag i 3D-modus, så vi sender klikket direkte til den.
  await pc.locator('button.pin[data-zone="B3"]').dispatchEvent('click');
  await pc.waitForTimeout(3000);
  await pc.screenshot({ path: `${mappe}/03-delomrade-panel.png` });
  await pc.close(); // to 3D-sider samtidig får skjermbildet til å henge

  // shortcut: 1x-oppløsning – 2x får tidsavbrudd i headless Chromium med 3D-modellen. Bytt med Oscars skarpere fil når den finnes.
  const mobil = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await mobil.goto(url, { waitUntil: 'networkidle' });
  // Vent til lasteskjermen er borte og knappene vises, og gi så modellen tid til å tegne seg.
  await mobil.getByRole('button', { name: /Utforsk i 3D/ }).waitFor({ state: 'visible', timeout: 60000 });
  await mobil.waitForTimeout(6000);
  await mobil.screenshot({ path: `${mappe}/04-mobil-hero.png` });

  // Samme visninger på mobil – vises på telefonskjermen i heroen når du bytter visning.
  await mobil.getByRole('button', { name: /Utforsk i 3D/ }).click();
  await mobil.waitForTimeout(3500);
  await mobil.screenshot({ path: `${mappe}/05-mobil-3d.png` });
  await mobil.locator('button.pin[data-zone="B3"]').dispatchEvent('click');
  await mobil.waitForTimeout(3500);
  await mobil.screenshot({ path: `${mappe}/06-mobil-delomrade.png` });
} finally {
  await browser.close();
}
console.log(`Lagret seks bilder i ${mappe}/`);
