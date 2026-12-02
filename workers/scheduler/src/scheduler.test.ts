import assert from "node:assert/strict"
import { test } from "node:test"
import type { Job } from "./jobs.ts"
import { tick, type Env } from "./worker.ts"

// What a tick does with the jobs that are due; what the jobs are is src/jobs.test.ts.
const at = (iso: string) => new Date(`${iso}Z`)

function env(fail: readonly string[] = []) {
  const calls: { binding: string; cron: string; scheduledTime: number }[] = []
  const binding = (name: string) => ({
    scheduled: (controller: { readonly cron: string; readonly scheduledTime: number }) => {
      calls.push({ binding: name, ...controller })
      return fail.includes(name) ? Promise.reject(new Error(`${name} broke`)) : Promise.resolve()
    },
  })
  return {
    calls,
    env: { ACTIVITY: binding("ACTIVITY"), LIKES_SYNC: binding("LIKES_SYNC"), CATALOG: binding("CATALOG") } satisfies Env,
  }
}

test("a tick calls the due Workers with their own cron and the tick's time", async () => {
  const { calls, env: bindings } = env()
  const time = at("2026-11-30T06:00").getTime()
  await tick(bindings, time, { log: () => {} })
  assert.deepEqual(calls, [{ binding: "ACTIVITY", cron: "0 */3 * * *", scheduledTime: time }])
})

test("the catalog runs a quarter past every sixth hour", async () => {
  const { calls, env: bindings } = env()
  await tick(bindings, at("2026-11-25T06:15").getTime(), { log: () => {} })
  assert.deepEqual(
    calls.map((c) => [c.binding, c.cron]),
    [["CATALOG", "15 */6 * * *"]],
  )
})

// No two jobs in the table fall on the same tick, so this one has a table of its own where two do.
test("one failing job does not stop the others, but fails the run", async () => {
  const { calls, env: bindings } = env(["ACTIVITY"])
  const jobs: readonly Job[] = [
    { binding: "ACTIVITY", cron: "0 * * * *" },
    { binding: "CATALOG", cron: "0 * * * *" },
  ]
  await assert.rejects(tick(bindings, at("2026-11-25T09:00").getTime(), { log: () => {}, jobs }), /failed: ACTIVITY/u)
  assert.deepEqual(
    calls.map((c) => c.binding),
    ["ACTIVITY", "CATALOG"],
  )
})
