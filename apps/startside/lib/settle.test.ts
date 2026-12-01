// A source's promise made into a value or an error, so one failing source shows its own error and the page stands.
import assert from "node:assert/strict"
import { test } from "node:test"

import { settle } from "./settle.ts"

test("a value is kept as it is", async () => {
  assert.deepEqual(await settle(Promise.resolve([1, 2])), { ok: true, value: [1, 2] })
  assert.deepEqual(await settle(Promise.resolve(null)), { ok: true, value: null })
})

test("a rejection is an error, and what was thrown that is not an Error becomes one", async () => {
  const error = new Error("GitHub svarte 502")
  assert.deepEqual(await settle(Promise.reject(error)), { ok: false, error })
  const thrown = await settle(Promise.reject("nede"))
  assert.equal(thrown.ok, false)
  assert.ok(!thrown.ok && thrown.error instanceof Error && thrown.error.message === "nede")
})
