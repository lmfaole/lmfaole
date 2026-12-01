import mdx from '@astrojs/mdx'
import { appConfig } from '@lmfaole/web/config'

// Designsystem at https://lmfaole.party/design/ on Cloudflare Workers (the routes `lmfaole.party/design` and `lmfaole.party/design/*` in wrangler.jsonc). The origin is shared with
// the other apps, so everything of the site is under the base `/design/`; it has no cookies and no service worker.
// The guides are MDX (`src/content/guides`), the one app that has any: the integration is this app's, not every app's.
export default appConfig({ base: '/design', integrations: [mdx()] })
