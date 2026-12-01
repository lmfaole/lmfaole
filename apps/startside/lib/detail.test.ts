// The detail pages' GraphQL answers read into what the page shows, with answers made in GitHub's shape: the public-only rule (anything not plainly
// public is a 404), the fallbacks for what GitHub leaves out, the cut texts, and the errors that are said rather than swallowed.
import assert from "node:assert/strict"
import { afterEach, test } from "node:test"

import { fakeFetch } from "@lmfaole/worker/testing"
import { getDiscussion, getIssue, getPull } from "./detail.ts"

const SETTINGS = ["MOCK_DATA", "UPSTREAM_KEY", "UPSTREAM_URL", "GITHUB_TOKEN"]
const realFetch = globalThis.fetch
const reset = () => {
  for (const name of SETTINGS) delete process.env[name]
  process.env.GITHUB_TOKEN = "token"
  globalThis.fetch = realFetch
}
reset()
afterEach(reset)

const answering = (data: unknown) => {
  const fake = fakeFetch([[(call) => call.url.endsWith("api.github.com/graphql"), () => (data instanceof Response ? data : { data })]])
  globalThis.fetch = fake.fetch as typeof fetch
  return fake.calls
}
const ref = { owner: "lmfaole", repo: "lmfaole", number: 7 }
const PUBLIC = { isPrivate: false, visibility: "PUBLIC" }
const long = (paragraphs: number) => Array.from({ length: paragraphs }, (_, index) => `Avsnitt ${index} ${"ord ".repeat(60)}`).join("\n\n")
const timeline = (nodes: unknown[] = [], hasPreviousPage = false) => ({ totalCount: nodes.length, pageInfo: { hasPreviousPage }, nodes })
const comments = (nodes: unknown[]) => ({ totalCount: nodes.length, nodes })

const pull = (more: Record<string, unknown> = {}) => ({
  title: "Ny forside",
  url: "https://github.com/lmfaole/lmfaole/pull/7",
  state: "OPEN",
  isDraft: false,
  body: "Kort.",
  createdAt: "2026-11-20T10:00:00Z",
  updatedAt: "2026-11-21T10:00:00Z",
  mergedAt: null,
  closedAt: null,
  author: { login: "kari" },
  headRefName: "forside",
  baseRefName: "main",
  additions: 10,
  deletions: 2,
  changedFiles: 3,
  reviewDecision: "REVIEW_REQUIRED",
  mergeable: "MERGEABLE",
  labels: { nodes: [{ name: "design" }] },
  reviewRequests: { nodes: [{ requestedReviewer: { login: "ola" } }, { requestedReviewer: { name: "kjerne" } }, { requestedReviewer: null }] },
  latestReviews: { nodes: [{ state: "COMMENTED", author: null }] },
  reviewThreads: { nodes: [{ isResolved: true }, { isResolved: false }, { isResolved: false }] },
  commits: {
    nodes: [
      {
        commit: {
          statusCheckRollup: {
            state: "FAILURE",
            contexts: {
              nodes: [
                { __typename: "CheckRun", name: "test", conclusion: "FAILURE", status: "COMPLETED" },
                { __typename: "CheckRun", name: "build", conclusion: null, status: "IN_PROGRESS" },
                { __typename: "CheckRun" },
                { __typename: "StatusContext", context: "ci/legacy", state: "SUCCESS" },
                { __typename: "StatusContext" },
                null,
              ],
            },
          },
        },
      },
    ],
  },
  comments: comments([null, { author: null, createdAt: "2026-11-21T09:00:00Z", body: long(10) }]),
  timelineItems: timeline([
    null,
    { __typename: "IssueComment", id: "c", url: "u", createdAt: "2026-11-21T09:00:00Z", body: long(10), author: { login: "ola" } },
    { __typename: "LabeledEvent", id: "l", createdAt: "2026-11-20T11:00:00Z", actor: { login: "kari" }, label: { name: "design", color: "fff" } },
  ]),
  ...more,
})

