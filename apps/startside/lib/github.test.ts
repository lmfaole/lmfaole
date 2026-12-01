// What the front page asks GitHub, with answers made in GitHub's shape: every search limited to public repositories, every node checked again
// for being public (a token that can read private repositories must never get one onto the page), the watched repositories, and the errors.
import assert from "node:assert/strict"
import { afterEach, test } from "node:test"

import { fakeFetch, type Call } from "@lmfaole/worker/testing"
import { getCiFailures, getDependabot, getDiscussions, getIssues, getPulls, getReplies, githubLogin } from "./github.ts"

const SETTINGS = ["MOCK_DATA", "UPSTREAM_KEY", "UPSTREAM_URL", "GITHUB_TOKEN", "GITHUB_USER", "GITHUB_WATCH_REPOS", "GITHUB_EXCLUDE_ORGS"]
const realFetch = globalThis.fetch
const reset = () => {
  for (const name of SETTINGS) delete process.env[name]
  process.env.GITHUB_TOKEN = "token"
  globalThis.fetch = realFetch
}
reset()
afterEach(reset)

const answering = (routes: Parameters<typeof fakeFetch>[0]) => {
  const fake = fakeFetch(routes)
  globalThis.fetch = fake.fetch as typeof fetch
  return fake.calls
}
const searchQuery = (call: Call): string => new URL(call.url).searchParams.get("q") ?? ""
const isSearch = (call: Call) => call.url.startsWith("https://api.github.com/search/issues?")
const isGraphql = (words: string) => (call: Call) => call.url === "https://api.github.com/graphql" && (call.body?.query.includes(words) ?? false)
const PUBLIC = { isPrivate: false, visibility: "PUBLIC" }
const PRIVATE = { isPrivate: true, visibility: "PRIVATE" }

const searchItem = (id: number, repo: string, kind = "pull") => ({
  id,
  html_url: `https://github.com/${repo}/${kind}/${id}`,
  title: `Sak ${id}`,
  repository_url: `https://api.github.com/repos/${repo}`,
  created_at: "2026-11-20T10:00:00Z",
  updated_at: "2026-11-21T10:00:00Z",
  assignees: [{ login: "kari" }],
})
const pullNode = (id: number, repo: string, repository: object = PUBLIC) => ({
  databaseId: id,
  url: `https://github.com/${repo}/pull/${id}`,
  title: `Sak ${id}`,
  updatedAt: "2026-11-21T10:00:00Z",
  isDraft: false,
  reviewDecision: "APPROVED",
  mergeable: "MERGEABLE",
  additions: 1,
  deletions: 1,
  changedFiles: 1,
  repository: { nameWithOwner: repo, ...repository },
  author: { login: "kari" },
  commits: { nodes: [{ commit: { statusCheckRollup: { state: "SUCCESS" } } }] },
  reviewThreads: { nodes: [] },
})

test("the user is GITHUB_USER, else lmfaole, and never something that is not a login", () => {
  assert.equal(githubLogin(), "lmfaole")
  process.env.GITHUB_USER = "@kari"
  assert.equal(githubLogin(), "kari")
  process.env.GITHUB_USER = "kari is:private"
  assert.throws(githubLogin, /GITHUB_USER/)
})

test("without a token or a relay nothing is asked", async () => {
  delete process.env.GITHUB_TOKEN
  const calls = answering([])
  await assert.rejects(getPulls("kari", "all"), /GITHUB_TOKEN er ikke satt/)
  await assert.rejects(getIssues("kari"), /GITHUB_TOKEN er ikke satt/)
  assert.equal(calls.length, 0)
})

test("pull requests: the public search's list with GraphQL's status, and none for a node GraphQL says is private", async () => {
  process.env.GITHUB_EXCLUDE_ORGS = "fremtind"
  const calls = answering([
    [isSearch, () => ({ items: [searchItem(1, "o/a"), searchItem(2, "o/b")] })],
    [isGraphql("search(query: $q, type: ISSUE"), () => ({ data: { search: { nodes: [pullNode(1, "o/a"), pullNode(2, "o/b", PRIVATE), null] } } })],
  ])
  const { reviews, mine } = await getPulls("kari", "mine")
  assert.deepEqual(reviews, [])
  assert.deepEqual(
    mine.map((item) => [item.key, item.repo, item.status?.checks ?? null]),
    [
      ["1", "o/a", "SUCCESS"],
      ["2", "o/b", null],
    ],
  )
  assert.deepEqual(mine[0]?.assignees, ["kari"])
  const search = calls.filter(isSearch).map(searchQuery)
  assert.equal(search.length, 1, "only my own: no search for reviews")
  assert.match(search[0] ?? "", /^is:open author:kari archived:false is:public -org:fremtind is:pr$/)
  assert.match(String(calls.find(isGraphql("search"))?.body?.variables.q), /is:public/)
})

