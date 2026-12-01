// The stored AI summary, read where there is no Worker (as in `next dev`): nothing at all without the KV binding, and the local text with MOCK_DATA=1.
// It never runs the model, so there is nothing to fake; reading KV is `readSummaries`' and is tested in summaries.test.ts.
import assert from "node:assert/strict"
import { test } from "node:test"
import { storedSummary } from "./ai.ts"
import { mockSummary } from "./mock.ts"

test("without the Worker's KV there is no summary, and no error", async () => {
  delete process.env.MOCK_DATA
  assert.equal(await storedSummary("lmfaole/lmfaole", 1), null)
})

test("with MOCK_DATA=1 every item has the local text, made now", async () => {
  process.env.MOCK_DATA = "1"
  try {
    const before = Date.now()
    const summary = await storedSummary("lmfaole/lmfaole", 1)
    assert.equal(summary?.fp, "mock")
    assert.equal(summary?.text, mockSummary())
    assert.ok(Date.parse(summary?.at ?? "") >= before - 1000)
  } finally {
    delete process.env.MOCK_DATA
  }
})
