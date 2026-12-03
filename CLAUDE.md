# UngPluss – nettside

Nettsiden til UngPluss Webdesign UB (Vite + TypeScript). Live: https://ungplusswebdesignub-del.github.io/UngPluss/

## Windows og kommandoer
- Vi er på Windows: bruk alltid `npm.cmd`, aldri `npm`.
- `npm.cmd run dev` – utviklingsserver · `npm.cmd run build` – bygg · `npm.cmd test` – innholdstester
- `/synk` henter siste endringer fra GitHub. `/publiser [melding]` bygger, tester, committer og pusher til `main`.
- Push til `main` publiserer automatisk til GitHub Pages (`.github/workflows/deploy.yml`).

## Filer og git
- Endre kun filer inne i denne prosjektmappen.
- Bruk aldri `git reset --hard` eller `git clean`. Bruk `git stash` for å legge bort endringer.
- Hent endringer med `git pull --ff-only`. Aldri force-push.
- `node_modules/`, `dist/`, `tests/shots/` og `.claude/settings.local.json` skal aldri i git.

## Språk
- All synlig tekst er på naturlig, konkret norsk – ingen AI-klisjeer eller svada («sømløs», «løft virksomheten til nye høyder»).
- Ekte tankestrek `–` (aldri `-` eller `--` som tankestrek) og norske anførselstegn `«»` (aldri `"`).
- `npm.cmd test` sjekker typografien i `index.html`.

## Design
- Farger og fonter står som CSS-variabler øverst i `src/style.css` – bruk dem, ikke nye hex-verdier.
- Korall (`--korall`) kun til primær-CTA og få blikkfang. Tekst på korall er skifer.
- Fonter: Plus Jakarta Sans (overskrifter), Inter (brødtekst), JetBrains Mono (små tekniske merkelapper).
- Ingen AI-klisjédekor: ingen gnister/stjerner, glød- eller blur-blobs, pyntegradienter, ikoner som bare pynter, piller/badges over overskrifter eller pilsymboler etter knappetekst. Struktur (streker, nummer) brukes bare når innholdet faktisk er en rekkefølge.

## Bevegelse og ytelse
- Animer kun `transform` og `opacity` – aldri `width`, `height`, `top`/`left`, marginer eller farger. `npm.cmd test` sjekker alle `transition` og `@keyframes`.
- Bruk tokenene `--kurve`, `--rask` (160 ms), `--middels` (320 ms) og `--rolig` (640 ms). Ingen sprett, ingen overshoot, ingen løkker.
- Hero: CSS-klassen `.inn` med `--d` for rekkefølge. Scroll-reveal: `data-reveal` (og eventuelt `--d`). `main.ts` skjuler bare elementer som ligger under skjermkanten ved lasting, og viser dem én gang – innhold kan aldri bli sittende på `opacity: 0`.
- `prefers-reduced-motion: reduce` skrur av all bevegelse; alt vises umiddelbart. Eneste unntak er korte toninger (kun `opacity`) som tilbakemelding på klikk – bildeveksleren, knappenes hover-lag og kopier-beskjeden.
- Bildeveksleren: én korall strek (`.galleri-strek`) glir til valgt fane, og nytt bilde glir inn fra siden du blar mot (`data-retning`).
- Mange Windows-maskiner har «Animasjonseffekter» slått av, som gir redusert bevegelse. Slå det på under Innstillinger → Tilgjengelighet → Visuelle effekter for å se full bevegelse når du tester.
- `npm.cmd run shots` scroller gjennom siden og feiler hvis noe blir sittende usynlig, ved JS-feil eller horisontal scroll.

## Furefjellet-bilder
- Ligger i `public/assets/furefjellet/`: `01-hero-desktop.png`, `02-3d-utforsk.png`, `03-delomrade-panel.png`, `04-mobil-hero.png` og `qr-furefjellet.svg`.
- `npm.cmd run bilder` tar skjermbilde 01–04 på nytt fra live-siden. Oscars egne filer med samme navn kan erstatte dem.
- Mangler et skjermbilde, viser siden filnavnet i en plassholder. Mangler QR-koden, skjules QR-blokken.

## Team og kontakt
- Teamet er Nathaniel, Oscar og Leonard. Omtal dem samlet – ikke dikt opp titler eller roller.
- E-post: Ungplusswebdesignub@gmail.com. Facebook, Instagram, TikTok og YouTube-lenkene står i bunnteksten i `index.html`.
