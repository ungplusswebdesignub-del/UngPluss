---
description: Bygg, test, commit og push nettsiden til GitHub Pages
argument-hint: "[commit-melding]"
---

Publiser nettsiden. Vi er på Windows: bruk `npm.cmd`. Stopp ved første feil og forklar den – ikke commit noe som ikke bygger.

1. Kjør `npm.cmd run build`.
2. Hvis `package.json` har et `test`-skript: kjør `npm.cmd test`.
3. Kjør `git add -A`.
4. Kjør `git diff --cached --name-only`. Hvis noe under `tests/shots/` eller `.claude/settings.local.json` er med: fjern det fra staging med `git restore --staged <fil>`, sjekk `.gitignore`, og si fra.
5. Hvis ingenting er staget: si at det ikke er noe nytt å publisere, og stopp.
6. Commit. Bruk «$ARGUMENTS» som melding hvis den ikke er tom, ellers en kort norsk beskrivelse av endringene.
7. Kjør `git push origin main`. Hvis det avvises fordi GitHub har nyere commits: kjør `git pull --ff-only` og prøv igjen én gang. Aldri force-push, aldri `git reset --hard` eller `git clean`.

Avslutt med commit-hashen og live-lenken: https://ungplusswebdesignub-del.github.io/UngPluss/ (GitHub Actions trenger et par minutter før endringen er live).
