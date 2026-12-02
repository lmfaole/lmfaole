import { appConfig } from '@lmfaole/web/config'

// Server-rendered on Cloudflare Workers, at https://lmfaole.party/medier/ (the Worker's route `lmfaole.party/medier*` in wrangler.jsonc): the one page reads a month of the
// stream from D1 when it is asked for (`src/lib/runtime.ts`), and asks no source itself. The origin is shared with the other apps
// (`/`, `/jobb/`, `/cv`, `/design/`), so everything of the site (its addresses, built files, cookies, service worker) is under the base `/medier/` and nothing outside it.
// No sessions (there is no login) and no image binding (`passthrough`, the pictures are other sites' own): so the Worker has no KV namespace or Images binding to be made in the account.
export default appConfig({ base: '/medier' })
