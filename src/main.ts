import './style.css';

const roligBevegelse = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Bilder som mangler: vis plassholder med filnavnet. QR-koden skjules helt i stedet.
// Ikke img.decode(): den avviser lazy-bilder i skjulte faner selv om filen finnes.
for (const img of document.querySelectorAll<HTMLImageElement>('.skjerm img')) {
  const mangler = () => {
    const qr = img.closest('.qr');
    if (qr) qr.setAttribute('hidden', '');
    else img.closest('.skjerm')?.classList.add('mangler');
  };
  img.addEventListener('error', mangler);
  // Feilet før skriptet kjørte? Prøv på nytt i et testbilde (naturalWidth alene er 0 også for SVG uten størrelse).
  if (img.complete && !img.naturalWidth) {
    const test = new Image();
    test.onerror = mangler;
    test.src = img.currentSrc || img.src;
  }
}

// Scroll-reveal: bare elementer som ligger under skjermkanten ved lasting skjules og glir inn én gang.
// Alt som allerede er synlig eller passert, vises med en gang – innhold kan aldri bli sittende usynlig.
const reveal = [...document.querySelectorAll<HTMLElement>('[data-reveal]')];
if (!roligBevegelse && 'IntersectionObserver' in window) {
  const vis = (el: Element) => el.classList.remove('vent');
  const observer = new IntersectionObserver(
    (oppføringer) => {
      for (const o of oppføringer) {
        if (o.isIntersecting || o.boundingClientRect.top < 0) {
          vis(o.target);
          observer.unobserve(o.target);
        }
      }
    },
    { rootMargin: '0px 0px -8% 0px' },
  );
  for (const el of reveal) {
    if (el.getBoundingClientRect().top > innerHeight) {
      el.classList.add('vent');
      observer.observe(el);
    }
  }
  addEventListener('beforeprint', () => reveal.forEach(vis));
}

// Bildeveksler for Furefjellet (WAI-ARIA tabs: klikk eller piltaster).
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

// Kopier e-postadressen – nyttig for dem som ikke har et e-postprogram koblet til mailto-lenker.
for (const knapp of document.querySelectorAll<HTMLButtonElement>('[data-kopier]')) {
  const status = knapp.parentElement?.querySelector('.kopier-status');
  knapp.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(knapp.dataset.kopier!);
      if (status) status.textContent = 'Kopiert – lim inn i e-posten din.';
    } catch {
      if (status) status.textContent = 'Kunne ikke kopiere. Marker adressen over og kopier den selv.';
    }
    status?.classList.remove('vis');
    void (status as HTMLElement | null)?.offsetWidth; // start toningen på nytt ved gjentatte klikk
    status?.classList.add('vis');
  });
}
