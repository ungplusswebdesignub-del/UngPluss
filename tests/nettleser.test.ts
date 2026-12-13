// Nettlesertester: kjører siden i ekte Chromium (Playwright) mot Vites utviklingsserver
// og sjekker at bevegelse, scroll-reveal og interaksjoner faktisk virker.
import { chromium, type Browser, type BrowserContextOptions, type Page } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

let server: ViteDevServer;
let browser: Browser;
let url: string;
const feil: string[] = [];

beforeAll(async () => {
  server = await createServer({ server: { port: 5190, hmr: false }, logLevel: 'silent' });
  await server.listen();
  url = server.resolvedUrls!.local[0];
  // Tillat programvare-WebGL (SwiftShader) der det ikke finnes skjermkort, som på GitHub, så 3D-terrenget kan testes.
  browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
}, 60_000);

// Lukk sidene etter hver test: kotenes sakte drift og 3D-en tegner på åpne sider og ville ellers tatt maskinkraft fra de neste testene.
afterEach(async () => {
  for (const k of browser?.contexts() ?? []) await k.close();
});

afterAll(async () => {
  await browser?.close();
  await server?.close();
});

// Uten WebGL2 dropper siden 3D-terrenget. Det er standard her, så testene som ikke gjelder 3D slipper
// den trege programvare-WebGL-en; bare 3D-testene åpner siden med { webgl: true }.
const utenWebGL2 = () => {
  const vanlig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
    return type === 'webgl2' ? null : (vanlig as (...a: unknown[]) => unknown).call(this, type, ...rest);
  } as typeof vanlig;
};

// Oppstartsskjermen vises én gang per økt. Hver test får en ny økt, så den hoppes over som standard;
// testene av selve skjermen slår den på med { oppstart: true }.
const sesjonSett = () => sessionStorage.setItem('ungpluss-oppstart', '1');

