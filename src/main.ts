import './style.css';

const rot = document.documentElement;

// Manglende bilder håndteres ved bygg (vite.config.ts), så siden viser aldri ødelagte bildeikoner.

// ---------- Oppstartsskjermen (én gang per økt) ----------
// Forløpet og uttoningen er ren CSS. Her sies det bare fra når skjermen begynner å tone ut (3D-laptopen åpner seg da),
// og elementet fjernes når den er borte. Tidsavbruddet rydder også om animasjonshendelsene aldri kommer (f.eks. i en bakgrunnsfane).
const oppstart = document.querySelector<HTMLElement>('.oppstart');
if (oppstart && !rot.classList.contains('vis-oppstart')) oppstart.remove();
else if (oppstart) {
  const slipp = () => {
    if (rot.dataset.oppstart === 'ute') return;
    rot.dataset.oppstart = 'ute';
    dispatchEvent(new Event('oppstart-ut'));
  };
  const ferdig = () => {
    slipp();
    oppstart.remove();
  };
  // Følger selve uttoningen (o-ut), ikke klokka: tidslinjen starter når stilarket er på plass, og det kan komme sent.
  const ut = oppstart.getAnimations().find((a) => (a as CSSAnimation).animationName === 'o-ut');
  if (ut) {
    if (Number(ut.currentTime) >= 2050) slipp(); // main.ts kom etter at uttoningen begynte
    ut.finished.then(ferdig, ferdig);
  }
  oppstart.addEventListener('animationstart', (e) => e.target === oppstart && e.animationName === 'o-ut' && slipp());
  // Reserve regnet fra nå: hele forløpet er 2,45 s, så skjermen er alltid borte innen 3,2 s etter at main.ts kjører.
  setTimeout(ferdig, 3200);
}

// ---------- Heroen i 3D: kote-terreng, laptop og telefon (Three.js) ----------
// Lastes som egen fil etter første maling. Uten WebGL2 fjernes lerretet, og de flate skjermbildene står som før.
const lerret = document.querySelector<HTMLCanvasElement>('canvas.helt-3d');
const prøve = document.createElement('canvas').getContext('webgl2');
prøve?.getExtension('WEBGL_lose_context')?.loseContext();
if (lerret && prøve) import('./helt3d').then((m) => m.start(lerret)).catch(() => lerret.remove());
else lerret?.remove();
// De flate bildene er skjult mens 3D-en laster (style.css). Er den ikke klar innen 5 s, kommer de tilbake.
setTimeout(() => {
  if (lerret?.isConnected && lerret.dataset.enheter !== 'klar') lerret.parentElement?.classList.add('vis-flate');
}, 5000);

// ---------- Visninger i heroen: Forside, 3D-modell og Delområde på PC og mobil ----------
// Bytter de flate skjermbildene (med alt-tekst, så skjermlesere får med seg byttet). 3D-skjermene lytter på de samme knappene.
const visninger = [...document.querySelectorAll<HTMLButtonElement>('.visninger button')];
const byttBilde = (img: HTMLImageElement | null, src?: string, alt?: string) => {
  if (!img || !src) return;
  img.src = src;
  img.alt = alt ?? '';
  img.classList.remove('bytter');
  void img.offsetWidth; // start toningen på nytt
  img.classList.add('bytter');
};
for (const knapp of visninger) {
  knapp.addEventListener('click', () => {
    for (const k of visninger) k.setAttribute('aria-pressed', String(k === knapp));
    byttBilde(document.querySelector('.nettleser img'), knapp.dataset.pc, knapp.dataset.pcAlt);
    byttBilde(document.querySelector('.telefon img'), knapp.dataset.mobil, knapp.dataset.mobilAlt);
  });
}

// ---------- Scroll-reveal ----------
// Bare elementer som ligger under skjermkanten ved lasting skjules, og de vises én gang.
// Sikringer mot innhold som blir sittende usynlig: passerte elementer vises straks, utskrift viser alt,
// og svarer ikke IntersectionObserver innen 1,5 s, vises alt.
const reveal = [...document.querySelectorAll<HTMLElement>('[data-reveal]')];
const vis = (el: Element) => el.classList.remove('vent');
if ('IntersectionObserver' in window) {
  let harSvart = false;
  const observer = new IntersectionObserver(
    (oppføringer) => {
      harSvart = true;
      for (const o of oppføringer) {
        if (o.isIntersecting || o.boundingClientRect.top < 0) {
          vis(o.target);
          observer.unobserve(o.target);
        }
      }
    },
    { rootMargin: '0px 0px -10% 0px' },
  );
  for (const el of reveal) {
    if (el.getBoundingClientRect().top > innerHeight) {
      el.classList.add('vent');
      observer.observe(el);
    }
  }
  setTimeout(() => harSvart || reveal.forEach(vis), 1500);
  addEventListener('beforeprint', () => reveal.forEach(vis));
}

