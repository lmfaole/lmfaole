# db

The schemas of the D1 databases that more than one worker uses. Not a workspace (no `package.json`): just migrations and a `wrangler.jsonc` to apply them with.

- **`site`:** what lmfaole.party and lmfaole.party/cv show: the CV, the glossary, page previews and GitHub activity.

It was filled once from the old monorepo's data dump by `scripts/import-dump.ts` (see its header). Since then `workers/catalog` keeps the owner's own data from other accounts up to date: `github_repos`, `github_items`, `github_days` and `github_project_commits` in `site`. It binds the database with the same id and `migrations_dir` pointing here. `apps/cv` (the CV and its projects' commits) and `apps/forside` (the name and role on the front page) bind `site` the same way as `SITE`, only to read it; while it has no CV they show their checked-in words. `apps/jobb` binds it the same way, to read `github_items` a year at a time. The `music`, `watching` and `gameplay` databases belong to `workers/activity`, and their migrations are there. `library` (books and board games, and the Hardcover sync into it) is gone; its last weekly copies stay in R2 under `backup/library/`.

```sh
npx wrangler d1 create site   # then put the id in wrangler.jsonc and workers/catalog/wrangler.jsonc
npx wrangler d1 migrations apply site --remote -c packages/db/wrangler.jsonc
```