test("all pull requests ask for the reviews too; a GraphQL that fails leaves the list without statuses", async () => {
  const calls = answering([
    [isSearch, (call) => ({ items: [searchItem(searchQuery(call).includes("review-requested") ? 3 : 4, "o/a")] })],
    [isGraphql("search"), () => new Response("", { status: 403 })],
  ])
  const { reviews, mine } = await getPulls("kari", "all")
  assert.deepEqual([reviews.map((item) => [item.key, item.status]), mine.map((item) => [item.key, item.status])], [[["3", undefined]], [["4", undefined]]])
  assert.equal(calls.filter(isSearch).length, 2)
})

test("a search that fails is an error, with the relay's own words for a 500", async () => {
  answering([
    [isSearch, () => new Response("Reléet nådde ikke GitHub", { status: 500 })],
    [isGraphql("search"), () => ({ data: { search: { nodes: [] } } })],
  ])
  await assert.rejects(getPulls("kari", "mine"), /Reléet nådde ikke GitHub/)
  answering([
    [isSearch, () => new Response("", { status: 422 })],
    [isGraphql("search"), () => ({ data: { search: { nodes: [] } } })],
  ])
  await assert.rejects(getDependabot("kari"), /GitHub svarte 422/)
})

test("Dependabot's pull requests are searched by the app, in the user's repositories", async () => {
  const calls = answering([
    [isSearch, () => ({ items: [] })],
    [isGraphql("search"), () => ({ data: { search: { nodes: [] } } })],
  ])
  assert.deepEqual(await getDependabot("kari"), [])
  assert.match(searchQuery(calls.find(isSearch)!), /author:app\/dependabot user:kari .*is:public/)
})

test("issues: assigned anywhere public, involved in the watched only, and the watched repositories' own without their pull requests", async () => {
  process.env.GITHUB_WATCH_REPOS = "o/a, o/hemmelig"
  const calls = answering([
    [(call) => isSearch(call) && searchQuery(call).includes("assignee:"), () => ({ items: [searchItem(1, "x/y", "issues")] })],
    [(call) => isSearch(call) && searchQuery(call).includes("involves:"), () => ({ items: [searchItem(2, "O/A", "issues"), searchItem(3, "x/y", "issues")] })],
    [(call) => call.url === "https://api.github.com/repos/o/a", () => ({ private: false, visibility: "public" })],
    [(call) => call.url === "https://api.github.com/repos/o/hemmelig", () => ({ private: true, visibility: "private" })],
    [
      (call) => call.url.startsWith("https://api.github.com/repos/o/a/issues?"),
      () => [
        { id: 4, html_url: "https://github.com/o/a/issues/4", title: "Ny", created_at: "2026-11-21T08:00:00Z", updated_at: "2026-11-21T09:00:00Z" },
        { id: 5, html_url: "https://github.com/o/a/pull/5", title: "PR", created_at: "x", updated_at: "x", pull_request: {} },
      ],
    ],
  ])
  const { assigned, involved, recent } = await getIssues("kari")
  assert.deepEqual(
    [assigned.map((item) => item.key), involved.map((item) => item.key), recent.map((item) => [item.key, item.repo, item.assignees])],
    [["1"], ["2"], [["4", "o/a", []]]],
  )
  assert.ok(!calls.some((call) => call.url.startsWith("https://api.github.com/repos/o/hemmelig/issues")), "a private repository's issues are never asked for")
  assert.match(calls.find((call) => searchQuery(call).includes("involves:"))?.url ?? "", /per_page=50/)
})

test("discussions are not asked for without watched repositories", async () => {
  const calls = answering([])
  assert.deepEqual(await getDiscussions("kari"), { involved: [], recent: [] })
  assert.equal(calls.length, 0)
})

