import { appConfig } from '@lmfaole/web/config'

// Jobb at https://lmfaole.party/jobb/ on Cloudflare Workers (the routes `lmfaole.party/jobb` and `lmfaole.party/jobb/*` in wrangler.jsonc). The origin is shared with
// the other apps, so everything of the site is under the base `/jobb/`; it has no cookies and no service worker.
export default appConfig({ base: '/jobb' })
