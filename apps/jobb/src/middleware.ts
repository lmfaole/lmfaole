import { pageCache, secured } from '@lmfaole/web/middleware'
import { cacheablePaths } from '@lmfaole/web/page-cache'

/**
 * Every answer of the Worker (the page, the 404) gets the security headers; a built file has them from `public/_headers`. The page is read from D1 and is the
 * same for every visitor, so it is kept at the edge for a few minutes, one copy for each year it is asked for (`?for=2024`); anything else is drawn anew.
 */
export const onRequest = secured(pageCache({ cacheable: cacheablePaths([import.meta.env.BASE_URL]), byQuery: true }))