test("discussions: the involved ones in the watched and public repositories, and the recent of each public watched one", async () => {
  process.env.GITHUB_WATCH_REPOS = "o/a,o/b"
  const node = (id: string, repo: string, repository: object = PUBLIC) => ({
    id,
    url: `https://github.com/${repo}/discussions/${id}`,
    title: `Diskusjon ${id}`,
    createdAt: "2026-11-20T10:00:00Z",
    updatedAt: "2026-11-21T10:00:00Z",
    isAnswered: null,
    category: { name: "Ideer" },
    comments: { totalCount: 2 },
    repository: { nameWithOwner: repo, ...repository },
  })
  const calls = answering([
    [
      isGraphql("query Discussions"),
      () => ({
        data: {
          involved: { nodes: [node("i1", "o/a"), node("i2", "x/y"), node("i3", "o/b", PRIVATE), null] },
          r0: { isPrivate: false, discussions: { nodes: [node("r1", "o/a")] } },
          r1: { isPrivate: true, discussions: { nodes: [node("r2", "o/b", PRIVATE)] } },
        },
      }),
    ],
  ])
  const { involved, recent } = await getDiscussions("kari")
  assert.deepEqual([involved.map((item) => item.key), recent.map((item) => [item.key, item.category, item.comments])], [["i1"], [["r1", "Ideer", 2]]])
  const query = calls[0]?.body?.query ?? ""
  assert.match(query, /r0: repository\(owner: "o", name: "a"\)/)
  assert.match(query, /r1: repository\(owner: "o", name: "b"\)/)
  assert.match(String(calls[0]?.body?.variables.q), /^involves:kari is:public$/)
})

test("discussions: GraphQL's error is said", async () => {
  process.env.GITHUB_WATCH_REPOS = "o/a"
  answering([[isGraphql("query Discussions"), () => ({ errors: [{ message: "Something went wrong" }] })]])
  await assert.rejects(getDiscussions("kari"), /Something went wrong/)
})

test("red default branches of my own and the watched public repositories, each once, the newest first", async () => {
  process.env.GITHUB_WATCH_REPOS = "o/a,o/hemmelig,kari/egen"
  const repo = (name: string, state: string | null, committed: string, more: object = PUBLIC) => ({
    nameWithOwner: name,
    isArchived: false,
    ...more,
    defaultBranchRef: {
      name: "main",
      target: {
        oid: "abc",
        url: `https://github.com/${name}/commit/abc`,
        messageHeadline: `Endring i ${name}`,
        committedDate: committed,
        statusCheckRollup: state === null ? null : { state },
      },
    },
  })
  const calls = answering([
    [
      isGraphql("query CiRepos"),
      () => ({
        data: {
          user: {
            repositories: { nodes: [repo("kari/egen", "FAILURE", "2026-11-19T10:00:00Z"), repo("kari/gronn", "SUCCESS", "2026-11-21T10:00:00Z"), null] },
          },
          w0: repo("o/a", "ERROR", "2026-11-20T10:00:00Z"),
          w1: repo("o/hemmelig", "FAILURE", "2026-11-21T10:00:00Z", PRIVATE),
          w2: repo("kari/egen", "FAILURE", "2026-11-19T10:00:00Z"),
        },
      }),
    ],
  ])
  const failures = await getCiFailures("kari")
  assert.deepEqual(
    failures.map((failure) => [failure.repo, failure.href]),
    [
      ["o/a", "https://github.com/o/a/commit/abc/checks"],
      ["kari/egen", "https://github.com/kari/egen/commit/abc/checks"],
    ],
  )
  assert.deepEqual(calls[0]?.body?.variables, { login: "kari" })
})

test("replies from others in what is public, asked for the last three Oslo days", async () => {
  const node = (id: string, repository: object, who: string) => ({
    id,
    url: `https://github.com/o/a/issues/${id}`,
    title: `Sak ${id}`,
    repository: { nameWithOwner: "o/a", ...repository },
    comments: { nodes: [{ author: { login: who }, createdAt: "2026-11-21T09:00:00Z" }] },
  })
  const calls = answering([
    [
      isGraphql("query Replies"),
      () => ({ data: { search: { nodes: [node("1", PUBLIC, "ola"), node("2", PRIVATE, "ola"), node("3", PUBLIC, "kari"), null] } } }),
    ],
  ])
  const replies = await getReplies("kari", new Date("2026-11-21T10:00:00Z"))
  assert.deepEqual(
    replies.map((reply) => [reply.key, reply.who, reply.what]),
    [["1", "ola", "comment"]],
  )
  assert.match(String(calls[0]?.body?.variables.q), /^involves:kari is:public archived:false updated:>=2026-11-18 sort:updated-desc$/)
})
