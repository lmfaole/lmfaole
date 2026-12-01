# design

The design system behind lmfaole's apps: its tokens, its guides and a page for every component, built from the system itself.

- Astro på Cloudflare Workers. Workeren heter `design` og har rutene `lmfaole.party/design` og `lmfaole.party/design/*` (`wrangler.jsonc`). `forside` eier
  `lmfaole.party/*`, men rutene her er mer spesifikke og vinner. Alt ligger under Astros `base` `/design`.
- Oppsettet appene deler (Astro-konfigurasjonen, dokumentet og 404-siden, sikkerhetshodene, tsconfig) kommer fra `@lmfaole/web` (`packages/web`).
- Ingen informasjonskapsler og ingen service worker.
- Guidene er `src/content/guides/<seksjon>/<navn>.mdx` (en innholdssamling, `src/content.config.ts`), i rekkefølgen i `src/lib/guides.ts`.
  Forsiden viser dem per seksjon, og hver guide er `/design/<seksjon>/<navn>/`, tegnet med designsystemets `Prose` og `PROSE`. Alt er bygd på
  forhånd; Workeren svarer bare på 404.
- Menyen er `SideNav`, med hver seksjon som en gruppe og hver guide i den (`navGroups`). En guide har «På denne siden» med sine `h2`-er
  (`PageContents`, i en rute ved siden av teksten) og nederst guiden før og etter i seksjonen (`Pager`, `neighbours`).
- Prosaen er engelsk (`Document lang="en"`); komponentenes egne ord er norske.
- Sikkerhetshodene står i `@lmfaole/web/headers` (Workerens svar) og `public/_headers` (de bygde filene). En test passer på at de er like.

## Utvikling

```sh
npm install          # i roten av repoet
npm run dev          # astro dev
npm test             # node --test
npm run typecheck
npm run build
npm run preview      # bygger og kjører Workeren lokalt (wrangler dev)
```

En push til `main` som rører appen, bygges og publiseres av `.github/workflows/design.yml` (stegene er `astro-app.yml` sine).
