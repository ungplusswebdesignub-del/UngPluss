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
- Skjermbilder og QR fra Oscar legges i `public/furefjellet/` med navnene som brukes i `index.html`.

## Språk
- All synlig tekst er på naturlig, konkret norsk – ingen AI-klisjeer eller svada («sømløs», «løft virksomheten til nye høyder»).
- Ekte tankestrek `–` (aldri `-` eller `--` som tankestrek) og norske anførselstegn `«»` (aldri `"`).
- `npm.cmd test` sjekker typografien i `index.html`.

## Design
- Farger og fonter står som CSS-variabler øverst i `src/style.css` – bruk dem, ikke nye hex-verdier.
- Korall (`--korall`) kun til primær-CTA og få blikkfang. Tekst på korall er skifer.
- Fonter: Plus Jakarta Sans (overskrifter), Inter (brødtekst), JetBrains Mono (små tekniske merkelapper).

## Team og kontakt
- Teamet er Nathaniel, Oscar og Leonard. Omtal dem samlet – ikke dikt opp titler eller roller.
- E-post: Ungplusswebdesignub@gmail.com. Facebook, Instagram, TikTok og YouTube-lenkene står i bunnteksten i `index.html`.
