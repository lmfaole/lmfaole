import { WEB_ANALYTICS_CSP } from '@lmfaole/designsystem/lib/cloudflare'
import { pageCache, secured } from '@lmfaole/web/middleware'
import { cacheablePage } from '@lmfaole/web/page-cache'

import { asRateLimit, limitersFor, secure, tooMany } from './lib/guard'
import { movedTo } from './lib/media'
import { cacheableRequest, PAGE_TTL, UNCACHED_CACHE_CONTROL } from './lib/page-cache'
import { binding } from './lib/runtime'

/** Whether the visitor (by address) is over a limit the request counts against (`lib/guard`); where a binding is missing (`astro dev`), it is not. */
async function overLimit(request: Request, pathname: string): Promise<boolean> {
  const key = request.headers.get('CF-Connecting-IP') ?? 'unknown'
  for (const name of limitersFor(pathname, import.meta.env.BASE_URL)) {
    const limiter = asRateLimit(binding(name))
    if (limiter !== null && !(await limiter.limit({ key })).success) return true
  }
  return false
}

/**
 * Every page is the same for every visitor, so a page that went well is kept at the edge for a minute (`lib/page-cache`), one copy for each address with its query (the month and the kind
 * are in it), and may be kept by any shared cache; anything else is asked for anew. `X-Medier-Cache` says whether the page came from the edge's copy.
 */
const cached = pageCache({
  cacheable: (method, pathname) => cacheableRequest(method, pathname, import.meta.env.BASE_URL),
  ttl: PAGE_TTL,
  keep: cacheablePage,
  byQuery: true,
  everyPage: true,
  marker: 'X-Medier-Cache',
  uncached: UNCACHED_CACHE_CONTROL,
})

/** Every answer of the Worker has the security headers (`lib/guard`); a built page has them from `public/_headers`. The answer, unless the visitor is over the limit: an old address moved, or the page. */
export const onRequest = secured(
  async (context, next) => {
    if (await overLimit(context.request, context.url.pathname)) return tooMany()
    // The pages of before (a medium, a week, a month, an artist, a film, a game) lead to the stream, in one step (`lib/media`).
    const moved = movedTo(import.meta.env.BASE_URL, context.url.pathname)
    if (moved !== null) return new Response(null, { status: 301, headers: { Location: moved, 'Cache-Control': 'public, max-age=3600' } })
    return cached(context, next)
  },
  (headers) => secure(headers, WEB_ANALYTICS_CSP),
)