// ---------- Fremdriftslinje og dybde i toppbildet ----------
const fremdrift = document.querySelector<HTMLElement>('.fremdrift');
const telefon = document.querySelector<HTMLElement>('.telefon');
const koter = document.querySelector<SVGElement>('.koter');
const caseSeksjon = koter?.parentElement;
let rammeBestilt = false;
const oppdaterFremdrift = () => {
  rammeBestilt = false;
  // Først alle lesinger, så alle skrivinger – ellers tvinger hver skriving en ny layoutberegning.
  const maks = rot.scrollHeight - innerHeight;
  const r = caseSeksjon?.getBoundingClientRect();
  fremdrift?.style.setProperty('--p', String(maks > 0 ? Math.min(1, scrollY / maks) : 0));
  // Settes på selve telefonen, ikke på <html>, så bare den beregnes på nytt.
  telefon?.style.setProperty('--rull', String(Math.min(scrollY, innerHeight)));
  // Kotene i Furefjellet-seksjonen: 0 når seksjonen kommer inn nederst, 1 når den går ut øverst.
  if (r) koter?.style.setProperty('--k', String(Math.max(0, Math.min(1, (innerHeight - r.top) / (innerHeight + r.height)))));
};
const bestillFremdrift = () => {
  if (rammeBestilt) return;
  rammeBestilt = true;
  requestAnimationFrame(oppdaterFremdrift);
};
addEventListener('scroll', bestillFremdrift, { passive: true });
addEventListener('resize', bestillFremdrift);
oppdaterFremdrift();

// ---------- Bildeveksler for Furefjellet (WAI-ARIA tabs: klikk eller piltaster) ----------
const faner = [...document.querySelectorAll<HTMLButtonElement>('.galleri [role="tab"]')];
const scene = document.querySelector<HTMLElement>('.galleri-scene');
const strek = document.querySelector<HTMLElement>('.galleri-strek');
const flyttStrek = () => {
  const valgt = faner.find((f) => f.getAttribute('aria-selected') === 'true');
  if (!valgt || !strek) return;
  strek.style.setProperty('--x', `${valgt.offsetLeft}px`);
  strek.style.setProperty('--w', String(valgt.offsetWidth));
};
const velg = (valgt: HTMLButtonElement, fokus = false) => {
  const forrige = faner.findIndex((f) => f.getAttribute('aria-selected') === 'true');
  if (scene) scene.dataset.retning = faner.indexOf(valgt) < forrige ? 'bak' : 'fram';
  for (const fane of faner) {
    const aktiv = fane === valgt;
    fane.setAttribute('aria-selected', String(aktiv));
    fane.tabIndex = aktiv ? 0 : -1;
    document.getElementById(fane.getAttribute('aria-controls')!)!.hidden = !aktiv;
  }
  flyttStrek();
  if (fokus) valgt.focus();
};
flyttStrek();
// Fanebredden endres når fontene er lastet og når vinduet endrer størrelse.
document.fonts.ready.then(flyttStrek);
addEventListener('resize', flyttStrek);
for (const fane of faner) {
  fane.addEventListener('click', () => velg(fane));
  fane.addEventListener('keydown', (e) => {
    const i = faner.indexOf(fane);
    const neste = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: faner.length - 1 }[e.key];
    if (neste === undefined) return;
    e.preventDefault();
    velg(faner[(neste + faner.length) % faner.length], true);
  });
}

// ---------- 3D-tilt: skjermbildene vipper rolig mot musen (bare med mus, ikke berøring) ----------
// main.ts setter bare --rx/--ry; selve vippingen og utjevningen er CSS (transform + transition).
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const tilt = [
    ['.helt', '.helt-bilde', 5],
    ['.galleri-scene', '.galleri-scene', 3],
  ] as const;
  for (const [flateValg, målValg, grader] of tilt) {
    const flate = document.querySelector<HTMLElement>(flateValg);
    const mål = document.querySelector<HTMLElement>(målValg);
    if (!flate || !mål) continue;
    flate.addEventListener('pointermove', (e) => {
      if (flate.classList.contains('med-3d')) return; // 3D-enhetene har tatt over i heroen
      const r = flate.getBoundingClientRect();
      mål.style.setProperty('--ry', `${(((e.clientX - r.left) / r.width) * 2 - 1) * grader}deg`);
      mål.style.setProperty('--rx', `${(1 - ((e.clientY - r.top) / r.height) * 2) * grader}deg`);
    });
    flate.addEventListener('pointerleave', () => {
      mål.style.setProperty('--rx', '0deg');
      mål.style.setProperty('--ry', '0deg');
    });
  }
}

// ---------- Kotenes sakte drift går bare mens seksjonen er i bildet ----------
if (caseSeksjon && 'IntersectionObserver' in window) {
  // 30 % margin nederst: driften starter ikke mens seksjonen bare titter opp, og konkurrerer ikke med 3D-heroen under lasting.
  new IntersectionObserver(([o]) => caseSeksjon.classList.toggle('synlig', o.isIntersecting), { rootMargin: '0px 0px -30% 0px' }).observe(caseSeksjon);
}

