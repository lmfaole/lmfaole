/** The Worker: every three hours, half an hour after workers/activity has read the Letterboxd feed (workers/scheduler calls `scheduled`), the new diary
 *  entries go to Trakt. It has no address; `wrangler dev --test-scheduled` runs it by hand. */

import type { Database } from "@lmfaole/worker/d1"
import { workerFetch } from "@lmfaole/worker/fetch"

import { sync, type Env, type Store } from "./sync.ts"

interface Bindings extends Env {
  WATCHING: Database
  STATE: Store
}

export default {
  async scheduled(_controller: unknown, env: Bindings, ctx: { waitUntil(promise: Promise<unknown>): void }): Promise<void> {
    ctx.waitUntil(sync(env, env.WATCHING, env.STATE, { fetch: workerFetch({ timeout: 20_000 }), now: Math.floor(Date.now() / 1000), pause: 1100, log: console.log }))
  },
}
