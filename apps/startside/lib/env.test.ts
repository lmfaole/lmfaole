// A setting, where the page runs outside a Worker (`next dev`, this test): the Worker's bindings are not there, so the process environment answers.
import assert from "node:assert/strict"
import { test } from "node:test"

import { env, mocking } from "./env.ts"

const NAME = "STARTSIDE_ENV_TEST"

test("outside a Worker a setting comes from the process environment, and an empty one is none", () => {
  delete process.env[NAME]
  assert.equal(env(NAME), undefined)
  process.env[NAME] = "verdi"
  assert.equal(env(NAME), "verdi")
  process.env[NAME] = ""
  assert.equal(env(NAME), undefined)
  delete process.env[NAME]
})

test("mocking is MOCK_DATA=1 and nothing else", () => {
  const before = process.env.MOCK_DATA
  for (const [value, expected] of [
    ["1", true],
    ["0", false],
    ["true", false],
    [undefined, false],
  ] as const) {
    if (value === undefined) delete process.env.MOCK_DATA
    else process.env.MOCK_DATA = value
    assert.equal(mocking(), expected, `MOCK_DATA=${value}`)
  }
  if (before === undefined) delete process.env.MOCK_DATA
  else process.env.MOCK_DATA = before
})
