/** The Worker. Every six hours (workers/scheduler calls `scheduled`, at :15) it copies the owner's public GitHub into the `site` database.
 *  It has no address. */

import type { Database } from "@lmfaole/worker/d1"
import { workerFetch } from "@lmfaole/worker/fetch"
import { counted, settle } from "@lmfaole/worker/scheduled"

import { syncGithub } from "./github-sync.ts"

interface Env {
  SITE: Database
  GITHUB_USER: string
  GITHUB_FIRST_YEAR: string
  /** Fine-grained, public repositories read-only. Without it the calendar is skipped and GitHub is asked without a name, from addresses others share. */
  GITHUB_TOKEN?: string
}

export default {
  async scheduled(controller: { scheduledTime: number }, env: Env): Promise<void> {
    const run = counted(workerFetch(), [env.SITE])
    const [site] = run.databases as [Database]
    const jobs: Promise<unknown>[] = [
      syncGithub(site, {
        user: env.GITHUB_USER,
        firstYear: Number(env.GITHUB_FIRST_YEAR),
        token: env.GITHUB_TOKEN?.trim() || undefined,
        fetch: run.fetch,
        scheduledTime: controller.scheduledTime,
        log: console.log,
      }),
    ]
    try {
      await settle(jobs)
    } finally {
      console.log(`catalog: ${run.count()} subrequests`)
    }
  },
}
