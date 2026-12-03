// Nettlesertester: kjører siden i ekte Chromium (Playwright) mot Vites utviklingsserver
// og sjekker at bevegelse, scroll-reveal, interaksjoner og redusert bevegelse faktisk virker.
import { chromium, type Browser, type BrowserContextOptions, type Page } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

let server: ViteDevServer;
let browser: Browser;
let url: string;
const feil: string[] = [];

beforeAll(async () => {
  server = await createServer({ server: { port: 5190, hmr: false }, logLevel: 'silent' });
  await server.listen();
  url = server.resolvedUrls!.local[0];
  browser = await chromium.launch();
}, 60_000);

afterAll(async () => {
  await browser?.close();
  await server?.close();
});

async function åpne(valg: BrowserContextOptions = {}, lagretValg?: 'av' | 'på'): Promise<Page> {
  const kontekst = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...valg });
  if (lagretValg) await kontekst.addInitScript((v) => localStorage.setItem('bevegelse', v), lagretValg);
  const side = await kontekst.newPage();
  side.on('console', (m) => m.type() === 'error' && feil.push(m.text()));
  side.on('pageerror', (e) => feil.push(e.message));
  await side.goto(url, { waitUntil: 'networkidle' });
  return side;
}

const klasser = (side: Page) => side.evaluate(() => document.documentElement.className);
const antallVent = (side: Page) => side.evaluate(() => document.querySelectorAll('.vent').length);
const animasjon = (side: Page, selektor: string) => side.$eval(selektor, (el) => getComputedStyle(el).animationName);
// transform: matrix(a, b, c, d, tx, ty) → [a, tx]
const matrise = (side: Page, selektor: string) =>
  side.$eval(selektor, (el) => {
    const m = getComputedStyle(el).transform.match(/-?[\d.]+/g)?.map(Number) ?? [1, 0, 0, 1, 0, 0];
    return { skala: m[0], x: m[4] };
  });

describe('full bevegelse', { timeout: 30_000 }, () => {
  it('innlasting: meny, overskrift ord for ord, bilde og knapper glir inn og er ferdige innen ett sekund', async () => {
    const side = await åpne();
    expect(await klasser(side)).toContain('full');
    const tider = await side.evaluate(() => {
      const ms = (v: string) => Math.max(...v.split(',').map((d) => (d.trim().endsWith('ms') ? parseFloat(d) : parseFloat(d) * 1000)));
      return [...document.querySelectorAll('.inn, .inn-ned, .ord-inn span')].map((el) => {
        const s = getComputedStyle(el);
        return { navn: s.animationName, start: ms(s.animationDelay), slutt: ms(s.animationDelay) + ms(s.animationDuration) };
      });
    });
    expect(tider.length).toBeGreaterThan(10);
    expect(tider.filter((t) => t.navn === 'none')).toEqual([]);
    expect(Math.min(...tider.map((t) => t.start))).toBeLessThanOrEqual(100); // første maling blokkeres ikke
    expect(Math.max(...tider.map((t) => t.slutt))).toBeLessThanOrEqual(1000);
    await side.waitForTimeout(1100);
    const opasitet = await side.$$eval('.inn, .inn-ned, .ord-inn span', (els) => els.map((el) => getComputedStyle(el).opacity));
    expect(new Set(opasitet)).toEqual(new Set(['1']));
  });

  it('scroll-reveal: innhold under skjermen venter, glir inn én gang og blir helt synlig', async () => {
    const side = await åpne();
    expect(await antallVent(side)).toBeGreaterThan(5);
    const skjema = side.locator('form.skjema');
    expect(await skjema.evaluate((el) => el.classList.contains('vent'))).toBe(true);
    await skjema.scrollIntoViewIfNeeded();
    await side.waitForFunction(() => {
      const el = document.querySelector('form.skjema')!;
      return !el.classList.contains('vent') && getComputedStyle(el).opacity === '1';
    });
    await side.evaluate(() => scrollTo(0, 0));
    await side.waitForTimeout(300);
    expect(await skjema.evaluate((el) => el.classList.contains('vent'))).toBe(false); // utløses bare én gang
  });

  it('sikring: svarer ikke IntersectionObserver, vises alt innhold likevel', async () => {
    const kontekst = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await kontekst.addInitScript(() => {
      // En observatør som aldri melder fra
      window.IntersectionObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      } as unknown as typeof IntersectionObserver;
    });
    const side = await kontekst.newPage();
    await side.goto(url);
    await side.waitForTimeout(1800);
    expect(await antallVent(side)).toBe(0);
  });

  it('fremdriftslinjen følger rullingen fra 0 til 1', async () => {
    const side = await åpne();
    expect((await matrise(side, '.fremdrift')).skala).toBe(0);
    await side.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await side.waitForTimeout(200);
    expect((await matrise(side, '.fremdrift')).skala).toBeCloseTo(1, 2);
  });

  it('bildeveksleren: klikk og piltaster bytter bilde fra riktig side, og streken følger fanen', async () => {
    const side = await åpne();
    const forside = side.getByRole('tab', { name: 'Forside' });
    await forside.scrollIntoViewIfNeeded();
    await forside.click();
    expect(await side.isVisible('#vis-forside')).toBe(true);
    expect(await animasjon(side, '#vis-forside')).toBe('bytt-fram');
    await side.waitForTimeout(500);
    const fane = await forside.evaluate((el: HTMLElement) => ({ x: el.offsetLeft, b: el.offsetWidth }));
    expect(await matrise(side, '.galleri-strek')).toEqual({ skala: fane.b, x: fane.x });

    await side.keyboard.press('ArrowLeft');
    expect(await side.evaluate(() => document.activeElement?.textContent)).toBe('Delområde');
    expect(await animasjon(side, '#vis-delomrade')).toBe('bytt-bak');
  });

  it('skjermbildet åpnes forstørret ved klikk og lukkes med Esc', async () => {
    const side = await åpne();
    const bilde = side.locator('.galleri-vis:not([hidden]) .forstorr');
    await bilde.scrollIntoViewIfNeeded();
    await bilde.click();
    expect(await side.$eval('.lysboks', (d: HTMLDialogElement) => d.open)).toBe(true);
    expect(await side.$eval('.lysboks img', (i: HTMLImageElement) => i.src)).toMatch(/02-3d-utforsk\.png$/);
    expect(await animasjon(side, '.lysboks img')).toBe('lysboks-inn');
    await side.keyboard.press('Escape');
    expect(await side.$eval('.lysboks', (d: HTMLDialogElement) => d.open)).toBe(false);
  });

  it('primærknappen løfter seg ved hover', async () => {
    const side = await åpne();
    const knapp = side.locator('.helt .knapp-primar');
    await knapp.hover();
    await side.waitForTimeout(250);
    expect((await knapp.evaluate((el) => getComputedStyle(el).transform))).not.toBe('none');
  });

  it('kontaktskjemaet krever melding og fyller ut e-posten med det som er skrevet', async () => {
    const side = await åpne();
    await side.evaluate(() => {
      const w = window as unknown as { åpnet: string[]; open: (u: string) => null };
      w.åpnet = [];
      w.open = (u) => (w.åpnet.push(String(u)), null);
    });
    const åpnet = () => side.evaluate(() => (window as unknown as { åpnet: string[] }).åpnet);
    const send = side.getByRole('button', { name: 'Skriv e-posten' });
    await send.scrollIntoViewIfNeeded();
    await send.click();
    expect(await åpnet()).toEqual([]); // tomt skjema stoppes av nettleserens validering

    await side.getByLabel('Navn').fill('Kari Nordmann');
    await side.getByLabel('Bedrift (valgfritt)').fill('Fjordbakeriet');
    await side.getByLabel('Hva trenger dere hjelp med?').fill('Ny nettside med meny og åpningstider.');
    await send.click();
    const [lenke] = await åpnet();
    expect(lenke).toMatch(/^mailto:Ungplusswebdesignub@gmail\.com\?subject=/);
    expect(decodeURIComponent(lenke)).toContain('Nettside for Fjordbakeriet');
    expect(decodeURIComponent(lenke)).toContain('Ny nettside med meny og åpningstider.');
    expect(await side.textContent('.skjema-status')).toContain('E-posten er klar');
  });

  it('kopier-knappen kopierer adressen og gir beskjed', async () => {
    const side = await åpne({ permissions: ['clipboard-read', 'clipboard-write'] });
    await side.getByRole('button', { name: 'Kopier adressen' }).click();
    // Kopieringen er asynkron – vent på beskjeden i stedet for å lese den med en gang.
    await side.waitForFunction(() => document.querySelector('.kopier-status')?.textContent);
    expect(await side.textContent('.kopier-status')).toContain('Kopiert');
    expect(await side.evaluate(() => navigator.clipboard.readText())).toBe('Ungplusswebdesignub@gmail.com');
  });
});

