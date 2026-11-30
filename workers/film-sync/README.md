# film-sync

Synk mellom Letterboxd og Trakt, så langt de to tillater det.

- **Letterboxd → Trakt, automatisk.** En Cloudflare Worker legger nye føringer fra Letterboxd-dagboka inn i Trakt-historikken, og vurderingene inn i Trakts ratinger.
- **Trakt → Letterboxd, for hånd.** `npm run letterboxd-csv` lager CSV-filer av Trakt-historikken, som du laster opp på letterboxd.com/import. Letterboxd gir ikke API-tilgang til private prosjekter og forbyr skraping, så noe annet går ikke.

Workeren har ingen nettadresse og ingen egen cron: `workers/scheduler` kaller `scheduled` hver 3. time kl. :30, en halvtime etter at `workers/activity` har lest Letterboxd-feeden.

## Letterboxd → Trakt

- **Kilden er D1 `watching`**, som `activity` fyller. Workeren henter ikke noe fra Letterboxd selv.
  - Dagboka står i `letterboxd`, fra RSS-feeden, med TMDB-id.
  - Det Trakt har fra før står i `watches` og `ratings`.
- **Markør:** `cursor` i KV er `published_at` for den nyeste føringen som er sendt. Hver kjøring tar føringene som er nyere. Den første kjøringen tar alt i tabellen, altså det feeden har vist siden `activity` begynte å lese den.
- **Ingen duplikater.** Trakt sjekker ikke selv om en visning finnes fra før. Derfor sendes ikke en føring når Trakt har samme film innen ett døgn (Oslo-tid). Det gjelder både en film som er scrobblet til Trakt og logget på Letterboxd, en som Trakts egen Letterboxd-import tok med, og en som kom fra Trakt i en Letterboxd-import.
- **Tidspunkt:** Letterboxd har bare dagen. Ble føringen skrevet samme dag som filmen ble sett, brukes tidspunktet føringen ble skrevet. Ellers brukes kl. 20:00 den dagen.
- **Vurderinger:** halve stjerner blir Trakts 1–10 (★★★½ = 7). Den nyeste føringen for en film bestemmer, og en vurdering Trakt alt har, sendes ikke på nytt. Bare nye føringer tas med, så en vurdering du endrer på Trakt etterpå, blir ikke overskrevet.
- **Utelatt:** føringer uten TMDB-id (et søk på tittel kan treffe feil film), og filmer Trakt ikke finner. Begge logges.
- **Ingenting fjernes.** En føring du sletter på Letterboxd, blir værende på Trakt.
- **Kvoter:** én kjøring bruker høyst 7 subrequests: to KV-lesinger, én D1-batch, to skrivinger til Trakt, én KV-skriving, og en fornyelse av tokenet med én KV-skriving hvert femte døgn eller så. Trakt tillater én skriving i sekundet, så workeren venter litt mellom de to.

### Trakt-tokenet

- Access-tokenet varer i 7 dager. Workeren fornyer det når det er under to døgn igjen.
- Refresh-tokenet kan bare brukes én gang. Det nye lagres i KV (`trakt_token`) før noe annet skjer.
- Feiler fornyelsen, feiler kjøringen med beskjed om å kjøre `npm run auth` på nytt. Markøren flyttes ikke, så ingenting går tapt.
- Gratiskontoer på Trakt kan ha én tilkoblet app. Workeren bruker den plassen.

## Trakt → Letterboxd

```sh
npm run letterboxd-csv -- --diary ~/Downloads/letterboxd-export/diary.csv
```

- Leser filmvisningene i `watches` med `wrangler d1 execute --remote` og skriver `letterboxd-import/trakt-01.csv` osv. Filene er under 1 MB, som er grensen hos Letterboxd.
- Kolonnene er `tmdbID`, `imdbID`, `Title`, `Year`, `WatchedDate` (dagen i Oslo) og `Rewatch`. Letterboxd finner filmen på TMDB-id først.
- **Utelatt:** visninger Letterboxd-dagboka har innen ett døgn. Uten `--diary` er det bare føringene feeden har vist. Med `diary.csv` fra en Letterboxd-eksport er det hele dagboka (der på tittel og år, fordi eksporten ikke har TMDB-id).
- Flere visninger av samme film på én dag blir én rad, fordi Letterboxd slår dem sammen uansett.
- `--from 2026-01-01` tar bare med visninger fra den dagen.
- `--ratings` tar med Trakts ratinger (`Rating10`) på den siste raden for hver film. **Pass på:** en importert vurdering erstatter den på Letterboxd, og importen kan ikke angres. Se over fila først.
- Det er trygt å laste opp samme fil to ganger: en rad med samme film og dag oppdaterer føringen i stedet for å lage en ny.

## Sette opp én gang

1. **App hos Trakt.** Lag en app på Trakts utviklerside (krever en verifisert GitHub-konto, ikke VIP). En «Development»-app holder. Legg `TRAKT_CLIENT_ID` i en env-fil, og `TRAKT_CLIENT_SECRET` bare hvis Trakt har gitt appen en.
2. **Gammel historikk (valgfritt).** Last opp Letterboxd-eksporten i Trakts egen import.
   - `activity` henter bare visninger fra en uke før den nyeste den har. Visningene fra importen er eldre, så de kommer ikke inn i `watches` av seg selv. Start backfillen på nytt (`INSERT OR IGNORE` gjør at ingenting blir dobbelt):

     ```sh
     npx wrangler d1 execute watching --remote --command "DELETE FROM state WHERE key IN ('history_done', 'history_end')"
     ```

   - Vent til backfillen er ferdig (`history_done` er `1` igjen, 500 visninger per kjøring) før steg 4. Ellers kan workeren sende føringer som importen allerede har lagt inn.
3. **Deploy** med `npm run deploy`. Første gang lages KV-navnerommet automatisk.
4. **Logg inn:**

   ```sh
   npm run auth -- <env-filene>
   ```

   - Skriptet viser en kode som du skriver inn på Trakts side.
   - Tokenet legges i workerens KV, og `TRAKT_CLIENT_ID` (og eventuelt secret) blir satt som hemmeligheter. Ingenting skrives ut.
   - `--dry-run` logger inn, men viser bare hva som ville blitt skrevet.

## Utvikling

- `npm test` og `npm run typecheck`. Testene bygger `watching` av migrasjonene i `workers/activity`.
- En push til `main` som endrer workeren (eller `packages/worker`, eller migrasjonene til `watching`) blir testet, typesjekket, lintet og deployet av `.github/workflows/film-sync.yml` (stegene er `worker.yml` sine). Hemmelighetene blir liggende på workeren.
- `npm run dev` starter workeren lokalt. `curl "http://localhost:8787/__scheduled?cron=30+*/3+*+*+*"` kjører én synk.
