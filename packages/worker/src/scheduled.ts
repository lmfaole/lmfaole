/** What a Worker's `scheduled` run does around its jobs: wait for all of them and fail the run when one failed (so the dashboard and the scheduler see
 *  it), and count the subrequests the run made. Pure apart from `settle`'s log lines. */

import type { Database, Statement } from "./d1.ts"
import type { Fetch } from "./fetch.ts"

/** Waits for every job; each failure is logged, and the run fails (`AggregateError` with `message`) when one did, after the others are done. */
export async function settle(jobs: Promise<unknown>[], message = "sync failed"): Promise<void> {
  const failed = (await Promise.allSettled(jobs)).filter((result) => result.status === "rejected")
  for (const result of failed) console.error(result.reason)
  if (failed.length > 0)
    throw new AggregateError(
      failed.map((result): unknown => result.reason),
      message,
    )
}

/** Counts the subrequests of a run (the free plan allows 50; a fetch, a D1 query or a batch is one), so the log shows how close a run came: the
 *  run's fetch, and `database` for each binding it queries. */
export function counted(fetch: Fetch): { fetch: Fetch; database: (db: Database) => Database; count: () => number } {
  let count = 0
  // The statement each counted one wraps: a batch is handed the database's own statements.
  const raw = new WeakMap<Statement, Statement>()
  const statement = (inner: Statement): Statement => {
    const wrapped: Statement = {
      bind: (...values) => statement(inner.bind(...values)),
      first: () => (count++, inner.first()),
      all: () => (count++, inner.all()),
      run: () => (count++, inner.run()),
    }
    raw.set(wrapped, inner)
    return wrapped
  }
  const database = (db: Database): Database => ({
    prepare: (sql) => statement(db.prepare(sql)),
    batch: (statements) => (count++, db.batch(statements.map((s) => raw.get(s) ?? s))),
  })
  return {
    fetch: (input, init) => (count++, fetch(input, init)),
    database,
    count: () => count,
  }
}
