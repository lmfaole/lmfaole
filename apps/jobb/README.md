# jobb

Det jeg har gjort på GitHub, på [lmfaole.party/jobb](https://lmfaole.party/jobb/): pull requests og issues jeg har åpnet, ett år om gangen, nyeste
først. Hver rad lenker ut til saken på GitHub; appen har ingen sider om enkeltsaker.

- Astro på Cloudflare Workers. Workeren heter `jobb` og har rutene `lmfaole.party/jobb` og `lmfaole.party/jobb/*` (`wrangler.jsonc`). `forside` eier
  `lmfaole.party/*`, men rutene her er mer spesifikke og vinner. Alt ligger under Astros `base` `/jobb`.
- Én side, `/jobb/`, laget når den blir spurt etter, fordi den leses fra D1 (se Data). Den legges i Workerens cache (`caches.default`) i fem minutter,
  én kopi per år (`src/middleware.ts`, `pageCache` med `byQuery`). Svaret sier `s-maxage=300`. Alt annet er 404.
- Oppsettet appene deler (Astro-konfigurasjonen, sidecachen, D1-lesingen, dokumentet og 404-siden, sikkerhetshodene, tsconfig) kommer fra `@lmfaole/web`
  (`packages/web`).
- Ingen informasjonskapsler, ingen service worker, ingen cron og ingen utgående kall: appen spør aldri GitHub selv.
- Sikkerhetshodene står i `@lmfaole/web/headers` (Workerens svar) og `public/_headers` (de bygde filene). En test passer på at de er like.

## Året

- `/jobb/` er inneværende år, `/jobb/?for=2024` et annet. Året regnes i norsk tid. Året er dataens egen gruppe: `workers/catalog` frisker opp ett år
  per kjøring, fra `GITHUB_FIRST_YEAR` (2018).
- Nederst lenker «Nyere» og «Eldre» (`Pager`) til årene ved siden av, fra inneværende år tilbake til 2018 (`FIRST_YEAR` i `src/lib/stream.ts`, som
  må holdes lik `GITHUB_FIRST_YEAR` i `workers/catalog/wrangler.jsonc`).
- Et år før 2018, etter inneværende år eller noe som ikke er et år (`?for=abc`) er 404, aldri en tom side. Inneværende år har bare adressen uten
  `?for`, i lenkene og i lenkeforhåndsvisningen.
- Et år uten noe er «Ingen bidrag ennå» (`EmptyState reason="nothing-yet"`).

## Data

Sakene leses fra D1-basen `site` (bindingen `SITE` i `wrangler.jsonc`, samme id som `packages/db/wrangler.jsonc`), tabellen `github_items` som
`workers/catalog` skriver hver sjette time. Appen bare leser, med én `SELECT`, og migrerer aldri basen. Migrasjonen er `packages/db/site/migrations`.

- `src/lib/stored.ts`: årets saker etter `created_at`, nyeste først, én rad per sak (`id` er GitHubs egen), høyst 1 000. Kolonnene som leses er
  navngitt én for én. `repo` holdes til samme mønster som i `apps/forside` før den blir en adresse (`https://github.com/<repo>/pull|issues/<number>`);
  en rad som ikke kan bli en adresse, vises ikke. Testen kjører spørringen mot den ekte migrasjonen i `node:sqlite`.
- `src/lib/stream.ts`: radene til designsystemets `Timeline`. Hver sak er én rad, på tidspunktet den ble åpnet; hva som ble av den (åpen, flettet,
  lukket) er merket, ikonet og fargen på raden, ikke en egen rad. Saker i samme repo deler gruppe (`repo:<repo>`), så en dag med mange av dem
  foldes bak «Vis 4 bidrag til».
- `src/lib/runtime.ts`: Workerens ende. Kan ikke D1 svare (ingen binding, tabellen finnes ikke ennå, en feil), har året ingen saker, og feilen
  logges.

En lokal base til `npm run preview`: `npx wrangler d1 migrations apply site --local` her, og rader med `npx wrangler d1 execute site --local --command "…"`.

## Utvikling

```sh
npm install          # i roten av repoet
npm run dev          # astro dev (uten D1: tomme år)
npm test             # node --test
npm run typecheck
npm run build
npm run preview      # bygger og kjører Workeren lokalt (wrangler dev), med den lokale D1-basen
```

En push til `main` som rører appen, bygges og publiseres av `.github/workflows/jobb.yml` (stegene er `astro-app.yml` sine).
