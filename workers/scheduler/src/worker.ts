/** The Worker: the account's one cron (the free plan has five). Every quarter hour it calls `scheduled` on the Workers whose jobs are due (src/jobs.ts) through their service bindings, all at once, and fails the run if one of them failed. */

import { matches } from "@lmfaole/worker/cron"

import { JOBS, type Binding, type Job } from "./jobs.ts"

/** A service binding: calling `scheduled` runs that Worker's own `scheduled(controller, env, ctx)` as a new invocation. */
export interface Scheduled {
  scheduled(controller: { readonly cron: string; readonly scheduledTime: number }): Promise<unknown>
}

export type Env = Readonly<Record<Binding, Scheduled>>

/** A job that failed, and why. */
interface Failure {
  readonly job: Binding
  readonly error: unknown
}

/** One job's run: nothing when it ran, its failure when it threw. */
async function run(env: Env, job: Job, scheduledTime: number): Promise<Failure | undefined> {
  try {
    await env[job.binding].scheduled({ cron: job.cron, scheduledTime })
    return undefined
  } catch (error) {
    return { job: job.binding, error }
  }
}

/** What a tick writes its run to, and the table it reads; console.info and JOBS but in a test. */
export interface TickOptions {
  readonly log?: (message: string) => void
  readonly jobs?: readonly Job[]
}

/** One tick: every job that is due at `scheduledTime`, all at once. */
export async function tick(env: Env, scheduledTime: number, { log = console.info, jobs = JOBS }: TickOptions = {}): Promise<void> {
  const due = jobs.filter((job) => matches(job.cron, new Date(scheduledTime)))
  const failed = (await Promise.all(due.map((job) => run(env, job, scheduledTime)))).filter((failure) => failure !== undefined)
  log(JSON.stringify({ ran: due.map((job) => job.binding), failed: failed.map((f) => f.job) }))
  for (const { job, error } of failed) console.error(job, error)
  if (failed.length > 0)
    throw new AggregateError(
      failed.map((f) => f.error),
      `failed: ${failed.map((f) => f.job).join(", ")}`,
    )
}

export default {
  async scheduled(controller: { readonly scheduledTime: number }, env: Env): Promise<void> {
    await tick(env, controller.scheduledTime)
  },
}
