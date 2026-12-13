# UngPluss – nettside

Nettsiden til UngPluss Webdesign UB (Vite + TypeScript). Live: https://ungplusswebdesignub-del.github.io/UngPluss/

## Windows og kommandoer
- Vi er på Windows: bruk alltid `npm.cmd`, aldri `npm`.
- `npm.cmd run forhandsvis` – starter utviklingsserveren og åpner siden i nettleseren (http://localhost:5173/UngPluss/), oppdateres mens du endrer · `npm.cmd run dev` – utviklingsserver · `npm.cmd run build` – bygg · `npm.cmd test` – innholds- og nettlesertester (Playwright/Chromium, ca. 50 s)
- `npm.cmd run shots` – skjermbilder i tre bredder til `tests/shots/` (bygg først) · `npm.cmd run bilder` – nye Furefjellet-skjermbilder · `npm.cmd run modeller -- "<telefon-mappe>" "<laptop-mappe>"` – nye GLB-filer fra FBX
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
- Farger og fonter står som CSS-variabler øverst i `src/style.css` – bruk dem, ikke nye hex-verdier. Skygger tones mot skifer med `rgb(var(--skygge) / …)`, aldri ren svart.
- Skifer og hvit bærer siden, turkis er merkevarefargen (logoen, tellekotene, markeringer på mørk bunn). Petrol (`--petrol`, dyp blågrønn) er handlingsfargen: primærknapper og markeringer på lys bunn, med hvit tekst. Ingen oransje eller korall.
- Ingen AI-klisjédekor: ingen gnister/stjerner, glød- eller blur-blobs, pyntegradienter, ikoner som bare pynter, piller/badges over overskrifter eller pilsymboler etter knappetekst. Struktur (streker, nummer) brukes bare når innholdet faktisk er en rekkefølge.

## Bevegelse og ytelse
- CSS først: all bevegelse er `@keyframes` og `transition` i `src/style.css`. `main.ts` beveger ingenting selv – det setter bare klasser og CSS-variabler (`.vent`, `data-oppstart`, `--p`, `--rull`, `--k`, `--mx`/`--my`, `--x`/`--w`, `--rx`/`--ry`, `data-retning`), og scroll-arbeid samles i én `requestAnimationFrame`. Eneste unntak er 3D-heroen i WebGL (se 3D).
- Animer kun `transform` og `opacity` – aldri `width`, `height`, `top`/`left`, marginer, padding eller farger. `npm.cmd test` sjekker alle `transition` og `@keyframes` (hold `calc(..., ...)` ute av `transition`-kortformen, bruk `transition-delay`).
- Tokener: `--kurve` (rask ut, uten overshoot), `--rask` 160 ms, `--middels` 320 ms, `--rolig` 640 ms. Ingen sprett, ingen løkker – unntaket er kotene i Furefjellet-seksjonen (se under).
- Innlasting (ren CSS, starter ved første maling, ferdig innen 1 s – testet; første gang i økten kommer oppstartsskjermen foran, se under): `.inn-ned` på menyen, `.ord-inn` ord for ord på h1, `.inn` med `--d` for rekkefølge.
- Scroll-reveal: `data-reveal` (+ `--d`). `main.ts` skjuler bare det som ligger under skjermkanten ved lasting og viser det én gang. Sikringer: passerte elementer vises straks, `beforeprint` viser alt, og svarer ikke IntersectionObserver innen 1,5 s, vises alt.
- Kotene i Furefjellet-seksjonen (`.koter > g`): dreier seg om samme midtpunkt mens du ruller forbi (`--k` 0–1 på SVG-en, `--f` per kote gir styrke og retning, maks ca. ±19°) og flytter seg med musen (`--mx`/`--my` −1…1, bare mus, `--z` per kote gir dybde – de innerste flytter seg mest). Begge følger input direkte og jevnes ut med én `transition` på `transform`. Inngang én gang: kotene vokser fram innenfra og ut (`opacity` + `scale` 0,9→1, under 1 s) når `.case-hode` mister `.vent`. Alltid i bevegelse: hver kote går i en langsom bane (`@keyframes drift` på `.koter > g > g > g`: forskyvning ca. ±15 viewBox-enheter + litt skala og rotasjon, 16–31 s per runde, annenhver vei, faseforskjøvet med `--i`), så ringene glir i forhold til hverandre. En lysbølge går utover fra midten (`@keyframes bolge`, opasitet 0,45–1 på `<use>`, 7 s). Rotasjon av nesten runde ringer om eget midtpunkt synes nesten ikke – det er forskyvningen som leses som liv. Løkkene er valgt av brukeren (2026-12-10 og 2026-12-13) og står stille (`animation-play-state: paused`) til `.case.synlig` er satt av `main.ts` (IntersectionObserver), så de ikke tegner utenfor skjermen. Aldri CSS-`transform` på `<use>` – det overstyrer kotens egen `transform`-attributt.
- Rulling: fremdriftslinjen `.fremdrift` under menyen følger `--p` (0–1), og telefonen i toppbildet glir opp foran PC-bildet via `--rull` (maks 10 % av skjermhøyden).
- Streken over hvert steg i «Slik jobber vi» tegnes fra venstre når steget kommer til syne – stegene er en rekkefølge, så strukturen betyr noe.
- Understrek som tegnes fra venstre (`scaleX`) på menyen og de sosiale kanalene. Knapper løfter seg 2 px ved hover og trykkes inn ved klikk.
- Bildeveksleren: turkis strek (`.galleri-strek`) glir til valgt fane, nytt bilde glir inn fra siden du blar mot (`data-retning`). Skjermbildene åpnes forstørret i `<dialog class="lysboks">`.
- Redusert bevegelse: animasjonene og 3D-en er alltid på – ingen bryter, og `prefers-reduced-motion` (f.eks. Windows med «Animasjonseffekter» av) skrur dem ikke av. Derfor holdes bevegelsen kort og rolig: under 1 s (unntatt oppstartsskjermen), små forflytninger, ingen løkker (unntatt kotene), og innhold blir aldri sittende skjult eller hoppe i layouten. `npm.cmd test` sjekker at ingenting skrur dem av.

## Furefjellet-seksjonen
- Kunden ser bare det som trengs for å bestemme seg: tittel, én salgssetning, «Åpne Furefjellet» og bildeveksleren. Oppdraget og leveranselisten ligger bak én `<details class="case-mer">` («Se hva vi leverte» / «Lukk listen», + som blir ×). Ingen `data-reveal` inne i `<details>` – lukket innhold har ingen størrelse og ville blitt sittende med `.vent`.

## Oppstartsskjerm
- Vises én gang per økt: det lille skriptet øverst i `<head>` i `index.html` sjekker `sessionStorage` (`ungpluss-oppstart`), setter nøkkelen og legger `vis-oppstart` på `<html>`. Kaster `sessionStorage` (privat modus, blokkert lagring) eller er JavaScript av, vises den ikke i det hele tatt. Klassen på `<html>` heter `vis-oppstart` – aldri `oppstart`, som er selve skjermen (`.oppstart`).
- Forløpet (ren CSS fra første maling, ca. 2,45 s – et bevisst unntak fra «under 1 s» som følger av bestillingen 2026-12-13 på et forløp i tre faser): «UNGPLUSS» kommer inn bokstav for bokstav (0–0,3 s) · lastelinjen fylles (`scaleX`, 0,1–1,5 s) · ordet trekkes sammen til «UP+» (0,55–1,1 s): N og G glir inn i U, «LUSS» trekkes sammen til +, U og P vokser 2,1× og krysstones over i logoens turkise U og hvite P · «WEBDESIGN UB» (Inter 400, versaler, sporing 0,42em, `--lys-dempet`) når linjen er full (1,5 s) · skjermen toner ut (2,05–2,45 s).
- Bokstavforskyvningene `--x`/`--y` i `index.html` er målt i em med Plus Jakarta Sans 800. Endres fontstørrelse, sporing eller bokstaver i ordet eller logoen, må de måles på nytt (midtpunkt til midtpunkt, med animasjonene skrudd av).
- Kan aldri bli sittende: `pointer-events: none` og `aria-hidden` hele tiden, og CSS-en slutter på opasitet 0 selv om JavaScript feiler. `main.ts` setter bare `data-oppstart="ute"` og sender hendelsen `oppstart-ut` når uttoningen begynner (3D-laptopen åpner seg da), og fjerner elementet når `o-ut`-animasjonen er ferdig (`getAnimations()` + `finished`, ikke en klokke fra navigasjonsstart – stilarket kan komme sent) – med et tidsavbrudd på 3,2 s fra `main.ts` kjører som reserve. Ingen scroll-lås (det ville flyttet layouten).
- Heroens innlasting (`.inn`, `.inn-ned`, `.ord-inn span`) forsinkes med `html.vis-oppstart` til skjermen toner ut. Klassen blir stående resten av besøket, ellers endres forsinkelsen midt i animasjonene.
- Ingen oransje her heller: U og + er turkis, P er hvit, bakgrunnen `--skifer`.
- Testene hopper over skjermen som standard (`åpne()` og `tests/shots.mjs` setter nøkkelen); testene av selve skjermen åpner med `åpneMedOppstart()`.

## 3D
- Heroen (`src/helt3d.ts`, Three.js, lastes med dynamisk import etter første maling – egen fil, ca. 160 kB gzip): laptop og telefon (`src/enheter.ts`) står på et flatt platå i kote-terrenget (`src/terreng.ts`). Laptopen åpner seg og skjermen våkner når den kommer inn, telefonen snur seg mot deg. Kameraet tilpasses så enhetene fyller plassen til de flate skjermbildene (over bildeteksten). De flate bildene er skjult fra første maling (CSS `:has()` på lerretet, så de ikke blinker før 3D-en kommer) og står igjen for skjermlesere og som reserve: `data-enheter="mangler"`, ikke klar innen 5 s (`.vis-flate` på `.helt`, satt av `main.ts`) eller JavaScript av (`<noscript>` i `index.html`).
- Terrenget: høydekurver med tellekote i turkis hver femte, én petrol kote som følger musen (bare i skråninger) eller klatrer når du ruller. Viskes ut i shaderen fra kanten av tekstkolonnen, så enhetene ikke tones bort.
- Modellene: `public/assets/3d/laptop.glb`, `telefon.glb` og tastaturmasken `laptop-taster.png`, laget fra FBX-filene i zip-ene med `npm.cmd run modeller`. Skriptet lagrer bare form, deler (kropp, lokk, ramme, skjerm, knapp, linse …) og skjermflater med egne 0–1-UV-er – ingen farger. Budsjett (testet): laptop < 350 kB, telefon < 100 kB.
- Farger fra CSS-variablene: mørk skifer-aluminium på lokk og telefon, tastaturet fargelegges fra masken (mørkere taster, tegn i `--lys-dempet`), blank nesten svart glassramme, turkis kameraøy og sideknapper på telefonen. Skjermene lyser selv og tonekartlegges ikke (riktige farger). `NeutralToneMapping` og miljølys fra `RoomEnvironment` – ikke utvasket, ikke overeksponert.
- Skjermbildene: laptopen viser 01–03, telefonen 04–06, beskåret som «cover» med toppen av siden synlig. Visningsknappene «Forside», «3D-modell» og «Delområde» under bildene bytter begge skjermene (dempes, byttes, skrus opp – telefonen litt etter) og de flate bildene med alt-tekst. Bildet lastes allerede når du peker på knappen.
- JS-ytelse: maks 2× pikseltetthet (1,5× på berøringsskjerm). Tegner bare når noe endrer seg, og bare når heroen er synlig og fanen er åpen (`data-tegner` står på mens det tegner). Ingen nye objekter i tegneløkken (tall og ferdige vektorer, musetreffet regnes ut langs strålen). Sju materialer til ti deler, én felles skyggeflate, hvert skjermbilde lastes én gang og lastes opp før byttet. `data-ytelse` viser tegnekall, trekanter, geometrier og teksturer (testet: ≤ 16 kall, ≤ 8 teksturer).
- Reserve og opprydding: uten WebGL2 fjernes lerretet. Mangler en modell eller et startbilde, står de flate bildene igjen (`data-enheter="mangler"`). Går WebGL-konteksten tapt, frigjøres alt med `dispose()` (`data-minne`) og de flate bildene kommer tilbake. Testene kjører uten WebGL som standard; 3D-testene åpner siden med `{ webgl: true }`.
- CSS-3D-tilten (`--rx`/`--ry`, bare mus, maks 5°) gjelder de flate bildene når 3D ikke er i bruk, og bildeveksleren lenger ned (3°).
- Lisens: zip-filene med modellene hadde ingen lisensfil. Avklar hvor de kommer fra og hva lisensen krever (kreditering? kommersiell bruk?) før siden publiseres med dem.

## Furefjellet-bilder
- Ligger i `public/assets/furefjellet/`: `01-hero-desktop.png`, `02-3d-utforsk.png`, `03-delomrade-panel.png` (PC), `04-mobil-hero.png`, `05-mobil-3d.png`, `06-mobil-delomrade.png` (mobil) og `qr-furefjellet.svg` (eller `.png`).
- `npm.cmd run bilder` tar 01–06 på nytt fra live-siden. Oscars egne filer med samme navn kan erstatte dem.
- Ved bygg (`manglendeBilder` i `vite.config.ts`): et skjermbilde som mangler blir en plassholder med filnavnet, og QR-blokken tas bort til en QR-fil finnes – ingen ødelagte bildeikoner, ingen 404.
- Når Furefjellet er endelig godkjent, skal Furefjellet-siden få en diskret «Utviklet av UngPluss»-lenke i bunnteksten som peker hit. Det gjøres i Furefjellet-repoet.

## Priser
- Seksjonen `#priser` (mellom «Slik jobber vi» og «Kontakt», «Priser» i menyen) bygger på forretningsplanen/pitchen (2026-12-13): grunnpakke fra 5 000 kr (eget design i Figma, mobiltilpasset, rask kode, kontaktskjema) og skreddersøm + 3D fra 12 000 kr (alt i grunnpakken + 3D-modell, områdekart eller større spesialfunksjoner, prises etter arbeidsmengde). Fastpris avtales før start, og som UB under 140 000 kr i omsetning tar vi ikke MVA. Endres prisene, endres de her, i `index.html` og i innholdstesten.
- Ikke dikt opp noe utover pitchen: ingen månedspriser, timepris, «mest populær»-merke eller kundeantall. Telefonnummer, budsjett og roller fra pitchen står ikke på siden.
- Ett kort med en bryter (`.pakkevalg`, `aria-pressed`-knapper i `role="group"`) i alle bredder: begge prisene står i bryteren, så de kan sammenlignes uten å bla, og pakke 2 viser «Alt i grunnpakken» + tilleggene. Panelene ligger i samme rute (ingen høydehopp), det skjulte er `inert`. `main.ts` slår bryteren på med `.har-valg`; uten JavaScript vises begge pakkene under hverandre. Grunnpakken er valgt først (forretningsplanen regner med at de fleste kundene tar den).
- Knappen «Spør om …» (`.pakke-knapp`) følger valget og går til kontaktskjemaet og skriver et startpunkt i meldingen hvis den er tom (`data-pakke`).

## Team og kontakt
- Teamet er Nathaniel, Oscar og Leonard. Omtal dem samlet som teamet bak UngPluss Webdesign UB – ikke dikt opp titler eller roller.
- E-post: Ungplusswebdesignub@gmail.com
- Facebook: https://www.facebook.com/profile.php?id=61596279431928
- Instagram: https://www.instagram.com/ungplusswebdesignub/
- TikTok: https://www.tiktok.com/@ungpluss?lang=en
- YouTube: https://www.youtube.com/@Ung-PlussUB
- I bunnteksten har kanalene sine egne merker (SVG fra Simple Icons, CC0, `fill: currentColor`, `aria-hidden`) og en turkis prikk imellom – ønsket av brukeren 2026-12-13. Merkene er gjenkjenning, ikke pynt. Under 640 px brytes linjen, og prikkene tas bort.
- Kontaktskjemaet sender ingenting selv: det fyller ut en e-post i besøkendes eget e-postprogram (`mailto:`).
