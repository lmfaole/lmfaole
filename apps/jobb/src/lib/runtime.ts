/**
 * The Worker's end of `stored.ts`: what `/jobb/` reads from the D1 database `site` (the binding `SITE`). Where it has nothing yet (the catalog has not run,
 * the migration is not applied) or cannot answer, a year has no items, so the page says there are none yet rather than fail. Only ever reads.
 */

import { env } from 'cloudflare:workers'

import { readOr } from '@lmfaole/web/d1'

import { type GithubItem, storedItems } from './stored'
import type { YearWindow } from './stream'

export const currentItems = (window: YearWindow): Promise<GithubItem[]> =>
  readOr({ binding: env['SITE'], what: `site: the items of ${window.year}`, ask: (db) => storedItems(db, window.from, window.to), fallback: [] })