async function åpne(valg: BrowserContextOptions = {}, { webgl = false } = {}): Promise<Page> {
  const kontekst = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...valg });
  await kontekst.addInitScript(sesjonSett);
  if (!webgl) await kontekst.addInitScript(utenWebGL2);
  const side = await kontekst.newPage();
  side.on('console', (m) => m.type() === 'error' && feil.push(m.text()));
  side.on('pageerror', (e) => feil.push(e.message));
  await side.goto(url, { waitUntil: 'networkidle' });
  return side;
}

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

  it('dybde: telefonen i toppbildet glir opp foran PC-bildet når du ruller', async () => {
    const side = await åpne();
    const telefonY = () => side.$eval('.telefon', (el) => new DOMMatrix(getComputedStyle(el).transform).m42);
    expect(await telefonY()).toBe(0);
    await side.evaluate(() => scrollTo({ top: 400, behavior: 'instant' }));
    // Telefonen glir på plass med en kort overgang.
    await side.waitForFunction(() => Math.abs(new DOMMatrix(getComputedStyle(document.querySelector('.telefon')!).transform).m42 + 40) < 0.5);
  });

  it('«Slik jobber vi»: streken over steget tegnes først når steget kommer til syne', async () => {
    const side = await åpne();
    const strekEr = (skala: number) =>
      side.waitForFunction((s) => new DOMMatrix(getComputedStyle(document.querySelector('.steg-liste li')!, '::after').transform).a === s, skala);
    await strekEr(0); // under skjermkanten: ingen strek ennå
    await side.locator('.steg-liste li').first().scrollIntoViewIfNeeded();
    await strekEr(1);
  });

  it('bildeveksleren: klikk og piltaster bytter bilde fra riktig side, og streken følger fanen', async () => {
    const side = await åpne();
    const forside = side.getByRole('tab', { name: 'Forside' });
    await forside.scrollIntoViewIfNeeded();
    await forside.click();
    expect(await side.isVisible('#vis-forside')).toBe(true);
    expect(await animasjon(side, '#vis-forside')).toBe('bytt-fram');
    const fane = await forside.evaluate((el: HTMLElement) => ({ x: el.offsetLeft, b: el.offsetWidth }));
    // Vent til overgangen er i mål (innenfor en halv piksel) – en fast ventetid holder ikke på en travel maskin.
    await side.waitForFunction(
      ({ b, x }) => {
        const m = new DOMMatrix(getComputedStyle(document.querySelector('.galleri-strek')!).transform);
        return Math.abs(m.a - b) < 0.5 && Math.abs(m.e - x) < 0.5;
      },
      fane,
    );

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

  it('de sosiale kanalene får en understrek som tegnes ved hover', async () => {
    const side = await åpne();
    const lenke = side.getByRole('link', { name: 'Instagram' });
    const understrek = () => lenke.evaluate((el) => new DOMMatrix(getComputedStyle(el, '::after').transform).a);
    await lenke.scrollIntoViewIfNeeded();
    expect(await understrek()).toBe(0);
    await lenke.hover();
    await side.waitForTimeout(450);
    expect(await understrek()).toBe(1);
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

describe('oppstartsskjerm', { timeout: 30_000 }, () => {
  // Registrerer tilstanden i hver bilderamme fra første maling, så rekkefølgen kan sjekkes etterpå uten faste ventetider.
  const måler = () => {
    const prøver: { linje: number; ordU: number; logoU: number; under: number }[] = [];
    (window as unknown as { prøver: typeof prøver }).prøver = prøver;
    const tall = (s: string | null) => (s ? parseFloat(s) : NaN);
    const skala = (el: Element | null) => (el ? new DOMMatrix(getComputedStyle(el).transform).a : NaN);
    const ramme = () => {
      const o = document.querySelector('.oppstart');
      if (!o) return;
      const st = (sel: string) => getComputedStyle(o.querySelector(sel)!).opacity;
      if (getComputedStyle(o).display !== 'none')
        prøver.push({ linje: skala(o.querySelector('.oppstart-linje span')), ordU: tall(st('.o-b')), logoU: tall(st('.o-l-u')), under: tall(st('.oppstart-under')) });
      requestAnimationFrame(ramme);
    };
    requestAnimationFrame(ramme);
  };

  async function åpneMedOppstart(init?: () => void, cssForsinkelse = 0) {
    const kontekst = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    if (cssForsinkelse)
      await kontekst.route('**/src/style.css*', async (r) => {
        await new Promise((ferdig) => setTimeout(ferdig, cssForsinkelse));
        await r.continue();
      });
    await kontekst.addInitScript(utenWebGL2);
    await kontekst.addInitScript(måler);
    if (init) await kontekst.addInitScript(init);
    const side = await kontekst.newPage();
    const egneFeil: string[] = [];
    side.on('console', (m) => m.type() === 'error' && egneFeil.push(m.text()));
    side.on('pageerror', (e) => egneFeil.push(e.message));
    await side.goto(url, { waitUntil: 'domcontentloaded' });
    return { side, egneFeil };
  }

  const helForløp = async (cssForsinkelse = 0) => {
    const { side, egneFeil } = await åpneMedOppstart(undefined, cssForsinkelse);
    expect(await side.evaluate(() => document.documentElement.classList.contains('vis-oppstart'))).toBe(true);
    expect(await side.textContent('.oppstart-ord')).toBe('UNGPLUSS');
    expect(await side.$eval('.oppstart', (el) => getComputedStyle(el).pointerEvents)).toBe('none'); // stenger aldri siden

    // Skjermen fjernes av seg selv, og siden under kan brukes.
    await side.waitForFunction(() => !document.querySelector('.oppstart'), null, { timeout: 15_000 });
    expect(await side.evaluate(() => document.documentElement.dataset.oppstart)).toBe('ute');

    const prøver = await side.evaluate(() => (window as unknown as { prøver: { linje: number; ordU: number; logoU: number; under: number }[] }).prøver);
    expect(prøver.length).toBeGreaterThan(5);
    // Fase 1: UNGPLUSS står, linjen har så vidt begynt, logoen er ikke kommet.
    expect(prøver.some((p) => p.ordU > 0.9 && p.linje < 0.5 && p.logoU < 0.1)).toBe(true);
    // Fase 2: den turkise U-en i UP+ blir helt synlig.
    expect(prøver.some((p) => p.logoU > 0.99)).toBe(true);
    // Fase 3: WEBDESIGN UB vises – og aldri før linjen er full.
    expect(prøver.some((p) => p.under > 0.99)).toBe(true);
    expect(prøver.filter((p) => p.under > 0.02).every((p) => p.linje > 0.98)).toBe(true);
    expect(egneFeil).toEqual([]);

    return side;
  };

  it('UNGPLUSS blir til UP+, WEBDESIGN UB kommer når linjen er full, og skjermen slipper taket', async () => {
    const side = await helForløp();
    // Samme økt: ny lasting viser ingen oppstartsskjerm.
    await side.reload({ waitUntil: 'domcontentloaded' });
    expect(await side.evaluate(() => document.documentElement.classList.contains('vis-oppstart'))).toBe(false);
    await side.waitForFunction(() => !document.querySelector('.oppstart'));
  });

  it('kommer stilarket sent, spilles hele forløpet likevel ferdig før skjermen fjernes', async () => {
    await helForløp(1200);
  });

  it('vises ikke når nettleseren ikke gir tilgang til sessionStorage', async () => {
    const { side, egneFeil } = await åpneMedOppstart(() =>
      Object.defineProperty(window, 'sessionStorage', {
        get() {
          throw new Error('blokkert');
        },
      }),
    );
    expect(await side.evaluate(() => document.documentElement.classList.contains('vis-oppstart'))).toBe(false);
    await side.waitForFunction(() => !document.querySelector('.oppstart'));
    expect(egneFeil).toEqual([]);
  });
});

describe('kotene i Furefjellet', () => {
  it('vokser fram og blir synlige, følger musen og går tilbake i ro', async () => {
    const side = await åpne();
    await side.locator('.case-hode').scrollIntoViewIfNeeded();
    await side.waitForFunction(() => getComputedStyle(document.querySelector('.koter g g')!).opacity === '1'); // aldri sittende skjult
    const boks = (await side.locator('.case').boundingBox())!;
    const mx = () => side.$eval('.koter', (el) => (el as SVGElement).style.getPropertyValue('--mx'));
    await side.mouse.move(boks.x + 20, Math.max(boks.y, 0) + 20);
    const venstre = Number(await mx());
    await side.mouse.move(boks.x + boks.width - 20, Math.max(boks.y, 0) + 20);
    expect(Number(await mx())).toBeGreaterThan(venstre);
    await side.locator('.case').dispatchEvent('pointerleave');
    expect(await mx()).toBe('0');
  });
});

describe('kotenes drift', () => {
  it('står stille utenfor bildet og går når seksjonen er synlig', async () => {
    const side = await åpne();
    expect(await side.$eval('.koter > g > g > g', (el) => el.getAnimations()[0]?.playState)).toBe('paused'); // seksjonen titter bare opp over skjermkanten ved lasting
    const spiller = (tilstand: string) =>
      side.waitForFunction((t) => document.querySelector('.koter > g > g > g')!.getAnimations()[0]?.playState === t, tilstand);
    await side.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); // helt nederst: seksjonen er ute av bildet
    await spiller('paused');
    await side.locator('.case-hode').scrollIntoViewIfNeeded();
    await spiller('running');
  });
});

describe('priser og Furefjellet-listen', () => {
  it('bryteren bytter pakke uten at kortet endrer høyde, og knappen følger valget', async () => {
    const side = await åpne({ viewport: { width: 390, height: 844 } });
    const kort = side.locator('.pris-kort');
    await kort.scrollIntoViewIfNeeded();
    await side.evaluate(() => document.fonts.ready); // fontbytte mellom målingene ville endret høyden
    const høyde = await kort.evaluate((el) => el.getBoundingClientRect().height);
    expect(await side.getAttribute('[data-velg="grunn"]', 'aria-pressed')).toBe('true');
    expect(await side.$eval('[data-panel="3d"]', (el) => (el as HTMLElement).inert)).toBe(true);

    await side.click('[data-velg="3d"]');
    // Det gamle panelet forsvinner straks – aldri to halvgjennomsiktige paneler oppå hverandre.
    expect(await side.$eval('[data-panel="grunn"]', (el) => getComputedStyle(el).opacity)).toBe('0');
    expect(await side.getAttribute('[data-velg="3d"]', 'aria-pressed')).toBe('true');
    expect(await side.$eval('[data-panel="grunn"]', (el) => (el as HTMLElement).inert)).toBe(true);
    await side.waitForFunction(() => getComputedStyle(document.querySelector('[data-panel="3d"]')!).opacity === '1');
    expect(await side.textContent('.pakke-knapp')).toBe('Spør om 3D-pakken');
    expect(await kort.evaluate((el) => el.getBoundingClientRect().height)).toBe(høyde);

    // Knappen tar deg til skjemaet med et startpunkt i meldingen.
    await side.click('.pakke-knapp');
    expect(await side.inputValue('textarea[name="melding"]')).toContain('skreddersøm med 3D');
  });

  it('leveranselisten i Furefjellet er lukket til du åpner den', async () => {
    const side = await åpne();
    const liste = side.locator('.case-mer .leveranser');
    expect(await liste.isVisible()).toBe(false);
    await side.locator('.case-mer summary').click();
    await expect.poll(() => liste.isVisible()).toBe(true);
    expect(await side.textContent('.case-mer summary')).toContain('Lukk listen');
  });
});

describe('smal skjerm', () => {
  it('heroen er ikke bredere enn skjermen på 360 px', async () => {
    const side = await åpne({ viewport: { width: 360, height: 740 } });
    const kant = await side.$eval('.helt-fot', (el) => el.getBoundingClientRect().right);
    expect(kant).toBeLessThanOrEqual(360);
  });
});

describe('3D', { timeout: 90_000 }, () => {
  const LERRET = 'canvas.helt-3d';
  const VENT = { timeout: 60_000 }; // programvare-WebGL er tregt
  const data = (side: Page) => side.$eval(LERRET, (el) => ({ ...(el as HTMLCanvasElement).dataset }));
  const bilder = async (side: Page) => Number((await data(side)).bilder);
  // Klart når terrenget er tegnet og enhetene er lastet – eller mangler.
  const klar = (side: Page) =>
    side.waitForFunction(
      () => {
        const l = document.querySelector('canvas.helt-3d') as HTMLCanvasElement | null;
        return !!l?.classList.contains('klar') && ['klar', 'mangler'].includes(l.dataset.enheter ?? '');
      },
      null,
      VENT,
    );
  // Scenen setter data-tegner mens den tegner, og fjerner det når alt står stille.
  const stille = (side: Page) => side.waitForFunction(() => !document.querySelector('canvas.helt-3d')?.hasAttribute('data-tegner'), null, VENT);
  const flereBilder = (side: Page, enn: number) =>
    side.waitForFunction((n) => Number((document.querySelector('canvas.helt-3d') as HTMLCanvasElement).dataset.bilder) > n, enn, VENT);
  const opasitet = (side: Page, valg: string) => side.$eval(valg, (el) => getComputedStyle(el).opacity);

  it('laptop og telefon i 3D: tar over for de flate bildene, svarer på musen, bytter visning og står stille ellers', async () => {
    const side = await åpne({}, { webgl: true });
    // De flate bildene er skjult fra start, så de ikke blinker før 3D-en kommer.
    expect(await opasitet(side, '.nettleser')).toBe('0');
    await klar(side);
    await stille(side);
    const d = await data(side);
    expect(d.enheter).toBe('klar');
    expect(d.skjermer).toBe('01-hero-desktop.png 04-mobil-hero.png');
    expect(await side.$eval('.helt', (el) => el.classList.contains('med-3d'))).toBe(true);
    await side.waitForFunction(() => getComputedStyle(document.querySelector('.nettleser')!).opacity === '0');

    // Målbart: få tegnekall og teksturer, og aldri mer enn 2× pikseltetthet.
    const ytelse = Object.fromEntries(d.ytelse!.split(' ').map((del) => [del.split(':')[0], Number(del.split(':')[1])]));
    expect(ytelse.kall).toBeLessThanOrEqual(16);
    expect(ytelse.teksturer).toBeLessThanOrEqual(8);
    expect(ytelse.trekanter).toBeLessThan(100_000);
    expect(await side.$eval(LERRET, (el) => (el as HTMLCanvasElement).width <= el.clientWidth * 2)).toBe(true);

    const lerret = side.locator(LERRET);
    const før = await bilder(side);
    const bildeFør = await lerret.screenshot();
    await side.waitForTimeout(600);
    expect(await bilder(side)).toBe(før); // ingen evig tegneløkke
    await side.mouse.move(1000, 650, { steps: 6 });
    await flereBilder(side, før);
    await stille(side);
    expect((await lerret.screenshot()).equals(bildeFør)).toBe(false); // kameraet og den merkede koten har flyttet seg

    // Visningsknappene bytter skjermbildet på begge enhetene – og i de flate bildene, så skjermlesere får det med seg.
    await side.getByRole('button', { name: 'Delområde' }).click();
    await side.waitForFunction(
      () => (document.querySelector('canvas.helt-3d') as HTMLCanvasElement).dataset.skjermer === '03-delomrade-panel.png 06-mobil-delomrade.png',
      null,
      VENT,
    );
    expect(await side.$eval('.nettleser img', (i) => i.getAttribute('src'))).toBe('assets/furefjellet/03-delomrade-panel.png');
    await stille(side);

    // Skjult fane: ingenting tegnes, selv om musen flytter seg. Tilbake i fanen tegnes det igjen.
    const skjult = (verdi: boolean) =>
      side.evaluate((v) => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => v });
        document.dispatchEvent(new Event('visibilitychange'));
      }, verdi);
    await skjult(true);
    const iSkjul = await bilder(side);
    await side.mouse.move(700, 300, { steps: 4 });
    await side.waitForTimeout(400);
    expect(await bilder(side)).toBe(iSkjul);
    expect(await side.$eval(LERRET, (el) => el.hasAttribute('data-tegner'))).toBe(false);
    await skjult(false);
    await flereBilder(side, iSkjul);
    await stille(side);

    // Rullet forbi heroen: ingenting tegnes.
    await side.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
    await side.waitForTimeout(300);
    await stille(side);
    const nede = await bilder(side);
    await side.evaluate(() => scrollBy({ top: -200, behavior: 'instant' }));
    await side.waitForTimeout(400);
    expect(await bilder(side)).toBe(nede);
  });

  it('mangler en 3D-modell, står de flate skjermbildene igjen og terrenget virker som før', async () => {
    const kontekst = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await kontekst.route('**/laptop.glb', (r) => r.fulfill({ status: 404, body: '' }));
    const side = await kontekst.newPage();
    const jsFeil: string[] = [];
    side.on('pageerror', (e) => jsFeil.push(e.message));
    await side.goto(url, { waitUntil: 'networkidle' });
    await klar(side);
    expect((await data(side)).enheter).toBe('mangler');
    expect(await side.$eval('.helt', (el) => el.classList.contains('med-3d'))).toBe(false);
    await side.waitForFunction(() => getComputedStyle(document.querySelector('.nettleser')!).opacity === '1'); // toner inn, så ikke les én gang
    
    expect(jsFeil).toEqual([]); // nettleseren melder 404 i konsollen, men det blir ingen JS-feil
  });

  it('går WebGL-konteksten tapt, frigjøres alt på skjermkortet og de flate bildene kommer tilbake', async () => {
    const side = await åpne({}, { webgl: true });
    await klar(side);
    await stille(side);
    const lerret = (await side.$(LERRET))!;
    await lerret.evaluate((el) => (el as HTMLCanvasElement).getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext());
    await side.waitForFunction(() => !document.querySelector('canvas.helt-3d'));
    // Alt vårt er frigjort. Den ene teksturen som kan stå igjen er Three.js sin egen delte 16×16-tabell for
    // metall og glans (DFG_LUT, ca. 1 kB), som biblioteket eier og som forsvinner med WebGL-konteksten.
    expect(await lerret.evaluate((el) => (el as HTMLCanvasElement).dataset.minne)).toMatch(/^geometrier:0 teksturer:[01]$/);
    expect(await side.$eval('.helt', (el) => el.classList.contains('med-3d'))).toBe(false);
    await side.waitForFunction(() => getComputedStyle(document.querySelector('.nettleser')!).opacity === '1');
  });

  it('uten WebGL2 fjernes lerretet, og visningsknappene bytter de flate skjermbildene', async () => {
    const side = await åpne();
    expect(await side.locator(LERRET).count()).toBe(0);
    expect(await opasitet(side, '.nettleser')).toBe('1');
    const knapp = side.getByRole('button', { name: '3D-modell' });
    await knapp.click();
    expect(await knapp.getAttribute('aria-pressed')).toBe('true');
    expect(await side.getByRole('button', { name: 'Forside' }).getAttribute('aria-pressed')).toBe('false');
    expect(await side.$eval('.nettleser img', (i: HTMLImageElement) => [i.getAttribute('src'), i.alt])).toEqual([
      'assets/furefjellet/02-3d-utforsk.png',
      '3D-terrengmodellen av planområdet med fjorden, veiene og de planlagte husene',
    ]);
    expect(await side.$eval('.telefon img', (i) => i.getAttribute('src'))).toBe('assets/furefjellet/05-mobil-3d.png');
  });

  it('3D-tilt: bildene vipper mot musen, og telefonen ligger foran PC-bildet', async () => {
    const side = await åpne();
    await side.mouse.move(1200, 150, { steps: 4 });
    await side.waitForTimeout(500);
    expect(await side.$eval('.nettleser', (el) => getComputedStyle(el).transform)).toMatch(/^matrix3d/);
    expect(await side.$eval('.telefon', (el) => new DOMMatrix(getComputedStyle(el).transform).m43)).toBeGreaterThan(40);

    const skjerm = side.locator('#vis-3d .skjerm');
    await skjerm.scrollIntoViewIfNeeded();
    const boks = (await skjerm.boundingBox())!;
    await side.mouse.move(boks.x + boks.width * 0.9, boks.y + boks.height * 0.15, { steps: 4 });
    await side.waitForTimeout(500);
    expect(await skjerm.evaluate((el) => getComputedStyle(el).transform)).toMatch(/^matrix3d/);
  });

  it('på berøringsskjerm vipper ingenting med fingeren', async () => {
    const side = await åpne({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await side.locator('.helt').tap({ position: { x: 200, y: 300 } });
    await side.waitForTimeout(400);
    expect(await side.$eval('.nettleser', (el) => getComputedStyle(el).transform)).not.toMatch(/^matrix3d/);
  });
});

it('animasjonene er på også når Windows har «Animasjonseffekter» av', { timeout: 30_000 }, async () => {
  const side = await åpne({ reducedMotion: 'reduce' });
  expect(await animasjon(side, '.ord-inn span')).toBe('ord');
  expect(await antallVent(side)).toBeGreaterThan(5);
  await side.getByRole('tab', { name: 'Mobil' }).click();
  expect(await animasjon(side, '#vis-mobil')).toBe('bytt-fram');
});

describe('mobil', { timeout: 30_000 }, () => {
  it('ingen horisontal scroll og alt innhold blir synlig etter rulling', async () => {
    const side = await åpne({ viewport: { width: 390, height: 844 } });
    await side.evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 2) {
        scrollTo({ top: y, behavior: 'instant' }); // ikke myk rulling: den når ikke fram før neste steg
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