// ---------- Kotene i Furefjellet-seksjonen følger musen (bare med mus) ----------
// main.ts setter bare --mx/--my (−1…1); flyttingen og utjevningen er CSS.
if (caseSeksjon && koter && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  caseSeksjon.addEventListener('pointermove', (e) => {
    // Mot vinduet, ikke seksjonen: den er flere skjermhøyder høy, så musen ville knapt flyttet seg loddrett.
    koter.style.setProperty('--mx', String((e.clientX / innerWidth) * 2 - 1));
    koter.style.setProperty('--my', String((e.clientY / innerHeight) * 2 - 1));
  });
  caseSeksjon.addEventListener('pointerleave', () => {
    koter.style.setProperty('--mx', '0');
    koter.style.setProperty('--my', '0');
  });
}

// ---------- Forstørret skjermbilde ----------
const lysboks = document.querySelector<HTMLDialogElement>('.lysboks');
const lysboksBilde = lysboks?.querySelector('img');
for (const knapp of document.querySelectorAll<HTMLButtonElement>('.forstorr')) {
  knapp.addEventListener('click', () => {
    const img = knapp.querySelector('img');
    if (!img || !lysboks || !lysboksBilde) return;
    lysboksBilde.src = img.currentSrc || img.src;
    lysboksBilde.alt = img.alt;
    lysboks.showModal();
  });
}
// Klikk utenfor bildet (på bakteppet) lukker visningen. Esc lukker den også, innebygd i <dialog>.
lysboks?.addEventListener('click', (e) => e.target === lysboks && lysboks.close());

// ---------- Tilbakemelding som toner inn på nytt ved hvert klikk ----------
const meld = (status: Element | null | undefined, tekst: string) => {
  if (!(status instanceof HTMLElement)) return;
  status.textContent = tekst;
  status.classList.remove('vis');
  void status.offsetWidth; // start toningen på nytt
  status.classList.add('vis');
};

// ---------- Kopier e-postadressen ----------
for (const knapp of document.querySelectorAll<HTMLButtonElement>('[data-kopier]')) {
  const status = knapp.parentElement?.querySelector('.kopier-status');
  knapp.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(knapp.dataset.kopier!);
      meld(status, 'Kopiert – lim inn i e-posten din.');
    } catch {
      meld(status, 'Kunne ikke kopiere. Marker adressen over og kopier den selv.');
    }
  });
}

// ---------- Prisene: bryter mellom grunnpakken og skreddersøm + 3D ----------
// Uten JavaScript vises begge pakkene under hverandre. Her slås bryteren på; selve overgangen er CSS.
const prisKort = document.querySelector<HTMLElement>('.pris-kort');
if (prisKort) {
  const valg = [...prisKort.querySelectorAll<HTMLButtonElement>('[data-velg]')];
  const paneler = [...prisKort.querySelectorAll<HTMLElement>('[data-panel]')];
  const knapp = prisKort.querySelector<HTMLAnchorElement>('.pakke-knapp');
  const tekst = { grunn: ['grunnpakken', 'Spør om grunnpakken'], '3d': ['skreddersøm med 3D', 'Spør om skreddersøm + 3D'] } as const;
  const velg = (id: keyof typeof tekst) => {
    prisKort.dataset.valgt = id;
    for (const v of valg) v.setAttribute('aria-pressed', String(v.dataset.velg === id));
    for (const p of paneler) p.inert = p.dataset.panel !== id;
    if (knapp) [knapp.dataset.pakke, knapp.textContent] = tekst[id];
  };
  for (const v of valg) v.addEventListener('click', () => velg(v.dataset.velg as keyof typeof tekst));
  prisKort.classList.add('har-valg');
  velg('grunn');
}

// ---------- Pakkeknappene: lenken går til kontaktskjemaet, og meldingen får et startpunkt hvis den er tom ----------
for (const lenke of document.querySelectorAll<HTMLAnchorElement>('[data-pakke]')) {
  lenke.addEventListener('click', () => {
    const melding = document.querySelector<HTMLTextAreaElement>('[data-skjema] textarea[name="melding"]');
    if (melding && !melding.value.trim()) melding.value = `Vi er interessert i ${lenke.dataset.pakke}. `;
  });
}

// ---------- Kontaktskjema: fyller ut en e-post i brukerens eget e-postprogram ----------
const skjema = document.querySelector<HTMLFormElement>('[data-skjema]');
skjema?.addEventListener('submit', (e) => {
  e.preventDefault();
  const data = new FormData(skjema);
  const felt = (navn: string) => String(data.get(navn) ?? '').trim();
  const [navn, bedrift, melding] = [felt('navn'), felt('bedrift'), felt('melding')];
  const emne = `Nettside for ${bedrift || navn}`;
  const tekst = `Hei UngPluss!\n\n${melding}\n\nHilsen\n${navn}${bedrift ? `, ${bedrift}` : ''}`;
  window.open(`mailto:Ungplusswebdesignub@gmail.com?subject=${encodeURIComponent(emne)}&body=${encodeURIComponent(tekst)}`, '_self');
  meld(skjema.querySelector('.skjema-status'), 'E-posten er klar i e-postprogrammet ditt. Åpnet det seg ikke? Bruk «Kopier adressen» og send selv.');
});
