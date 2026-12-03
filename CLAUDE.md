# UngPluss – nettside

Nettsiden til UngPluss Webdesign UB (Vite + TypeScript). Live: https://ungplusswebdesignub-del.github.io/UngPluss/

## Windows og kommandoer
- Vi er på Windows: bruk alltid `npm.cmd`, aldri `npm`.
- `npm.cmd run dev` – utviklingsserver · `npm.cmd run build` – bygg · `npm.cmd test` – innholds- og nettlesertester (Playwright/Chromium, ca. 30 s)
- `npm.cmd run shots` – skjermbilder i tre bredder til `tests/shots/` (bygg først) · `npm.cmd run bilder` – nye Furefjellet-skjermbilder
- `/synk` henter siste endringer fra GitHub. `/publiser [melding]` bygger, tester, committer og pusher til `main`.
- Push til `main` publiserer automatisk til GitHub Pages (`.github/workflows/deploy.yml`, som også kjører testene).

## Filer, sikkerhet og git
- Endre kun filer inne i denne prosjektmappen. Ikke kopier inn filer utenfra uten å lese dem først, og aldri private eller sensitive filer.
- Bruk aldri `git reset --hard` eller `git clean`. Bruk `git stash` for å legge bort endringer.
- Hent endringer med `git pull --ff-only`. Aldri force-push.
- `node_modules/`, `dist/`, `tests/shots/` og `.claude/settings.local.json` skal aldri i git. Sjekk `git diff --cached --name-only` før commit.

## Språk og typografi
- All synlig tekst, knapper, merkelapper, kommentarer og metadata er på naturlig, konkret norsk – ingen AI-klisjeer eller svada («sømløs», «løft virksomheten til nye høyder»).
- Ekte tankestrek `–` (aldri `-` eller `--` som tankestrek) og norske anførselstegn `«»` (aldri `"`). `npm.cmd test` sjekker `index.html`.
- Plus Jakarta Sans til overskrifter (700–800, tett sporing), Inter til brødtekst, JetBrains Mono kun til små tekniske merkelapper (nettleserlinjen).
- Knappetekst sier hva som skjer: «Skriv e-posten», «Kopier adressen», «Åpne Furefjellet».

## Farger og uttrykk
- Farger og fonter står som CSS-variabler øverst i `src/style.css` – bruk dem, ikke nye hex-verdier.
- Skifer og hvit bærer siden, turkis er merkevarefargen, korall (`--korall`) kun til primær-CTA og få blikkfang. Tekst på korall er skifer.
- Ingen AI-klisjédekor: ingen gnister/stjerner, glød- eller blur-blobs, pyntegradienter, ikoner som bare pynter, piller/badges over overskrifter eller pilsymboler etter knappetekst. Struktur (streker, nummer) brukes bare når innholdet faktisk er en rekkefølge.

## Bevegelse og ytelse
- Animer kun `transform` og `opacity` – aldri `width`, `height`, `top`/`left`, marginer eller farger. `npm.cmd test` sjekker alle `transition` og `@keyframes`.
- Tokener: `--kurve` (rask ut, uten overshoot), `--rask` 160 ms, `--middels` 320 ms, `--rolig` 640 ms. Ingen sprett, ingen løkker.
- Innlasting (ren CSS, starter ved første maling, ferdig innen 1 s – testet): `.inn-ned` på menyen, `.ord-inn` ord for ord på h1, `.inn` med `--d` for rekkefølge.
- Scroll-reveal: `data-reveal` (+ `--d`). `main.ts` skjuler bare det som ligger under skjermkanten ved lasting og viser det én gang. Sikringer: passerte elementer vises straks, `beforeprint` viser alt, og svarer ikke IntersectionObserver innen 1,5 s, vises alt.
- Fremdriftslinjen `.fremdrift` under menyen følger rullingen via `--p` (0–1).
- Bildeveksleren: korall strek (`.galleri-strek`) glir til valgt fane, nytt bilde glir inn fra siden du blar mot (`data-retning`). Skjermbildene åpnes forstørret i `<dialog class="lysboks">`.
- Redusert bevegelse: skriptet i `<head>` setter `html.rolig` (systeminnstilling, eller bryteren «Animasjoner» i bunnteksten, lagret i `localStorage`) før første maling. Da flytter ingenting seg; eneste unntak er korte toninger (kun `opacity`) som tilbakemelding på klikk. Bryteren kan også slå animasjoner på for den som vil.
- Windows med «Animasjonseffekter» av gir redusert bevegelse. Bruk bryteren i bunnteksten for å se full bevegelse når du tester.

## Furefjellet-bilder
- Ligger i `public/assets/furefjellet/`: `01-hero-desktop.png`, `02-3d-utforsk.png`, `03-delomrade-panel.png`, `04-mobil-hero.png` og `qr-furefjellet.svg` (eller `.png`).
- `npm.cmd run bilder` tar 01–04 på nytt fra live-siden. Oscars egne filer med samme navn kan erstatte dem.
- Ved bygg (`manglendeBilder` i `vite.config.ts`): et skjermbilde som mangler blir en plassholder med filnavnet, og QR-blokken tas bort til en QR-fil finnes – ingen ødelagte bildeikoner, ingen 404.
- Når Furefjellet er endelig godkjent, skal Furefjellet-siden få en diskret «Utviklet av UngPluss»-lenke i bunnteksten som peker hit. Det gjøres i Furefjellet-repoet.

## Team og kontakt
- Teamet er Nathaniel, Oscar og Leonard. Omtal dem samlet som teamet bak UngPluss Webdesign UB – ikke dikt opp titler eller roller.
- E-post: Ungplusswebdesignub@gmail.com
- Facebook: https://www.facebook.com/profile.php?id=61596279431928
- Instagram: https://www.instagram.com/ungplusswebdesignub/
- TikTok: https://www.tiktok.com/@ungpluss?lang=en
- YouTube: https://www.youtube.com/@Ung-PlussUB
- Kontaktskjemaet sender ingenting selv: det fyller ut en e-post i besøkendes eget e-postprogram (`mailto:`).
