import './style.css';

const rot = document.documentElement;
// Klassen «rolig» eller «full» settes av et lite skript i <head> før første maling.
const erRolig = () => rot.classList.contains('rolig');

// Manglende bilder håndteres ved bygg (vite.config.ts), så siden viser aldri ødelagte bildeikoner.

// ---------- Scroll-reveal ----------
// Bare elementer som ligger under skjermkanten ved lasting skjules, og de vises én gang.
// Sikringer mot innhold som blir sittende usynlig: passerte elementer vises straks, utskrift viser alt,
// og svarer ikke IntersectionObserver innen 1,5 s, vises alt.
const reveal = [...document.querySelectorAll<HTMLElement>('[data-reveal]')];
const vis = (el: Element) => el.classList.remove('vent');
if (!erRolig() && 'IntersectionObserver' in window) {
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

// ---------- Fremdriftslinje ----------
const fremdrift = document.querySelector<HTMLElement>('.fremdrift');
let rammeBestilt = false;
const oppdaterFremdrift = () => {
  rammeBestilt = false;
  const maks = rot.scrollHeight - innerHeight;
  fremdrift?.style.setProperty('--p', String(maks > 0 ? Math.min(1, scrollY / maks) : 0));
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

// ---------- Bryter for animasjoner (lagres, og vinner over systeminnstillingen) ----------
const bryter = document.querySelector<HTMLButtonElement>('[data-bevegelse-bryter]');
const visBryter = () => {
  if (!bryter) return;
  bryter.setAttribute('aria-pressed', String(!erRolig()));
  bryter.querySelector('.bryter-tilstand')!.textContent = erRolig() ? 'av' : 'på';
};
visBryter();
bryter?.addEventListener('click', () => {
  const rolig = !erRolig();
  rot.classList.toggle('rolig', rolig);
  rot.classList.toggle('full', !rolig);
  if (rolig) reveal.forEach(vis);
  try {
    localStorage.setItem('bevegelse', rolig ? 'av' : 'på');
  } catch {
    // Privat modus uten lagring: valget gjelder bare denne sidevisningen.
  }
  visBryter();
});
