import assert from "node:assert/strict"
import { test } from "node:test"
import { tick, type Env } from "./worker.ts"

// What a tick does with the jobs that are due; what the jobs are is src/jobs.test.ts.
const at = (iso: string) => new Date(`${iso}Z`)

function env(fail: string[] = []) {
  const calls: { binding: string; cron: string; scheduledTime: number }[] = []
  const binding = (name: string) => ({
    scheduled: async (controller: { cron: string; scheduledTime: number }) => {
      calls.push({ binding: name, ...controller })
      if (fail.includes(name)) throw new Error(`${name} broke`)
    },
  })
  return {
    calls,
    env: { ACTIVITY: binding("ACTIVITY"), LIKES_SYNC: binding("LIKES_SYNC"), STARTSIDE: binding("STARTSIDE"), CATALOG: binding("CATALOG") } satisfies Env,
  }
}

test("a tick calls the due Workers with their own cron and the tick's time", async () => {
  const { calls, env: bindings } = env()
  const time = at("2026-11-30T06:00").getTime()
  await tick(bindings, time, () => {})
  assert.deepEqual(calls, [
    { binding: "ACTIVITY", cron: "0 */3 * * *", scheduledTime: time },
    { binding: "STARTSIDE", cron: "*/15 * * * *", scheduledTime: time },
  ])
})

test("the catalog runs a quarter past every sixth hour", async () => {
  const { calls, env: bindings } = env()
  await tick(bindings, at("2026-11-25T06:15").getTime(), () => {})
  assert.deepEqual(
    calls.map((c) => [c.binding, c.cron]),
    [
      ["STARTSIDE", "*/15 * * * *"],
      ["CATALOG", "15 */6 * * *"],
    ],
  )
})

test("one failing job does not stop the others, but fails the run", async () => {
  const { calls, env: bindings } = env(["ACTIVITY"])
  await assert.rejects(
    tick(bindings, at("2026-11-25T09:00").getTime(), () => {}),
    /failed: ACTIVITY/,
  )
  assert.deepEqual(
    calls.map((c) => c.binding),
    ["ACTIVITY", "STARTSIDE"],
  )
})