test("a pull request is read with its checks, the reviewers asked, the open threads and the fallbacks for what is missing", async () => {
  const calls = answering({ repository: { ...PUBLIC, pullRequest: pull() } })
  const detail = await getPull(ref)
  assert.deepEqual(calls[0]?.body?.variables, { owner: "lmfaole", name: "lmfaole", number: 7 })
  assert.equal(calls[0]?.headers.Authorization, "Bearer token")
  assert.deepEqual(detail?.checkLines, [
    { name: "test", state: "FAILURE" },
    { name: "build", state: "IN_PROGRESS" },
    { name: "Sjekk", state: "PENDING" },
    { name: "ci/legacy", state: "SUCCESS" },
    { name: "Status", state: "PENDING" },
  ])
  assert.equal(detail?.checks, "FAILURE")
  assert.deepEqual(detail?.requested, ["ola", "kjerne"])
  assert.deepEqual(detail?.reviews, [{ author: "ukjent", state: "COMMENTED" }])
  assert.equal(detail?.openThreads, 2)
  assert.deepEqual(detail?.size, { additions: 10, deletions: 2, files: 3 })
  assert.deepEqual(detail?.body, { text: "Kort.", cut: false })
  assert.deepEqual([detail?.head, detail?.base, detail?.labels, detail?.author], ["forside", "main", ["design"], "kari"])
})

test("comments and the timeline's texts are cut, and what GitHub hid is left out", async () => {
  answering({ repository: { ...PUBLIC, pullRequest: pull({ body: long(40) }) } })
  const detail = await getPull(ref)
  assert.equal(detail?.body.cut, true)
  assert.ok((detail?.body.text.length ?? 0) <= 6000 + 3)
  assert.equal(detail?.comments.total, 2)
  assert.equal(detail?.comments.latest.length, 1)
  assert.equal(detail?.comments.latest[0]?.author, "ukjent")
  assert.ok((detail?.comments.latest[0]?.text.length ?? 0) <= 1200 + 3)
  assert.equal(detail?.timeline.items.length, 2)
  const comment = detail?.timeline.items[0]
  assert.ok(comment?.__typename === "IssueComment" && comment.body.endsWith("…") && comment.body.length <= 1203)
  assert.deepEqual(detail?.timeline.items[1], pull().timelineItems.nodes[2])
})

test("a pull request without commits has no checks", async () => {
  answering({ repository: { ...PUBLIC, pullRequest: pull({ commits: { nodes: [] } }) } })
  const detail = await getPull(ref)
  assert.deepEqual([detail?.checks, detail?.checkLines], [null, []])
})

test("anything not plainly public is no page, nor is what is not there", async () => {
  for (const repository of [
    { isPrivate: true, visibility: "PRIVATE", pullRequest: pull() },
    { isPrivate: false, visibility: "INTERNAL", pullRequest: pull() },
    { isPrivate: false, pullRequest: pull() },
    { ...PUBLIC, pullRequest: null },
    null,
  ]) {
    answering({ repository })
    assert.equal(await getPull(ref), null, JSON.stringify(repository).slice(0, 60))
  }
  answering({ repository: { isPrivate: true, visibility: "PRIVATE", issue: { title: "x" } } })
  assert.equal(await getIssue(ref), null)
  answering({ repository: { isPrivate: true, visibility: "PRIVATE", discussion: { title: "x" } } })
  assert.equal(await getDiscussion(ref), null)
})

test("without a token or a relay nothing is asked; GitHub's errors are said", async () => {
  delete process.env.GITHUB_TOKEN
  const calls = answering({})
  await assert.rejects(getPull(ref), /GITHUB_TOKEN er ikke satt/)
  assert.equal(calls.length, 0)
  process.env.UPSTREAM_KEY = "k"
  process.env.UPSTREAM_URL = "https://relay.example"
  answering({ repository: null })
  assert.equal(await getIssue(ref), null, "through the relay the relay has the token")

  delete process.env.UPSTREAM_KEY
  delete process.env.UPSTREAM_URL
  process.env.GITHUB_TOKEN = "token"
  answering(new Response("Reléet: GitHub svarte 525", { status: 500 }))
  await assert.rejects(getPull(ref), /Reléet: GitHub svarte 525/)
  answering(new Response("", { status: 502 }))
  await assert.rejects(getPull(ref), /GitHub \(GraphQL\) svarte 502/)
  answering(Response.json({ errors: [{ message: "Could not resolve to a Repository" }] }))
  await assert.rejects(getPull(ref), /Could not resolve to a Repository/)
  answering(Response.json({}))
  await assert.rejects(getPull(ref), /GitHub svarte uten data/)
})

