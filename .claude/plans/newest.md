     ISLAND_LIMITER og alle kilde-vars; src/middleware.ts mister øy-grensen; src/lib/settings.ts krymper til de to
     Cloudflare-hemmelighetene deployen trenger. Slettes også: src/lib/sources.ts, mock.ts + mock-data.json, ask()-laget i
     runtime.ts, parserne for TMDB/Spotify/MusicBrainz/setlist.fm, og komponentene bare detaljsidene brukte (NowPlayingCard, Stage,
     AmbientBackdrop, lib/ambient-shader, skive-/omslagsshaderne). public/sw.js sin precache-liste og src/pwa.test.ts følger de nye
     adressene. README.md og AGENTS.md skrives om: medier er en ren D1-leser uten kilder og uten relé.

     3. jobb: ny app med GitHub-tidslinje.
     npm run new-app -- jobb (skriver 16 filer, .github/workflows/jobb.yml og raden i rotens README.md). Deretter SITE-bindingen til
     D1 site (e298167f-145e-41c9-ac11-0c74a80c6f43) i apps/jobb/wrangler.jsonc, src/lib/stored.ts + test med årsspørringen mot
     github_items, src/lib/stream.ts + test som bygger radene (group: repo:<repo>, groupNoun: 'bidrag', så mange saker i samme repo
     kollapser), og src/pages/index.astro. Lenken er https://github.com/<repo>/pull|issues/<number>, samme mønster som
     apps/forside/src/lib/stored.ts:60-71, og repo valideres med samme regex før den blir en URL.

     4. startside: slett appen.
     apps/startside/** og .github/workflows/startside.yml. Koblingene, hver med en test som faller hvis den glemmes:
     workers/scheduler/src/jobs.ts + wrangler.jsonc + jobs.test.ts (STARTSIDE: 672 ut) + README.md; scripts/structure.ts
     ("apps/startside": "next" og LIB-regelen på linje 154) med fiksturene i structure.test.ts; KNOWN i
     scripts/conventions.test.ts (én tsconfigs-linje og tre ranges); hintet i scripts/rollout.ts:663; overrides-blokka i rotens
     package.json; build-inputen og doc-kommentaren i .github/workflows/astro-app.yml; seks linjer i rotens README.md;
     apps/forside/src/lib/moved-paths.ts + test får ['/start', '/jobb/'] (forside eier lmfaole.party/*, så gamle bokmerker lander der);
     kommentarene i apps/forside/wrangler.jsonc og AGENTS.md; fiksturen 'startside-pages' i apps/medier/src/pwa.test.ts; og
     apps/startside i kilden packages/designsystem/.claude/skills/designsystem-components/SKILL.md:215 (linja nevner også apps/podkast,
     som er borte), fulgt av npm run skills i hver app.

     5. relay: slett Workeren.
     workers/relay/**, .github/workflows/relay.yml, scripts/rotate-key.ts, NAMES-unntaket i scripts/conventions.test.ts:48-51,
     relé-seksjonen og to rader i rotens README.md, og omtalen i apps/medier/AGENTS.md. UPSTREAM_KEY finnes etter dette ingen steder.

     6. designsystem: fjern komponenter uten konsument (11.0.0).
     Først grep etter hver komponent i apps/* og packages/*; de uten treff går. Major, så packages/designsystem/README.md får en
     «Migrating to 11»-seksjon. src/lib/use-cases.ts, storySort i .storybook/preview.tsx, stories/components/overview.mdx og de
     designsystem-*-skillene som nevner dem må endres i samme commit, ellers faller
     packages/designsystem/src/skills.test.ts. Referansebildene til de slettede storyene fjernes i Docker.

     7. infrastruktur: D1 library, Hardcover, cf-audit, backuplista.
     packages/db/library/**, Hardcover-delen av workers/catalog, packages/db/README.md, og linjene for det slettede i
     scripts/cf-audit.allow.json og backuplista.

     8. lint: fullfør innstrammingen på det som står igjen: avgjør hvilke pedantic-regler som er husets stil og hvilke som er feil,
     --type-aware inn i lint-skriptet, packages/designsystem/oxlintrc.json og README.md:53-54 i takt, de 18 D1-generikkfeilene i
     workers/activity og workers/catalog, og de to formatfilene — til npm run check er grønn.

     Ressurser i Cloudflare som blir stående igjen

     Kode som ikke deployes, sletter ingenting i kontoen. Etter commit 5 er disse foreldreløse, og npm run cf:audit finner dem hver mandag:
     Workerne startside, medier-upstream og startside-upstream, KV-navnerommet SNAPSHOT, D1-databasen library, og
     rate-limit-navnerommene 1102 (medier sin øy) og 1201 (startside). Jeg sletter ingen av dem. Jeg lister dem opp når commitene står, så
     eieren tar det selv — en sletting i kontoen er ikke reverserbar, og library bør dumpes til R2 først.

     Ferdig betyr

     - npm run check er grønn (lint, typecheck, tester, skills), og npm run build i apps/medier, apps/jobb og packages/designsystem.
     - npm run preview -w apps/medier og -w apps/jobb: strømmen sett i nettleseren, i mobilbredde også — radhøyden med tre bildeformer om
       hverandre, «Eldre»-lenken, hvert filter, en tom måned, og at hver rad faktisk åpner riktig side hos kilden.
     - designsystem-review kjørt på begge sidene, og npm run test:visual grønn mot de oppdaterte referansebildene.
     - Dokumentasjonen i takt i samme commit som endringen: apps/medier/README.md + AGENTS.md, apps/jobb/README.md + AGENTS.md,
       packages/designsystem/README.md (10.3.0 og 11.0.0), workers/scheduler/README.md, packages/db/README.md og rotens README.md.
     - Ingen nøkkel og ingen hemmelighet i noen commit; apps/medier/src/lib/settings.ts beviser at appen ikke har noen.

     "/plan open" to edit this plan in Vim

❯ /plan open

✶ Elucidating…
  ⎿  Tip: Say "fan out subagents" to run work in parallel
                                                                                                                         2% until auto-compact
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
❯
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  Opus [▓▓▓▓▓▓▓▓░░] 82% of 200k |  D $145.32/$150 96% | ~/git/lmfaole | Context mode: autocompact
  ⏸ plan mode on (shift+tab to cycle) · esc to interrupt
# Tidslinjer og utlenker: medier → én strøm, startside → /jobb

## Kontekst

Repoet sto midt i en innstramming av `oxlintrc.json`: ~2 800 lint-feil, en stor del i `apps/medier` og `apps/startside`. Før de ble
fordelt på agenter snudde retningen: *«alt jeg vil ha egentlig er tidslinjene og lenker ut til tjenestene som har dataen.»*

Det er repoets egen regel, fra rotens `CLAUDE.md`: **«Nothing a source can give again (registry data, pictures) and nothing that can be
computed is stored.»** De 36 sidene i medier gjengir det Last.fm, Trakt, Letterboxd, Steam og RetroAchievements viser bedre selv — og
koster TMDB-, Spotify-, MusicBrainz- og setlist.fm-kall, et relé, WebGL-komponenter, 1 056 linjer `sources.ts` og 9 061 linjer mockdata
for å gjøre det.

Utfallet: **to tidslinjer med utlenker,** og en kodebase som krymper mer enn den vokser. `apps/medier` går fra 36 sider og 25 882 linjer
`src` til tre sider og én strøm, uten én API-nøkkel. `apps/startside` (`/start`, repoets eneste Next.js-app) blir `apps/jobb` (`/jobb`)
med én GitHub-tidslinje i samme form. Lint-innstrammingen gjøres **sist**, på det som står igjen: slett først, rydd etterpå.

## Mål

> Åpne `/medier/` og se alt jeg har hørt, sett og spilt i én strøm, nyeste først, og komme rett til Last.fm, Trakt, Letterboxd, Steam
> eller RetroAchievements fra hver rad. Åpne `/jobb/` og se det samme for det jeg har gjort på GitHub.

## Ikke med i dette

- **Ingen detaljsider.** Ingen side for artist, album, spor, film, serie, person, spill eller prestasjon, verken nå eller senere i disse
  to appene. Mangler noe på en rad, er svaret en lenke ut.
- **Ingen Wrapped,** ingen uke-/månedssider med tall, ingen trendgrafer, ingen sesjonsstolper (`DurationBars`), ingen «spiller nå».
- **Ingen utgående kall fra medier.** Appen blir en ren D1-leser. Henger strømmen opptil tre timer etter `workers/activity` sin cron, er
  det akseptert.
- **Ingen D1-tabell røres, ingen migrasjon, ingen ny kolonne.** Det eieren har logget for hånd og det arkiverte repoer la igjen
  (`loves`, `ratings`, `undated_listens`, `film_log`, `tv_log`, `concerts`, `collection`, dumpene) blir stående, også der tidslinjen ikke
  viser dem. Backupvinduet er fire uker; de dataene finnes ikke andre steder.
- **Ingen endring i `workers/activity` eller `workers/catalog`.** De fyller D1 som før.
- **Ingen cron for `/jobb`.** Den leser bare D1.
- **Lint-innstrammingen er ikke droppet,** bare flyttet til siste commit.

## Avgjørelsene

| Avgjørelse | Valg | Hvorfor |
| --- | --- | --- |
| Vinduet i medier | `?for=<år>-<måned>`, standard inneværende måned, «Eldre» til forrige | `designsystem-ux` §10 forbyr «side 2» og infinite scroll og krever en naturlig gruppe. Måned er gruppen de 33 døde adressene alt bruker, så 301-ene lander riktig. Serverfiltrert, så den virker uten JS og sidecachen holder (`byQuery: true` står alt i `src/middleware.ts`) |
| Vinduet i jobb | `?for=<år>`, standard inneværende år, «Eldre» tilbake til 2018 | Året er dataens egen gruppe: `workers/catalog` oppfrisker ett år per kjøring og `GITHUB_FIRST_YEAR=2018`. En måned ville ofte vært tom |
| Filter på type | Lenker i adressen (`?type=musikk\|film\|tv\|spill`), ikon per type | Filter hører i adressen (`designsystem-ux` §6). Fire valg, under `FilterChips`' grense på seks. Ingen øy, ingen klientkode |
| Omslag på radene | **Bare det D1 alt har.** `TimelineEvent` får ett nytt valgfritt felt `picture`, og `Timeline` tegner `<Picture … context="row">` | Musikk fra `listens.release_mbid` → Cover Art Archive (`coverOf` finnes alt), Letterboxd-filmer fra `letterboxd.poster`, Steam-spill fra `cdn.cloudflare.steamstatic.com/steam/apps/<appid>/…`. Trakt-only film/TV og RetroAchievements-rader får ingen. **Null utgående kall.** `PictureFrame` er intern (`"./components/internal/*": null`), så feltet bærer `Picture` sine props og utleder formen fra `kind`. Én ny prop = minor |
| Kilder i strømmen | De fem levende: Last.fm/ListenBrainz, Trakt, Letterboxd, Steam, RetroAchievements | `film_log`/`tv_log` er håndholdte logger uten kilde å lenke til |
| Dubletter film | Letterboxd-raden vinner over Trakt-raden ved samme `tmdb_id` samme dag | Letterboxd-raden bærer `poster`, ferdig `link` og terningkast. Husets mønster finnes i `film_log.same_as` |
| Spill-rad | `sessions`-viewet i `gameplay` | Finnes alt. RetroAchievements-rader har `minutes IS NULL` der, så de tegnes uten varighet framfor å utelates |
| `/jobb` sitt innhold | `github_items` i D1 `site`: PR-er og issues eieren har åpnet, 2018 → , nyeste først, én rad per sak | Ingen endring i `workers/catalog`. `merged`/`closed_at` blir merke og tone på raden, ikke en egen rad |
| `/jobb` som app | Ny Astro-app (`npm run new-app -- jobb`), så slettes `apps/startside` | Next.js + OpenNext er repoets eneste avvik: det er den eneste grunnen til `overrides` i rotens `package.json`, `build`-inputen i `astro-app.yml`, fire linjer i `KNOWN` og to regler i `scripts/structure.ts` |
| Reléet | **Dør.** `workers/relay` mister begge klientene sine | `rotation.ts:6` er `CLIENTS = ["medier", "startside"]`. `activity` og `catalog` har ingen soneroute og henter direkte; reléet fantes bare fordi medier og startside ligger på sonen og får 525 |
| Hva dør ellers av usynlig infrastruktur | Hardcover + D1-databasen `library` | `workers/likes-sync` og `workers/activity/src/api.ts` beholdes (eierens valg) |

## Slik leses strømmen i medier

Fire spørringer, tre D1-kall (batch er per database), alle vinduet bundet som epoch-sekunder — `letterboxd.watched_on` er `YYYY-MM-DD`:

"~/.claude-sandbox/config-internet/plans/snappy-moseying-lightning.md" 140L, 13272B                                           1,1           Top
  `packages/designsystem/README.md` (10.3.0 og 11.0.0), `workers/scheduler/README.md`, `packages/db/README.md` og rotens `README.md`.
| Database | Spørring | Lenken ut | Omslag |
| --- | --- | --- | --- |
| `MUSIC` | `listens` på `listened_at` i vinduet (PK `(listened_at, …)` gir ordnet skann) | `lastfmTrackUrl(artist, track)` i `stored.ts` | `coverOf(release_mbid)` |
| `WATCHING` | `watches` (`raw`, der Trakt-slugen bor) + `letterboxd` (`link`, `poster`, `title`, `rating`) | `raw.ids.slug` → trakt.tv, eller `letterboxd.link` | `letterboxd.poster` |
| `GAMES` | `sessions` filtrert på `last_seen` | `store.steampowered.com/app/<id>/` eller `retroachievements.org/game/<id>` | Steams CDN for `source='steam'` |

Takene per spørring (1 000 lytt, 300 Trakt, 300 Letterboxd, 200 sesjoner) holder siden lesbar; `collapseRuns` i designsystemet slår
sammen en kjøring på samme album eller serie, så en tung måned blir noen hundre rader. En måned uten rader er
`EmptyState reason="nothing-yet"`, sidens eget, ikke komponentens.

## Rekkefølgen (commits på `main`)

Hver commit bygger og består testene. Opprydningen kommer **etter** appene, fordi det er appene som avgjør hvilke komponenter og
bindinger som fortsatt har en konsument.

**1. designsystem: omslag på en tidslinjerad (10.3.0)** — før konsumentene.
`src/lib/timeline.ts` (feltet `picture?` på `TimelineEvent`), `src/components/timeline/timeline.tsx` (`<Picture … context="row">`),
`timeline.stories.tsx` med en story som har alle tre formene i samme strøm (kvadrat 40×40, plakat 40×60, bred 80×37 — `shapeOf` i
`src/lib/picture-kinds.ts`), referansebildene i `__screenshots__` oppdatert med `npm run test:visual:docker -- --update`, og
10.3.0-notatet i `packages/designsystem/README.md`.

**2. medier: én samlet tidslinje.**
Ny `src/pages/index.astro`; igjen står bare `404.astro` og `offline.astro`. Slettes: 33 sidefiler, `src/pages/api/now.ts`,
`src/pages/head.test.ts`. `src/lib/stored.ts` krymper til de fire spørringene over; ny `src/lib/stream.ts` med test slår dem sammen,
dedupliserer film og bygger `TimelineEvent[]` (gjenbruker `playsTimeline`/`watchesTimeline`-mønsteret fra dagens `src/lib/timeline.ts`).
`src/lib/media.ts` sin `oldAddress` erstattes av én `movedTo` som 301-er alle 33 adressene til `/medier/`, med
`musikk|film|tv/maned/<id>/` → `?for=<id>&type=…` og `uke/<id>/` → måneden uken starter i. `wrangler.jsonc` mister `UPSTREAM`,
`ISLAND_LIMITER` og alle kilde-`vars`; `src/middleware.ts` mister øy-grensen; `src/lib/settings.ts` krymper til de to
Cloudflare-hemmelighetene deployen trenger. Slettes også: `src/lib/sources.ts`, `mock.ts` + `mock-data.json`, `ask()`-laget i
`runtime.ts`, parserne for TMDB/Spotify/MusicBrainz/setlist.fm, og komponentene bare detaljsidene brukte (`NowPlayingCard`, `Stage`,
`AmbientBackdrop`, `lib/ambient-shader`, skive-/omslagsshaderne). `public/sw.js` sin precache-liste og `src/pwa.test.ts` følger de nye
adressene. `README.md` og `AGENTS.md` skrives om: medier er en ren D1-leser uten kilder og uten relé.

**3. jobb: ny app med GitHub-tidslinje.**
`npm run new-app -- jobb` (skriver 16 filer, `.github/workflows/jobb.yml` og raden i rotens `README.md`). Deretter `SITE`-bindingen til
D1 `site` (`e298167f-145e-41c9-ac11-0c74a80c6f43`) i `apps/jobb/wrangler.jsonc`, `src/lib/stored.ts` + test med årsspørringen mot
`github_items`, `src/lib/stream.ts` + test som bygger radene (`group: repo:<repo>`, `groupNoun: 'bidrag'`, så mange saker i samme repo
kollapser), og `src/pages/index.astro`. Lenken er `https://github.com/<repo>/pull|issues/<number>`, samme mønster som
`apps/forside/src/lib/stored.ts:60-71`, og `repo` valideres med samme regex før den blir en URL.

**4. startside: slett appen.**
`apps/startside/**` og `.github/workflows/startside.yml`. Koblingene, hver med en test som faller hvis den glemmes:
`workers/scheduler/src/jobs.ts` + `wrangler.jsonc` + `jobs.test.ts` (`STARTSIDE: 672` ut) + `README.md`; `scripts/structure.ts`
(`"apps/startside": "next"` og `LIB`-regelen på linje 154) med fiksturene i `structure.test.ts`; `KNOWN` i
`scripts/conventions.test.ts` (én `tsconfigs`-linje og tre `ranges`); hintet i `scripts/rollout.ts:663`; `overrides`-blokka i rotens
`package.json`; `build`-inputen og doc-kommentaren i `.github/workflows/astro-app.yml`; seks linjer i rotens `README.md`;
`apps/forside/src/lib/moved-paths.ts` + test får `['/start', '/jobb/']` (forside eier `lmfaole.party/*`, så gamle bokmerker lander der);
kommentarene i `apps/forside/wrangler.jsonc` og `AGENTS.md`; fiksturen `'startside-pages'` i `apps/medier/src/pwa.test.ts`; og
`apps/startside` i kilden `packages/designsystem/.claude/skills/designsystem-components/SKILL.md:215` (linja nevner også `apps/podkast`,
som er borte), fulgt av `npm run skills` i hver app.

**5. relay: slett Workeren.**
`workers/relay/**`, `.github/workflows/relay.yml`, `scripts/rotate-key.ts`, `NAMES`-unntaket i `scripts/conventions.test.ts:48-51`,
relé-seksjonen og to rader i rotens `README.md`, og omtalen i `apps/medier/AGENTS.md`. `UPSTREAM_KEY` finnes etter dette ingen steder.

**6. designsystem: fjern komponenter uten konsument (11.0.0).**
Først `grep` etter hver komponent i `apps/*` og `packages/*`; de uten treff går. Major, så `packages/designsystem/README.md` får en
«Migrating to 11»-seksjon. `src/lib/use-cases.ts`, `storySort` i `.storybook/preview.tsx`, `stories/components/overview.mdx` og de
`designsystem-*`-skillene som nevner dem må endres i samme commit, ellers faller
`packages/designsystem/src/skills.test.ts`. Referansebildene til de slettede storyene fjernes i Docker.

**7. infrastruktur: D1 `library`, Hardcover, cf-audit, backuplista.**
`packages/db/library/**`, Hardcover-delen av `workers/catalog`, `packages/db/README.md`, og linjene for det slettede i
`scripts/cf-audit.allow.json` og backuplista.

**8. lint: fullfør innstrammingen** på det som står igjen: avgjør hvilke `pedantic`-regler som er husets stil og hvilke som er feil,
`--type-aware` inn i lint-skriptet, `packages/designsystem/oxlintrc.json` og `README.md:53-54` i takt, de 18 D1-generikkfeilene i
                                                                                                                              82,27         75%
