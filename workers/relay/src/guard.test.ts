// The relay's checks on their own: which keys it takes and that a key only matches whole, how large a POST may be (in bytes, not characters),
// and which GraphQL documents count as reads. The handler's use of them is src/worker.test.ts.
import { strict as assert } from "node:assert"
import { test } from "node:test"

import { BODY_MAX, keysOf, knownKey, readOnlyQuery, smallBody } from "./guard.ts"

test("the keys are the key and the next one, where they are set and not empty", () => {
  assert.deepEqual(keysOf({}), [])
  assert.deepEqual(keysOf({ UPSTREAM_KEY: "", UPSTREAM_KEY_NEXT: undefined }), [])
  assert.deepEqual(keysOf({ UPSTREAM_KEY: "old", UPSTREAM_KEY_NEXT: "new" }), ["old", "new"])
  assert.deepEqual(keysOf({ UPSTREAM_KEY_NEXT: "new" }), ["new"])
})

test("a key is known only when it is one of the keys, whole", async () => {
  assert.equal(await knownKey("shared", ["shared"]), true)
  assert.equal(await knownKey("new", ["old", "new"]), true)
  for (const given of ["guess", "shard", "share", "shared2", "Shared", ""]) assert.equal(await knownKey(given, ["shared"]), false, given)
  assert.equal(await knownKey(null, ["shared"]), false)
  // No keys is no access, also for an empty key asked with.
  assert.equal(await knownKey("", []), false)
})

test("on Workers, the platform's own timingSafeEqual compares, and every key is compared", async () => {
  const subtle = crypto.subtle as SubtleCrypto & { timingSafeEqual?: (a: ArrayBuffer, b: ArrayBuffer) => boolean }
  let compared = 0
  subtle.timingSafeEqual = (a, b) => {
    compared++
    return Buffer.from(a).equals(Buffer.from(b))
  }
  try {
    assert.equal(await knownKey("old", ["old", "new"]), true)
    assert.equal(compared, 2)
    assert.equal(await knownKey("other", ["old", "new"]), false)
  } finally {
    delete subtle.timingSafeEqual
  }
})

const post = (body: string, headers: Record<string, string> = {}) => new Request("https://relay.example/", { method: "POST", body, headers })

test("a body up to BODY_MAX bytes is read; a larger one, or one that says it is larger, is not", async () => {
  assert.equal(await smallBody(post("grant_type=refresh_token")), "grant_type=refresh_token")
  assert.equal(await smallBody(post("x".repeat(BODY_MAX))), "x".repeat(BODY_MAX))
  assert.equal(await smallBody(post("x".repeat(BODY_MAX + 1))), null)
  // Fewer characters than BODY_MAX, but two bytes each.
  assert.equal(await smallBody(post("ø".repeat(BODY_MAX / 2 + 1))), null)
  assert.equal(await smallBody(post("x", { "content-length": String(BODY_MAX + 1) })), null)
})

test("a query reads, also with the words in its strings, block strings, comments and names", () => {
  for (const query of [
    "{ viewer { login } }",
    "query ($q: String!) { search(query: $q) { nodes { id } } } # no mutation here",
    '{ search(query: "mutation subscription") { issueCount } viewer { login } }',
    '{ a(s: """\nmutation { b }\n""") }',
    '{ a(s: "\\"mutation") }',
    "query Mutations { mutationCount: totalCount my_subscription }",
  ]) {
    assert.equal(readOnlyQuery(query), true, query)
  }
})

test("a mutation or a subscription anywhere in the document, or no query at all, is refused", () => {
  for (const query of [
    'mutation { addStar(input: {starrableId: "x"}) { clientMutationId } }',
    "mutation($id: ID!){deleteIssue(input:{issueId:$id}){clientMutationId}}",
    "query { a } mutation B { c }",
    "subscription { x }",
    '{ a(s: "\\"") } mutation { b }',
    // A string that does not end on its line is no string, so what follows it is read.
    '{ a(s: "x\nmutation { b }") }',
    // GraphQL ends a line at \r too, so a comment or a string ends there.
    "# x\rmutation { b }",
    '{ a(s: "x\rmutation { b }") }',
  ]) {
    assert.equal(readOnlyQuery(query), false, query)
  }
  for (const query of [undefined, null, 1, { query: "{ a }" }]) assert.equal(readOnlyQuery(query), false, String(query))
})
