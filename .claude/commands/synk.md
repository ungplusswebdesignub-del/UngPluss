---
description: Hent siste endringer fra GitHub trygt og bygg prosjektet
---

Synk prosjektet med GitHub. Vi er på Windows: bruk `npm.cmd`. Bruk aldri `git reset --hard` eller `git clean`.

1. Kjør `git status` og vis resultatet kort.
2. Hvis det finnes ulagrede endringer: list filene og spør om de skal commites eller legges bort med `git stash`. Vent på svar før du går videre. Ikke forkast noe.
3. Kjør `git pull --ff-only`. Hvis det feiler fordi lokal og GitHub har gått fra hverandre: stopp, forklar hva som skjedde og foreslå neste steg. Ikke merge eller rebase uten å spørre.
4. Kjør `npm.cmd run build`.

Avslutt med én–to linjer: hvilke commits som kom inn, og om bygget gikk gjennom.