test("an issue is read with its labels, assignees, why it was closed and its timeline", async () => {
  answering({
    repository: {
      ...PUBLIC,
      issue: {
        title: "Feil i været",
        url: "https://github.com/lmfaole/lmfaole/issues/7",
        state: "CLOSED",
        stateReason: "COMPLETED",
        closedAt: "2026-11-21T10:00:00Z",
        body: "",
        createdAt: "2026-11-20T10:00:00Z",
        updatedAt: "2026-11-21T10:00:00Z",
        author: null,
        labels: { nodes: [{ name: "bug" }] },
        assignees: { nodes: [{ login: "kari" }, { login: "ola" }] },
        comments: comments([{ author: { login: "ola" }, createdAt: "2026-11-21T09:00:00Z", body: "Fikset." }]),
        timelineItems: timeline([], true),
      },
    },
  })
  const issue = await getIssue(ref)
  assert.deepEqual(issue && [issue.state, issue.stateReason, issue.closed, issue.author, issue.labels, issue.assignees], [
    "CLOSED",
    "COMPLETED",
    "2026-11-21T10:00:00Z",
    null,
    ["bug"],
    ["kari", "ola"],
  ])
  assert.deepEqual(issue?.body, { text: "", cut: false })
  assert.deepEqual(issue?.comments, { total: 1, latest: [{ author: "ola", created: "2026-11-21T09:00:00Z", text: "Fikset." }] })
  assert.deepEqual(issue?.timeline, { items: [], total: 0, truncated: true })
})

const threadComment = (id: string, more: Record<string, unknown> = {}) => ({
  id,
  url: `https://github.com/lmfaole/lmfaole/discussions/7#${id}`,
  createdAt: "2026-11-21T09:00:00Z",
  body: `Kommentar ${id}`,
  author: { login: "ola" },
  isAnswer: false,
  upvoteCount: 1,
  replies: { totalCount: 0 },
  ...more,
})
const discussion = (answer: unknown, nodes: unknown[]) => ({
  repository: {
    ...PUBLIC,
    discussion: {
      title: "Hvordan?",
      url: "https://github.com/lmfaole/lmfaole/discussions/7",
      body: "Spørsmål.",
      createdAt: "2026-11-20T10:00:00Z",
      updatedAt: "2026-11-21T10:00:00Z",
      isAnswered: answer !== null,
      author: { login: "kari" },
      category: null,
      answer,
      answerChosenAt: answer === null ? null : "2026-11-21T10:00:00Z",
      answerChosenBy: answer === null ? null : { login: "kari" },
      closedAt: null,
      comments: { totalCount: 60, pageInfo: { hasPreviousPage: true }, nodes },
    },
  },
})

test("a discussion's answer that is a reply is put in the thread after the comments, with what it replies to", async () => {
  const answer = { ...threadComment("svar", { isAnswer: true, author: null }), replyTo: { id: "c1" } }
  answering(discussion(answer, [threadComment("c1", { replies: { totalCount: 1 } }), null, threadComment("c2"), threadComment("c3"), threadComment("c4")]))
  const detail = await getDiscussion(ref)
  assert.deepEqual(
    detail?.thread.items.map((item) => [item.id, item.replyTo ?? null]),
    [
      ["c1", null],
      ["c2", null],
      ["c3", null],
      ["c4", null],
      ["svar", "c1"],
    ],
  )
  assert.deepEqual(detail?.thread.items[0] && [detail.thread.items[0].replies, detail.thread.items[0].upvotes], [1, 1])
  assert.deepEqual([detail?.thread.total, detail?.thread.truncated], [60, true])
  assert.deepEqual(detail?.answer, { author: "ukjent", created: "2026-11-21T09:00:00Z", text: "Kommentar svar" })
  assert.deepEqual([detail?.answered, detail?.answerChosenBy, detail?.category], [true, "kari", ""])
  assert.deepEqual(
    detail?.comments.latest.map((comment) => comment.text),
    ["Kommentar c2", "Kommentar c3", "Kommentar c4"],
    "the last three",
  )
  assert.equal(detail?.comments.total, 60)
})

test("an answer that is one of the comments is not put in twice, and no answer is none", async () => {
  const answer = { ...threadComment("c1", { isAnswer: true }), replyTo: null }
  answering(discussion(answer, [threadComment("c1", { isAnswer: true }), threadComment("c2")]))
  assert.deepEqual(
    (await getDiscussion(ref))?.thread.items.map((item) => item.id),
    ["c1", "c2"],
  )
  answering(discussion(null, [threadComment("c1")]))
  const unanswered = await getDiscussion(ref)
  assert.deepEqual([unanswered?.answer, unanswered?.answerChosen, unanswered?.answerChosenBy], [null, null, null])
  assert.deepEqual(
    unanswered?.thread.items.map((item) => item.id),
    ["c1"],
  )
})