describe('redusert bevegelse', { timeout: 30_000 }, () => {
  it('systeminnstillingen gir umiddelbar visning uten bevegelse', async () => {
    const side = await åpne({ reducedMotion: 'reduce' });
    expect(await klasser(side)).toContain('rolig');
    expect(await antallVent(side)).toBe(0);
    expect(await animasjon(side, '.ord-inn span')).toBe('none');
    expect(await animasjon(side, '.inn')).toBe('none');
    await side.getByRole('tab', { name: 'Mobil' }).click();
    expect(await animasjon(side, '#vis-mobil')).toBe('tone'); // kun en kort toning som tilbakemelding
  });

  it('bryteren i bunnteksten slår animasjoner på, og valget huskes', async () => {
    const side = await åpne({ reducedMotion: 'reduce' });
    const bryter = side.getByRole('button', { name: 'Animasjoner' });
    expect(await bryter.getAttribute('aria-pressed')).toBe('false');
    await bryter.click();
    expect(await klasser(side)).toContain('full');
    expect(await bryter.getAttribute('aria-pressed')).toBe('true');
    await side.reload({ waitUntil: 'networkidle' });
    expect(await klasser(side)).toContain('full');
    expect(await animasjon(side, '.ord-inn span')).toBe('ord');
  });

  it('et lagret «av» vinner over vanlig systeminnstilling', async () => {
    const side = await åpne({}, 'av');
    expect(await klasser(side)).toContain('rolig');
    expect(await antallVent(side)).toBe(0);
  });
});

describe('mobil', { timeout: 30_000 }, () => {
  it('ingen horisontal scroll og alt innhold blir synlig etter rulling', async () => {
    const side = await åpne({ viewport: { width: 390, height: 844 } });
    await side.evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 2) {
        scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 80));
      }
    });
    await side.waitForTimeout(400);
    expect(await side.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    expect(await antallVent(side)).toBe(0);
  });
});

it('ingen konsollfeil eller JS-feil på noen av sidene over', () => {
  expect(feil).toEqual([]);
});
