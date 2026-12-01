// The jobs are a table, so what is tested is what the table must hold for the scheduler to call every job: one binding each, bound in
// wrangler.jsonc, and a cron that is valid and falls on the account's one quarter-hourly trigger (a job between its ticks would never run).
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

import { parseJsonc } from "@lmfaole/worker/conventions"
import { matches } from "@lmfaole/worker/cron"
import { at, list, text } from "@lmfaole/worker/json"

import { JOBS } from "./jobs.ts"

const wrangler = parseJsonc(readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8"))
const services = list(at(wrangler, "services")).map((service) => text(at(service, "binding")))
const crons = list(at(wrangler, "triggers", "crons")).map((cron) => text(cron))
const byText = (a: string | undefined, b: string | undefined): number => (a ?? "").localeCompare(b ?? "")
const WEEK = Date.UTC(2026, 10, 23)

test("every job runs as often as its cron says on the quarter-hour ticks", () => {
  const runs = new Map<string, number>()
  for (let t = WEEK; t < WEEK + 7 * 86_400_000; t += 900_000) {
    for (const job of JOBS) if (matches(job.cron, new Date(t))) runs.set(job.binding, (runs.get(job.binding) ?? 0) + 1)
  }
  assert.deepEqual(Object.fromEntries(runs), { ACTIVITY: 56, LIKES_SYNC: 1, STARTSIDE: 672, CATALOG: 28 })
})

test("every job is a binding of its own, and the scheduler's wrangler.jsonc binds exactly these", () => {
  const bindings = JOBS.map((job) => job.binding)
  assert.equal(new Set(bindings).size, bindings.length)
  assert.deepEqual(services.toSorted(byText), bindings.toSorted(byText))
})

test("every cron is valid and falls only on the trigger's ticks, so no due minute is missed", () => {
  assert.deepEqual(crons, ["*/15 * * * *"])
  const [trigger] = crons
  assert.ok(trigger !== undefined)
  for (const job of JOBS) {
    // A minute-by-minute week: `matches` throws on an expression that is not valid.
    for (let t = WEEK; t < WEEK + 7 * 86_400_000; t += 60_000) {
      if (matches(job.cron, new Date(t))) assert.ok(matches(trigger, new Date(t)), `${job.binding} at ${new Date(t).toISOString()}`)
    }
  }
})
