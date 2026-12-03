/** Checks that every resource in the Cloudflare account has an owner in this repository: a `wrangler.jsonc` that declares it, or an entry in
 *  `scripts/cf-audit.allow.json` (resources kept on purpose and owned elsewhere, with the reason). Read-only: it only lists.
 *
 *  ✓ owned (by a wrangler.jsonc, or allow-listed as external), ✗ unowned (in Cloudflare, no owner), ! missing (declared, not in Cloudflare yet),
 *  ≠ drift (Cloudflare differs from the config: a cron outside the scheduler, workers.dev on where the config says off, a route or binding only
 *  on one side), ? not checked (the token may not read it). Exit code 1 when anything is unowned or drifting.
 *
 *  The token is CLOUDFLARE_API_TOKEN when set (CI), else wrangler's own login (`npx wrangler auth token --json`), which cannot read DNS, Access or
 *  AI Gateway. The account is CLOUDFLARE_ACCOUNT_ID when set.
 *
 *  node scripts/cf-audit.ts [--json] */

import { print } from "./print.ts"
import { execFileSync } from "node:child_process"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join, relative, resolve } from "node:path"
import { parseArgs } from "node:util"

import { CRON_WORKER, parseJsonc } from "@lmfaole/worker/conventions"
import { at, isFields } from "@lmfaole/worker/json"

const ROOT = resolve(import.meta.dirname, "..")
const ACCOUNT = process.env.CLOUDFLARE_ACCOUNT_ID || "5d49b98b68b70cbd1c81be0f18501262"
// The only Worker that may have Cron Triggers, and JSON with comments as wrangler reads it: the conventions every Worker is checked against.
export { CRON_WORKER, parseJsonc }

// ---------------------------------------------------------------------------------------------------------------- the desired state

export interface Route {
  pattern: string
  zone?: string
  customDomain: boolean
}

export interface Binding {
  type: "d1" | "kv" | "r2" | "queue" | "service" | "durable_object" | "hyperdrive" | "vectorize" | "workflow"
  binding: string
  /** What it points at: a D1/KV/Hyperdrive id (absent when wrangler provisions it), a bucket, queue, Worker, index or workflow name, `script.Class` for a Durable Object. */
  target?: string | undefined
  /** D1's database_name: the name it gets when created. */
  name?: string
}

export interface Config {
  /** The file, relative to the repository's root. */
  file: string
  name: string
  /** False for a file that only holds resources (packages/db) and is never deployed. */
  worker: boolean
  /** A Pages project (`pages_build_output_dir`) instead of a Worker. */
  pages: boolean
  workersDev: boolean
  previewUrls?: boolean
  routes: Route[]
  crons: string[]
  bindings: Binding[]
  /** Queues it consumes. */
  consumes: string[]
  vars: Record<string, unknown>
}

type Raw = Record<string, any>
const list = (x: unknown): Raw[] => (Array.isArray(x) ? x : [])

/** The parts of a parsed wrangler config this audit compares. `deploys`: the directory's package.json has a `deploy` script (an Astro or Next app
 *  whose config names no `main` is still a Worker). */
export function readConfig(file: string, c: Raw, deploys = false): Config {
  const routes = configRoutes(c)
  const pages = Boolean(c.pages_build_output_dir)
  const name = String(c.name)
  return {
    file,
    name,
    pages,
    worker: !pages && deploysWorker(c, routes, deploys),
    // wrangler's default: a workers.dev address only when the Worker has no routes.
    workersDev: c.workers_dev ?? routes.length === 0,
    previewUrls: c.preview_urls,
    routes,
    crons: list(c.triggers?.crons).map(String),
    bindings: configBindings(c, name),
    consumes: list(c.queues?.consumers).map((q) => String(q.queue)),
    vars: c.vars ?? {},
  }
}

/** A config's routes, `route` and `routes` alike. */
function configRoutes(c: Raw): Route[] {
  return [...list(c.routes), ...(c.route ? [c.route] : [])].map((r) =>
    typeof r === "string"
      ? { pattern: r, customDomain: false }
      : { pattern: String(r.pattern), zone: r.zone_name ?? r.zone_id, customDomain: Boolean(r.custom_domain) },
  )
}

/** Whether a config that is no Pages project deploys a Worker: it has code, assets or routes, or a `deploy` script. */
const deploysWorker = (c: Raw, routes: Route[], deploys: boolean): boolean => Boolean(c.main || c.assets || routes.length > 0 || deploys)

/** A config's bindings of account resources; `name` is the Worker's, a Durable Object's script when it names none. */
function configBindings(c: Raw, name: string): Binding[] {
  return [
    ...list(c.d1_databases).map((d): Binding => ({ type: "d1", binding: d.binding, target: d.database_id, name: d.database_name })),
    ...list(c.kv_namespaces).map((k): Binding => ({ type: "kv", binding: k.binding, target: k.id })),
    ...list(c.r2_buckets).map((r): Binding => ({ type: "r2", binding: r.binding, target: r.bucket_name })),
    ...list(c.queues?.producers).map((q): Binding => ({ type: "queue", binding: q.binding, target: q.queue })),
    ...list(c.services).map((s): Binding => ({ type: "service", binding: s.binding, target: s.service })),
    ...list(c.durable_objects?.bindings).map((d): Binding => ({ type: "durable_object", binding: d.name, target: `${d.script_name ?? name}.${d.class_name}` })),
    ...list(c.hyperdrive).map((h): Binding => ({ type: "hyperdrive", binding: h.binding, target: h.id })),
    ...list(c.vectorize).map((v): Binding => ({ type: "vectorize", binding: v.binding, target: v.index_name })),
    ...list(c.workflows).map((w): Binding => ({ type: "workflow", binding: w.binding, target: w.name })),
  ]
}

const SKIP = new Set(["node_modules", "dist", "build", "storybook-static"])

/** The wrangler.jsonc in `dir`, its path relative to `root`; it deploys when the directory's package.json has a `deploy` script. */
function readConfigFile(root: string, dir: string): Config {
  const file = join(dir, "wrangler.jsonc")
  const pkg = join(dir, "package.json")
  const deploys = existsSync(pkg) && Boolean(at(JSON.parse(readFileSync(pkg, "utf8")), "scripts", "deploy"))
  const raw = parseJsonc(readFileSync(file, "utf8"))
  if (!isFields(raw)) throw new Error(`${relative(root, file)}: not an object`)
  return readConfig(relative(root, file), raw, deploys)
}

/** Every wrangler.jsonc in the repository, outside node_modules and build output. */
export function findConfigs(root = ROOT): Config[] {
  const configs: Config[] = []
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory() && !entry.name.startsWith(".") && !SKIP.has(entry.name)) walk(join(dir, entry.name))
      else if (entry.isFile() && entry.name === "wrangler.jsonc") configs.push(readConfigFile(root, dir))
    }
  }
  walk(root)
  return configs.toSorted((a, b) => a.file.localeCompare(b.file))
}

export interface AllowEntry {
  kind: Kind
  name: string
  reason: string
}

// ---------------------------------------------------------------------------------------------------------------- the actual state

export type Kind =
  | "zone"
  | "worker"
  | "route"
  | "custom_domain"
  | "cron"
  | "workers_dev"
  | "binding"
  | "d1"
  | "kv"
  | "r2"
  | "queue"
  | "pages"
  | "durable_object"
  | "hyperdrive"
  | "vectorize"
  | "workflow"
  | "ai_gateway"
  | "dns"
  | "access"
export const KINDS: Kind[] = [
  "zone",
  "worker",
  "route",
  "custom_domain",
  "cron",
  "workers_dev",
  "binding",
  "d1",
  "kv",
  "r2",
  "queue",
  "pages",
  "durable_object",
  "hyperdrive",
  "vectorize",
  "workflow",
  "ai_gateway",
  "dns",
  "access",
]

export interface ActualWorker {
  name: string
  /** Undefined where the token could not read it. */
  workersDev?: boolean | undefined
  previews?: boolean | undefined
  crons?: string[] | undefined
  bindings?: Binding[] | undefined
}

/** What Cloudflare has. A list left undefined was not read, and `notChecked` says why. */
export interface Actual {
  zones?: { id: string; name: string }[] | undefined
  workers?: ActualWorker[] | undefined
  routes?: { zone: string; pattern: string; script: string | null }[] | undefined
  customDomains?: { hostname: string; zone: string; service: string }[] | undefined
  d1?: { id: string; name: string }[] | undefined
  kv?: { id: string; title: string }[] | undefined
  r2?: string[] | undefined
  queues?: string[] | undefined
  pages?: string[] | undefined
  /** `script.Class`. */
  durableObjects?: string[] | undefined
  /** Ids. */
  hyperdrive?: string[] | undefined
  vectorize?: string[] | undefined
  workflows?: string[] | undefined
  aiGateways?: string[] | undefined
  /** `content` with a TXT record's quotes; `proxied` undefined for a type Cloudflare cannot proxy. */
  dns?: { zone: string; name: string; type: string; content: string; proxied?: boolean | undefined }[] | undefined
  access?: { name: string; aud: string; domains: string[] }[] | undefined
  notChecked: Partial<Record<Kind, string>>
}

// ---------------------------------------------------------------------------------------------------------------- the comparison

export type Status = "owned" | "external" | "unowned" | "missing" | "drift" | "not_checked"

export interface Row {
  kind: Kind
  status: Status
  resource: string
  /** The config file(s) that own it, or the allow-list's reason. */
  owner?: string | undefined
  detail?: string | undefined
}

const UUID = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i
const isId = (x: string | undefined): x is string => Boolean(x && UUID.test(x))
const glob = (pattern: string): RegExp => new RegExp(`^${pattern.replaceAll(/[.+?^${}()|[\]\\]/g, "\\$&").replaceAll("*", ".*")}$`, "i")
const bare = (s: string): string => s.replace(/^https?:\/\//, "")
const hostOf = (pattern: string): string => bare(pattern).split("/")[0] ?? ""
/** Whether a route pattern reaches a host or host/path (an Access application's domain). */
const reaches = (pattern: string, target: string): boolean => {
  const re = glob(bare(pattern))
  return re.test(bare(target)) || re.test(`${bare(target)}/`)
}
/** The zone a host is in: the longest zone name it ends with. */
const zoneOf = (host: string, zones: string[]): string | undefined =>
  zones.filter((z) => host === z || host.endsWith(`.${z}`) || (host.startsWith("*.") && host.endsWith(z))).toSorted((a, b) => b.length - a.length)[0]
/** The record types a route or custom domain needs: what a proxied hostname resolves through. */
const WEB_RECORDS = new Set(["A", "AAAA", "CNAME"])
const files = (cs: Config[]): string | undefined => [...new Set(cs.map((c) => c.file))].join(", ") || undefined

/** A config's route or custom domain, with the zone it is in. */
interface Declared {
  c: Config
  r: Route
  zone: string | undefined
}

/** What every part of the audit reads, and the rows and allow-list entries it has used so far. */
interface Audit {
  readonly configs: Config[]
  /** The configs that deploy a Worker. */
  readonly workers: Config[]
  readonly actual: Actual
  readonly allow: AllowEntry[]
  readonly zoneNames: string[]
  readonly deployed: Map<string, ActualWorker>
  readonly declared: Declared[]
  readonly rows: Row[]
  readonly used: Set<AllowEntry>
}

/** A row, without the fields it leaves empty. */
function add(a: Audit, row: Row): void {
  const { owner, detail, ...rest } = row
  a.rows.push({ ...rest, ...(owner ? { owner } : {}), ...(detail ? { detail } : {}) })
}

/** The allow-list entry of `kind` whose name matches, marked as used. */
function allowedIf(a: Audit, kind: Kind, match: (name: string) => boolean): AllowEntry | undefined {
  const entry = a.allow.find((e) => e.kind === kind && match(e.name))
  if (entry) a.used.add(entry)
  return entry
}

const allowed = (a: Audit, kind: Kind, ...names: (string | null | undefined)[]): AllowEntry | undefined => allowedIf(a, kind, (name) => names.includes(name))

/** True when the token could not read `kind`, which is then a row of its own. */
function skip(a: Audit, kind: Kind): boolean {
  const reason = a.actual.notChecked[kind]
  if (reason) add(a, { kind, status: "not_checked", resource: "*", detail: reason })
  return Boolean(reason)
}

/** Something no config owns: external when it (or the zone or Worker it belongs to) is allow-listed, else unowned. */
function orphan(a: Audit, row: Pick<Row, "kind" | "resource" | "detail">, entry: AllowEntry | undefined): void {
  const { kind, resource, detail } = row
  add(a, entry ? { kind, status: "external", resource, owner: `allow-list: ${entry.reason}` } : { kind, status: "unowned", resource, detail })
}

const zoneName = (a: Pick<Audit, "actual">, z: string | undefined): string | undefined => a.actual.zones?.find((x) => x.id === z)?.name ?? z
const routeZone = (a: Pick<Audit, "actual" | "zoneNames">, r: Route): string | undefined => zoneName(a, r.zone) ?? zoneOf(hostOf(r.pattern), a.zoneNames)

// Zones: owned by the configs with routes or custom domains in them.
function auditZones(a: Audit): void {
  if (skip(a, "zone") || !a.actual.zones) return
  for (const zone of a.actual.zones) {
    const owner = files(a.workers.filter((c) => c.routes.some((r) => routeZone(a, r) === zone.name)))
    if (owner) add(a, { kind: "zone", status: "owned", resource: zone.name, owner })
    else orphan(a, { kind: "zone", resource: zone.name, detail: "no route or custom domain in a config" }, allowed(a, "zone", zone.name, zone.id))
  }
  for (const c of a.workers)
    for (const r of c.routes) {
      const zone = routeZone(a, r)
      if (!zone || !a.zoneNames.includes(zone))
        add(a, { kind: "zone", status: "missing", resource: zone ?? hostOf(r.pattern), owner: c.file, detail: `${r.pattern}: no such zone in the account` })
    }
}

// Workers, and per Worker its crons, workers.dev and bindings.
function auditWorkers(a: Audit): void {
  if (skip(a, "worker") || !a.actual.workers) return
  for (const w of a.actual.workers) {
    const owners = a.workers.filter((c) => c.name === w.name)
    const [only] = owners
    if (owners.length > 1) add(a, { kind: "worker", status: "drift", resource: w.name, owner: files(owners), detail: "more than one config deploys it" })
    else if (only) add(a, { kind: "worker", status: "owned", resource: w.name, owner: only.file })
    else orphan(a, { kind: "worker", resource: w.name, detail: "no wrangler.jsonc deploys it" }, allowed(a, "worker", w.name))
  }
  for (const c of a.workers) if (!a.deployed.has(c.name)) add(a, { kind: "worker", status: "missing", resource: c.name, owner: c.file, detail: "not deployed" })
}

/** A deployed Worker's crons: only the scheduler's, and only those its config has. */
function deployedCrons(a: Audit, w: ActualWorker): void {
  if (!w.crons) return add(a, { kind: "cron", status: "not_checked", resource: w.name })
  const config = a.workers.find((c) => c.name === w.name)
  for (const cron of w.crons) {
    const resource = `${w.name}: ${cron}`
    if (!config) orphan(a, { kind: "cron", resource, detail: "on a Worker no config owns" }, allowed(a, "worker", w.name))
    else if (w.name !== CRON_WORKER)
      add(a, { kind: "cron", status: "drift", resource, owner: config.file, detail: `only ${CRON_WORKER} may have a Cron Trigger` })
    else if (!config.crons.includes(cron)) add(a, { kind: "cron", status: "drift", resource, owner: config.file, detail: "in Cloudflare, not in the config" })
    else add(a, { kind: "cron", status: "owned", resource, owner: config.file })
  }
}

/** A config's crons that Cloudflare lacks, or that are not the scheduler's. */
function configCrons(a: Audit, c: Config): void {
  const w = a.deployed.get(c.name)
  for (const cron of c.crons) {
    const resource = `${c.name}: ${cron}`
    if (c.name !== CRON_WORKER) {
      if (!w?.crons?.includes(cron))
        add(a, { kind: "cron", status: "drift", resource, owner: c.file, detail: `in the config, but only ${CRON_WORKER} may have a Cron Trigger` })
    } else if (!w) add(a, { kind: "cron", status: "missing", resource, owner: c.file, detail: "Worker not deployed" })
    else if (w.crons && !w.crons.includes(cron)) add(a, { kind: "cron", status: "drift", resource, owner: c.file, detail: "in the config, not in Cloudflare" })
  }
}

function auditCrons(a: Audit): void {
  if (skip(a, "cron") || !a.actual.workers) return
  for (const w of a.actual.workers) deployedCrons(a, w)
  for (const c of a.workers) configCrons(a, c)
}

const onOff = (x: boolean | undefined): string => (x ? "on" : "off")

/** A deployed Worker's workers.dev and preview URLs against its config's. */
function workersDevOf(a: Audit, c: Config, w: ActualWorker): void {
  if (w.workersDev === undefined) return add(a, { kind: "workers_dev", status: "not_checked", resource: c.name, owner: c.file })
  const problems = [
    w.workersDev !== c.workersDev && `workers.dev is ${onOff(w.workersDev)}, the config says ${onOff(c.workersDev)}`,
    c.previewUrls !== undefined &&
      w.previews !== undefined &&
      w.previews !== c.previewUrls &&
      `preview URLs are ${onOff(w.previews)}, the config says ${onOff(c.previewUrls)}`,
  ].filter(Boolean)
  if (problems.length > 0) return add(a, { kind: "workers_dev", status: "drift", resource: c.name, owner: c.file, detail: problems.join("; ") })
  const previews = w.previews === undefined ? "" : `, previews ${onOff(w.previews)}`
  add(a, { kind: "workers_dev", status: "owned", resource: c.name, owner: c.file, detail: `workers.dev ${onOff(w.workersDev)}${previews}` })
}

function auditWorkersDev(a: Audit): void {
  if (skip(a, "workers_dev") || !a.actual.workers) return
  for (const c of a.workers) {
    const w = a.deployed.get(c.name)
    if (w) workersDevOf(a, c, w)
  }
}

/** A binding's target as deployed, for the ones the config leaves to wrangler to provision (a KV or D1 binding without an id). */
const resolved = (a: Audit, c: Config, b: Binding): string | undefined =>
  b.target ?? a.deployed.get(c.name)?.bindings?.find((d) => d.type === b.type && d.binding === b.binding)?.target

/** How a config's binding stands against the deployed one of the same name (`d`). */
function bindingState(a: Audit, b: Binding, d: Binding | undefined): Pick<Row, "status" | "detail"> {
  if (!d) return { status: "drift", detail: "in the config, not on the deployed Worker" }
  if (b.target && d.target && b.target !== d.target) return { status: "drift", detail: `deployed → ${d.target}, the config → ${b.target}` }
  if (b.type === "service" && !a.deployed.has(d.target ?? "")) return { status: "missing", detail: `→ ${d.target}, a Worker that is not deployed` }
  return { status: "owned", detail: `→ ${d.target}` }
}

/** A config's bindings against its deployed Worker's (`live`), both ways. */
function bindingsOf(a: Audit, c: Config, live: Binding[]): void {
  for (const b of c.bindings) {
    const d = live.find((x) => x.type === b.type && x.binding === b.binding)
    add(a, { kind: "binding", resource: `${c.name}.${b.binding} (${b.type})`, owner: c.file, ...bindingState(a, b, d) })
  }
  for (const d of live)
    if (!c.bindings.some((b) => b.type === d.type && b.binding === d.binding))
      add(a, {
        kind: "binding",
        status: "drift",
        resource: `${c.name}.${d.binding} (${d.type})`,
        owner: c.file,
        detail: `deployed → ${d.target}, not in the config`,
      })
}

function auditBindings(a: Audit): void {
  if (skip(a, "binding") || !a.actual.workers) return
  for (const c of a.workers) {
    const live = a.deployed.get(c.name)?.bindings
    if (live) bindingsOf(a, c, live)
  }
}

/** A route or custom domain in Cloudflare, as `placeRoute` judges it. */
interface LiveRoute {
  readonly kind: "route" | "custom_domain"
  readonly resource: string
  /** The configs' routes or custom domains that match it. */
  readonly mine: Declared[]
  /** The Worker Cloudflare sends it to. */
  readonly worker: string | null
  /** Why no config owns it, and the allow-list entry that keeps it. */
  readonly orphan: string
  readonly allowed: () => AllowEntry | undefined
}

/** Owned by the config that sends it to the same Worker; drift when a config sends it elsewhere or its Worker's config lacks it; else an orphan. */
function placeRoute(a: Audit, live: LiveRoute): void {
  const { kind, resource, mine, worker } = live
  const owner = mine.find((d) => d.c.name === worker)
  if (owner) return add(a, { kind, status: "owned", resource, owner: owner.c.file })
  if (mine.length > 0)
    return add(a, {
      kind,
      status: "drift",
      resource,
      owner: files(mine.map((d) => d.c)),
      detail: `the config sends it to ${mine.map((d) => d.c.name).join(", ")}`,
    })
  const theirs = a.workers.filter((c) => c.name === worker)
  if (theirs.length > 0) return add(a, { kind, status: "drift", resource, owner: files(theirs), detail: "in Cloudflare, not in the config" })
  orphan(a, { kind, resource, detail: live.orphan }, live.allowed())
}

/** A config's route or custom domain that Cloudflare lacks: drift when its Worker is deployed, else missing. */
function notInCloudflare(a: Audit, d: Declared, row: Pick<Row, "kind" | "resource">): void {
  const live = a.deployed.has(d.c.name)
  add(a, { ...row, status: live ? "drift" : "missing", owner: d.c.file, detail: live ? "in the config, not in Cloudflare" : "Worker not deployed" })
}

// Routes and custom domains, by zone and pattern.
function auditRoutes(a: Audit): void {
  const routes = a.actual.routes
  if (skip(a, "route") || !routes) return
  for (const route of routes)
    placeRoute(a, {
      kind: "route",
      resource: `${route.pattern} → ${route.script ?? "(no Worker)"}`,
      mine: a.declared.filter((d) => !d.r.customDomain && d.r.pattern === route.pattern && (!d.zone || d.zone === route.zone)),
      worker: route.script,
      orphan: route.script ? "its Worker has no config" : "a route with no Worker",
      allowed: () => allowed(a, "route", route.pattern) ?? allowed(a, "zone", route.zone) ?? allowed(a, "worker", route.script),
    })
  for (const d of a.declared.filter((decl) => !decl.r.customDomain)) {
    if (routes.some((r) => r.pattern === d.r.pattern && (!d.zone || r.zone === d.zone))) continue
    notInCloudflare(a, d, { kind: "route", resource: `${d.r.pattern} → ${d.c.name}` })
  }
}

function auditCustomDomains(a: Audit): void {
  const domains = a.actual.customDomains
  if (skip(a, "custom_domain") || !domains) return
  for (const domain of domains)
    placeRoute(a, {
      kind: "custom_domain",
      resource: `${domain.hostname} → ${domain.service}`,
      mine: a.declared.filter((d) => d.r.customDomain && hostOf(d.r.pattern) === domain.hostname),
      worker: domain.service,
      orphan: "no config declares it",
      allowed: () => allowed(a, "custom_domain", domain.hostname) ?? allowed(a, "zone", domain.zone) ?? allowed(a, "worker", domain.service),
    })
  for (const d of a.declared.filter((decl) => decl.r.customDomain)) {
    if (domains.some((x) => x.hostname === hostOf(d.r.pattern))) continue
    notInCloudflare(a, d, { kind: "custom_domain", resource: `${hostOf(d.r.pattern)} → ${d.c.name}` })
  }
}

/** A config's binding of an account resource, with what it points at. */
interface Bound {
  c: Config
  b: Binding
  target: string | undefined
}

// Storage and the other account resources a binding points at.
const bound = (a: Audit, type: Binding["type"]): Bound[] =>
  a.configs.flatMap((c) => c.bindings.filter((b) => b.type === type).map((b) => ({ c, b, target: resolved(a, c, b) })))

function d1Row(a: Audit, decl: Bound[], db: { id: string; name: string }): void {
  const byId = decl.filter((d) => d.target === db.id)
  const byName = decl.filter((d) => d.b.name === db.name)
  const [first] = byName
  if (byId.length > 0) add(a, { kind: "d1", status: "owned", resource: db.name, owner: files(byId.map((d) => d.c)) })
  else if (first)
    add(a, {
      kind: "d1",
      status: "drift",
      resource: db.name,
      owner: files(byName.map((d) => d.c)),
      detail: `the config's database_id is ${first.target ?? "unset"}, Cloudflare's is ${db.id}`,
    })
  else orphan(a, { kind: "d1", resource: db.name, detail: `id ${db.id}` }, allowed(a, "d1", db.name, db.id))
}

/** The configs' databases Cloudflare has neither by id nor by name, once per name. */
function missingD1(a: Audit, missing: Bound[]): void {
  const nameOf = (d: Bound): string => d.b.name ?? d.b.binding
  for (const [i, d] of missing.entries()) {
    const name = nameOf(d)
    if (missing.findIndex((x) => nameOf(x) === name) !== i) continue
    const owner = files(missing.filter((x) => nameOf(x) === name).map((x) => x.c))
    add(a, { kind: "d1", status: "missing", resource: name, owner, detail: isId(d.target) ? `id ${d.target} not in Cloudflare` : "not created yet" })
  }
}

function auditD1(a: Audit): void {
  const d1 = a.actual.d1
  if (skip(a, "d1") || !d1) return
  const decl = bound(a, "d1")
  for (const db of d1) d1Row(a, decl, db)
  missingD1(
    a,
    decl.filter((d) => !d1.some((db) => db.id === d.target || db.name === d.b.name)),
  )
}

function auditKv(a: Audit): void {
  const kv = a.actual.kv
  if (skip(a, "kv") || !kv) return
  const decl = bound(a, "kv")
  for (const ns of kv) {
    const mine = decl.filter((d) => d.target === ns.id)
    if (mine.length > 0)
      add(a, { kind: "kv", status: "owned", resource: ns.title, owner: [...new Set(mine.map((d) => `${d.c.file} (${d.b.binding})`))].join(", ") })
    else orphan(a, { kind: "kv", resource: ns.title, detail: `id ${ns.id}` }, allowed(a, "kv", ns.title, ns.id))
  }
  for (const d of decl) {
    if (d.target && kv.some((ns) => ns.id === d.target)) continue
    add(a, {
      kind: "kv",
      status: "missing",
      resource: `${d.c.name}.${d.b.binding}`,
      owner: d.c.file,
      detail: d.target ? `id ${d.target} not in Cloudflare` : "not provisioned yet (no id, and the deployed Worker has no such binding)",
    })
  }
}

/** Resources known by name (or id) alone, as `auditNamed` takes them. */
interface Named {
  readonly kind: Kind
  /** What Cloudflare has; undefined where it was not read. */
  readonly names: string[] | undefined
  /** The binding that points at one, if any. */
  readonly type: Binding["type"] | null
  /** Who owns one when no binding points at it. */
  readonly owners?: (name: string) => string | undefined
  /** What the configs want besides their bindings. */
  readonly extra?: { name: string; owner: string }[]
}

/** The configs' bindings of `type` that point at something, with what. */
function pointedAt(a: Audit, type: Binding["type"] | null): { c: Config; target: string }[] {
  if (!type) return []
  return bound(a, type).flatMap((d) => (d.target ? [{ c: d.c, target: d.target }] : []))
}

// Owned by a binding that points at them (or `owners`), missing when a config's binding points at nothing.
function auditNamed(a: Audit, { kind, names, type, owners = () => {}, extra = [] }: Named): void {
  if (skip(a, kind) || !names) return
  const decl = pointedAt(a, type)
  for (const name of names) {
    const owner = owners(name) ?? files(decl.filter((d) => d.target === name).map((d) => d.c))
    if (owner) add(a, { kind, status: "owned", resource: name, owner })
    else orphan(a, { kind, resource: name }, allowed(a, kind, name))
  }
  missingNamed(a, kind, { have: names, wanted: [...decl.map((d) => ({ name: d.target, owner: d.c.file })), ...extra] })
}

/** What the configs want that Cloudflare does not `have`, once per name. */
function missingNamed(a: Audit, kind: Kind, want: { readonly have: string[]; readonly wanted: { name: string; owner: string }[] }): void {
  const { have, wanted } = want
  for (const [i, d] of wanted.entries())
    if (!have.includes(d.name) && wanted.findIndex((x) => x.name === d.name) === i)
      add(a, { kind, status: "missing", resource: d.name, owner: d.owner, detail: "not in Cloudflare" })
}

const gateway = (c: Config): string | undefined => (typeof c.vars.AI_GATEWAY === "string" && c.vars.AI_GATEWAY) || undefined

function auditAllNamed(a: Audit): void {
  const { actual, configs } = a
  auditNamed(a, { kind: "r2", names: actual.r2, type: "r2" })
  auditNamed(a, {
    kind: "queue",
    names: actual.queues,
    type: "queue",
    owners: (q) => files(configs.filter((c) => c.consumes.includes(q))),
    extra: configs.flatMap((c) => c.consumes.map((name) => ({ name, owner: c.file }))),
  })
  auditNamed(a, {
    kind: "pages",
    names: actual.pages,
    type: null,
    owners: (p) => files(configs.filter((c) => c.pages && c.name === p)),
    extra: configs.filter((c) => c.pages).map((c) => ({ name: c.name, owner: c.file })),
  })
  auditNamed(a, { kind: "durable_object", names: actual.durableObjects, type: "durable_object" })
  auditNamed(a, { kind: "hyperdrive", names: actual.hyperdrive, type: "hyperdrive" })
  auditNamed(a, { kind: "vectorize", names: actual.vectorize, type: "vectorize" })
  auditNamed(a, { kind: "workflow", names: actual.workflows, type: "workflow" })
  auditNamed(a, {
    kind: "ai_gateway",
    names: actual.aiGateways,
    type: null,
    owners: (g) => files(configs.filter((c) => gateway(c) === g)),
    extra: configs.flatMap((c) => {
      const name = gateway(c)
      return name ? [{ name, owner: c.file }] : []
    }),
  })
}

type DnsRecord = NonNullable<Actual["dns"]>[number]

/** Whether an allow-list name keeps a DNS record: `name`, `name type`, or `name type content` where content is a prefix. */
function dnsAllows(n: string, record: DnsRecord): boolean {
  const head = `${record.name} ${record.type}`
  if (n === record.name || n === head) return true
  return n.startsWith(`${head} `) && record.content.startsWith(n.slice(head.length + 1))
}

const shortContent = (content: string): string => (content.length > 40 ? `${content.slice(0, 39)}…` : content)

function dnsRow(a: Audit, record: DnsRecord): void {
  const head = `${record.name} ${record.type}`
  const resource = record.content ? `${head} ${shortContent(record.content)}` : head
  const web = WEB_RECORDS.has(record.type)
  const owner = web ? files(a.workers.filter((c) => c.routes.some((r) => glob(hostOf(r.pattern)).test(record.name)))) : undefined
  if (owner && record.proxied === false)
    return add(a, { kind: "dns", status: "drift", resource, owner, detail: "not proxied, so the Worker route on it never runs" })
  if (owner) return add(a, { kind: "dns", status: "owned", resource, owner })
  const entry = allowedIf(a, "dns", (n) => dnsAllows(n, record)) ?? allowed(a, "zone", record.zone)
  orphan(a, { kind: "dns", resource, detail: web ? "no route or custom domain reaches it" : `no Worker needs a ${record.type} record` }, entry)
}

// DNS records: the proxied A, AAAA and CNAME records a route or custom domain of a config runs on are owned by it. Anything else (mail,
// verification, a host no route reaches) needs an allow-list entry.
function auditDns(a: Audit): void {
  if (skip(a, "dns") || !a.actual.dns) return
  for (const record of a.actual.dns) dnsRow(a, record)
}

/** The Workers that serve `target`: the most specific route reaching it, as Cloudflare picks it (lmfaole.party/jobb/* over lmfaole.party/*). */
function servedBy(a: Audit, target: string): Config[] {
  const hits = a.workers.flatMap((c) =>
    c.routes.map((r) => ({ c, pattern: r.customDomain ? `${hostOf(r.pattern)}/*` : r.pattern })).filter((h) => reaches(h.pattern, target)),
  )
  const best = Math.max(0, ...hits.map((h) => bare(h.pattern).length))
  return hits.filter((h) => bare(h.pattern).length === best).map((h) => h.c)
}

function accessRow(a: Audit, app: NonNullable<Actual["access"]>[number]): void {
  const owner = files(a.configs.filter((c) => c.vars.ACCESS_AUD === app.aud)) ?? files(app.domains.flatMap((d) => servedBy(a, d)))
  const domains = app.domains.join(" ")
  if (owner) return add(a, { kind: "access", status: "owned", resource: app.name, owner, detail: domains })
  orphan(
    a,
    { kind: "access", resource: app.name, detail: `${domains || "no domain"}: no route reaches it` },
    allowed(a, "access", app.name, app.aud) ?? app.domains.map((d) => allowed(a, "zone", zoneOf(hostOf(d), a.zoneNames))).find(Boolean),
  )
}

// Access applications: owned by the config whose ACCESS_AUD is theirs, or else by the Worker that serves one of their domains.
function auditAccess(a: Audit): void {
  const apps = a.actual.access
  if (skip(a, "access") || !apps) return
  for (const app of apps) accessRow(a, app)
  for (const c of a.configs) {
    const aud = c.vars.ACCESS_AUD
    if (typeof aud === "string" && aud && !apps.some((x) => x.aud === aud))
      add(a, {
        kind: "access",
        status: "missing",
        resource: `ACCESS_AUD ${aud.slice(0, 12)}…`,
        owner: c.file,
        detail: "no Access application has this audience",
      })
  }
}

// Allow-list entries that matched nothing, in the kinds that were read: kept for something that is gone.
function unusedAllow(a: Audit): void {
  for (const entry of a.allow) {
    if (a.used.has(entry) || a.actual.notChecked[entry.kind]) continue
    add(a, { kind: entry.kind, status: "missing", resource: entry.name, owner: `allow-list: ${entry.reason}`, detail: "allow-listed, not in Cloudflare" })
  }
}

const ORDER: Status[] = ["unowned", "drift", "missing", "not_checked", "external", "owned"]

/** Compares the configs (and the allow-list) with what Cloudflare has. Pure: every row the report shows, grouped by kind, problems first. */
export function audit(configs: Config[], actual: Actual, allow: AllowEntry[] = []): Row[] {
  const workers = configs.filter((c) => c.worker)
  const zoneNames = (actual.zones ?? []).map((z) => z.name)
  const a: Audit = {
    configs,
    workers,
    actual,
    allow,
    zoneNames,
    deployed: new Map((actual.workers ?? []).map((w) => [w.name, w])),
    declared: workers.flatMap((c) => c.routes.map((r) => ({ c, r, zone: routeZone({ actual, zoneNames }, r) }))),
    rows: [],
    used: new Set(),
  }
  for (const part of [auditZones, auditWorkers, auditCrons, auditWorkersDev, auditBindings, auditRoutes, auditCustomDomains, auditD1, auditKv, auditAllNamed])
    part(a)
  auditDns(a)
  auditAccess(a)
  unusedAllow(a)
  return a.rows.toSorted(
    (x, y) => KINDS.indexOf(x.kind) - KINDS.indexOf(y.kind) || ORDER.indexOf(x.status) - ORDER.indexOf(y.status) || x.resource.localeCompare(y.resource),
  )
}

/** True when the audit should fail: something in Cloudflare has no owner, or differs from its config. */
export const failing = (rows: Row[]): boolean => rows.some((r) => r.status === "unowned" || r.status === "drift")

// ---------------------------------------------------------------------------------------------------------------- reading Cloudflare

type Answer = { ok: true; result: any; info?: Raw } | { ok: false; status: number; message: string }
/** `fetch`, or a stand-in for the tests. */
export type Get = (url: string, init: { headers: Record<string, string> }) => Promise<Response>

function token(): { token: string; source: "env" | "wrangler" } {
  if (process.env.CLOUDFLARE_API_TOKEN) return { token: process.env.CLOUDFLARE_API_TOKEN, source: "env" }
  if (process.env.CI) throw new Error("CLOUDFLARE_API_TOKEN is not set (in CI there is no wrangler login to fall back on)")
  const out = execFileSync(join(ROOT, "node_modules/.bin/wrangler"), ["auth", "token", "--json"], {
    cwd: ROOT,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  })
  return { token: String(JSON.parse(out).token), source: "wrangler" }
}

/** How the API is asked: `fetch` (or the tests' stand-in) and the token. */
interface Client {
  readonly get: Get
  readonly auth: string
}

async function api(client: Client, path: string): Promise<Answer> {
  const response = await client.get(`https://api.cloudflare.com/client/v4${path}`, { headers: { authorization: `Bearer ${client.auth}` } })
  const json: Raw = await response.json().catch(() => ({}))
  if (!response.ok || json.success === false) {
    const message =
      list(json.errors)
        .map((e) => `${e.code} ${e.message}`)
        .join("; ") || response.statusText
    return { ok: false, status: response.status, message }
  }
  return { ok: true, result: json.result, info: json.result_info }
}

/** How a list is paged: how many a page, and where in the answer the items are. */
interface Paging {
  readonly perPage?: number
  readonly pick?: (result: any) => Raw[]
}

/** Whether a page-numbered list ends with this page: it came short, or the answer's counts say so. */
function lastPage(info: Raw | undefined, here: { page: number; got: number; perPage: number; items: number }): boolean {
  const { total_pages: pages, total_count: total } = info ?? {}
  return here.got < here.perPage || (pages !== undefined && here.page >= pages) || (total !== undefined && here.items >= total)
}

/** A list's page: by R2's cursor once there is one, else by its number. */
function pagePath(path: string, want: { perPage: number; cursor: string | undefined; page: number }): string {
  const sep = path.includes("?") ? "&" : "?"
  const where = want.cursor ? `&cursor=${encodeURIComponent(want.cursor)}` : `&page=${want.page}`
  return `${path}${sep}per_page=${want.perPage}${where}`
}

/** Every page of a paginated list (page numbers, or R2's cursor). */
async function all(client: Client, path: string, { perPage = 50, pick = (r) => list(r) }: Paging = {}): Promise<Answer> {
  const items: Raw[] = []

  let cursor: string | undefined
  for (let page = 1; page <= 100; page++) {
    const answer = await api(client, pagePath(path, { perPage, cursor, page }))
    if (!answer.ok) return answer
    const got = pick(answer.result)
    items.push(...got)
    cursor = answer.info?.cursor || undefined
    if (!cursor && lastPage(answer.info, { page, got: got.length, perPage, items: items.length })) break
  }
  return { ok: true, result: items }
}

const why = (a: Extract<Answer, { ok: false }>): string => `${a.status === 401 || a.status === 403 ? "no permission" : `error ${a.status}`} (${a.message})`

/** A deployed Worker's crons, workers.dev, preview URLs and bindings; each undefined where it could not be read. */
async function workerOf(client: Client, account: string, name: string): Promise<ActualWorker> {
  const s = `/accounts/${account}/workers/scripts/${encodeURIComponent(name)}`
  const [schedules, subdomain, settings] = await Promise.all([api(client, `${s}/schedules`), api(client, `${s}/subdomain`), api(client, `${s}/settings`)])
  return {
    name,
    crons: schedules.ok ? list(schedules.result?.schedules).map((x) => String(x.cron)) : undefined,
    workersDev: subdomain.ok ? Boolean(subdomain.result?.enabled) : undefined,
    previews: subdomain.ok && typeof subdomain.result?.previews_enabled === "boolean" ? subdomain.result.previews_enabled : undefined,
    bindings: settings.ok ? deployedBindings(list(settings.result?.bindings), name) : undefined,
  }
}

/** Each zone's Worker routes and DNS records, or why they could not be read. */
async function zoneRecords(client: Client, actual: Actual, zones: { id: string; name: string }[]): Promise<void> {
  const { notChecked } = actual
  const perZone = await Promise.all(
    zones.map(async (z) => ({
      z,
      routes: await api(client, `/zones/${z.id}/workers/routes`),
      dns: await all(client, `/zones/${z.id}/dns_records`, { perPage: 100 }),
    })),
  )
  const failed = (key: "routes" | "dns") => perZone.map((p) => p[key]).find((a): a is Extract<Answer, { ok: false }> => !a.ok)
  const routeError = failed("routes")
  if (routeError) notChecked.route = why(routeError)
  else
    actual.routes = perZone.flatMap((p) =>
      list(p.routes.ok && p.routes.result).map((r) => ({ zone: p.z.name, pattern: String(r.pattern), script: r.script ? String(r.script) : null })),
    )
  const dnsError = failed("dns")
  if (dnsError) notChecked.dns = why(dnsError)
  else actual.dns = perZone.flatMap((p) => list(p.dns.ok && p.dns.result).map((r) => dnsRecord(p.z.name, r)))
}

/** An Access application, with every domain it names. */
const accessApp = (a: Raw): NonNullable<Actual["access"]>[number] => ({
  name: String(a.name),
  aud: String(a.aud ?? ""),
  domains: [
    ...new Set(
      [a.domain, ...list(a.self_hosted_domains), ...list(a.destinations).map((d) => d.uri)].filter((d): d is string => typeof d === "string" && d.length > 0),
    ),
  ],
})

/** Where `fetchActual` reads: the account, and `fetch` or the tests' stand-in. */
export interface Reading {
  readonly account?: string
  readonly get?: Get
}

export async function fetchActual(auth: string, source: "env" | "wrangler", { account = ACCOUNT, get = fetch }: Reading = {}): Promise<Actual> {
  const client: Client = { get, auth }
  const notChecked: Actual["notChecked"] = {}
  const take = <T>(kinds: Kind[], answer: Answer, map: (result: Raw[]) => T): T | undefined => {
    if (answer.ok) return map(list(answer.result))
    for (const k of kinds) notChecked[k] = why(answer)
    return undefined
  }
  const A = `/accounts/${account}`
  const [zones, scripts, domains, d1, kv, r2, queues, pages, dos, hyperdrive, vectorize, workflows, gateways] = await Promise.all([
    all(client, `/zones?account.id=${account}`),
    api(client, `${A}/workers/scripts`),
    api(client, `${A}/workers/domains`),
    all(client, `${A}/d1/database`, { perPage: 100 }),
    all(client, `${A}/storage/kv/namespaces`, { perPage: 100 }),
    all(client, `${A}/r2/buckets`, { perPage: 1000, pick: (r) => list(r?.buckets) }),
    all(client, `${A}/queues`, { perPage: 100 }),
    all(client, `${A}/pages/projects`, { perPage: 10 }),
    all(client, `${A}/workers/durable_objects/namespaces`, { perPage: 100 }),
    all(client, `${A}/hyperdrive/configs`, { perPage: 20 }),
    api(client, `${A}/vectorize/v2/indexes`),
    all(client, `${A}/workflows`, { perPage: 100 }),
    all(client, `${A}/ai-gateway/gateways`, { perPage: 50 }),
  ])
  const actual: Actual = {
    notChecked,
    zones: take(["zone", "route", "dns"], zones, (r) => r.map((z) => ({ id: String(z.id), name: String(z.name) }))),
    customDomains: take(["custom_domain"], domains, (r) =>
      r.map((d) => ({ hostname: String(d.hostname), zone: String(d.zone_name), service: String(d.service) })),
    ),
    d1: take(["d1"], d1, (r) => r.map((d) => ({ id: String(d.uuid), name: String(d.name) }))),
    kv: take(["kv"], kv, (r) => r.map((k) => ({ id: String(k.id), title: String(k.title) }))),
    r2: take(["r2"], r2, (r) => r.map((b) => String(b.name))),
    queues: take(["queue"], queues, (r) => r.map((q) => String(q.queue_name))),
    pages: take(["pages"], pages, (r) => r.map((p) => String(p.name))),
    durableObjects: take(["durable_object"], dos, (r) => r.map((d) => `${d.script}.${d.class}`)),
    hyperdrive: take(["hyperdrive"], hyperdrive, (r) => r.map((h) => String(h.id))),
    vectorize: take(["vectorize"], vectorize, (r) => r.map((v) => String(v.name))),
    workflows: take(["workflow"], workflows, (r) => r.map((w) => String(w.name))),
    aiGateways: take(["ai_gateway"], gateways, (r) => r.map((g) => String(g.id))),
  }

  const names = take(["worker", "cron", "workers_dev", "binding"], scripts, (r) => r.map((s) => String(s.id)))
  if (names) actual.workers = await Promise.all(names.map((name) => workerOf(client, account, name)))
  if (actual.zones) await zoneRecords(client, actual, actual.zones)

  // wrangler's login has no Access scope, yet the API answers it with an empty list rather than a refusal.
  if (source === "wrangler") notChecked.access = "no permission (wrangler's login has no Access scope and gets an empty list; set CLOUDFLARE_API_TOKEN)"
  else actual.access = take(["access"], await all(client, `${A}/access/apps`, { perPage: 100 }), (r) => r.map(accessApp))
  return actual
}

/** A DNS record as /zones/{id}/dns_records lists it. A TXT record's content comes in quotes (and one long value in several quoted parts). */
export function dnsRecord(zone: string, r: Raw): NonNullable<Actual["dns"]>[number] {
  const content = String(r.content ?? "")
  return {
    zone,
    name: String(r.name),
    type: String(r.type),
    content: r.type === "TXT" ? content.replaceAll(/^"|"$/g, "").replaceAll(/"\s+"/g, "") : content,
    proxied: r.proxiable === false || typeof r.proxied !== "boolean" ? undefined : r.proxied,
  }
}

/** Where a deployed binding of each type names what it points at; `script` is the Worker's own name. */
const BINDING_TARGET: Record<Binding["type"], (b: Raw, script: string) => unknown> = {
  d1: (b) => b.database_id ?? b.id,
  kv: (b) => b.namespace_id,
  r2: (b) => b.bucket_name,
  queue: (b) => b.queue_name ?? b.queue,
  service: (b) => b.service,
  durable_object: (b, script) => `${b.script_name ?? script}.${b.class_name}`,
  hyperdrive: (b) => b.id,
  vectorize: (b) => b.index_name,
  workflow: (b) => b.workflow_name,
}

const BINDING_TYPES: Record<string, Binding["type"]> = {
  d1: "d1",
  kv_namespace: "kv",
  r2_bucket: "r2",
  queue: "queue",
  service: "service",
  durable_object_namespace: "durable_object",
  hyperdrive: "hyperdrive",
  vectorize: "vectorize",
  workflow: "workflow",
}

/** The resource bindings of a deployed Worker, in the config's terms (variables, secrets, assets, AI and rate limits are no account resource). */
export function deployedBindings(bindings: Raw[], script: string): Binding[] {
  return bindings.flatMap((b): Binding[] => {
    const type = BINDING_TYPES[b.type]
    if (!type) return []
    const target = BINDING_TARGET[type](b, script)
    return [{ type, binding: String(b.name), target: target === undefined ? undefined : String(target) }]
  })
}

// ---------------------------------------------------------------------------------------------------------------- the report

const MARK: Record<Status, string> = { owned: "✓", external: "✓", unowned: "✗", missing: "!", drift: "≠", not_checked: "?" }
const TITLE: Record<Kind, string> = {
  zone: "Zones",
  worker: "Workers",
  route: "Routes",
  custom_domain: "Custom domains",
  cron: "Cron Triggers",
  workers_dev: "workers.dev and preview URLs",
  binding: "Bindings (deployed vs config)",
  d1: "D1 databases",
  kv: "KV namespaces",
  r2: "R2 buckets",
  queue: "Queues",
  pages: "Pages projects",
  durable_object: "Durable Object namespaces",
  hyperdrive: "Hyperdrive configs",
  vectorize: "Vectorize indexes",
  workflow: "Workflows",
  ai_gateway: "AI Gateways",
  dns: "DNS records",
  access: "Access applications",
}

export function render(rows: Row[]): string {
  const out: string[] = []
  for (const kind of KINDS) {
    const these = rows.filter((r) => r.kind === kind)
    out.push(`\n${TITLE[kind]}`)
    if (these.length === 0) out.push("  (none)")
    const width = Math.min(44, Math.max(0, ...these.map((r) => r.resource.length)))
    for (const r of these)
      out.push(
        `  ${MARK[r.status]} ${r.resource.padEnd(width)}  ${r.status.replace("_", " ").padEnd(12)}${[r.owner, r.detail].filter(Boolean).join(" — ")}`.trimEnd(),
      )
  }
  const count = (s: Status) => rows.filter((r) => r.status === s).length
  out.push(
    `\n${count("owned")} owned, ${count("external")} external, ${count("unowned")} unowned, ${count("drift")} drift, ${count("missing")} missing, ${count("not_checked")} not checked`,
  )
  return out.join("\n")
}

const isKind = (kind: unknown): kind is Kind => KINDS.some((k) => k === kind)

/** An allow-list entry of the file `where`, checked: a kind this audit knows, a name and a reason. */
function allowEntry(where: string, e: Raw): AllowEntry {
  if (!isKind(e.kind)) throw new Error(`${where}: unknown kind "${e.kind}" (one of ${KINDS.join(", ")})`)
  if (!e.name || !e.reason) throw new Error(`${where}: every entry needs a name and a reason (${JSON.stringify(e)})`)
  return { kind: e.kind, name: String(e.name), reason: String(e.reason) }
}

export function readAllow(file = join(ROOT, "scripts/cf-audit.allow.json")): AllowEntry[] {
  if (!existsSync(file)) return []
  return list(JSON.parse(readFileSync(file, "utf8")).external).map((e) => allowEntry(relative(ROOT, file), e))
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { json: { type: "boolean", default: false } } })
  const configs = findConfigs()
  const allow = readAllow()
  const { token: auth, source } = token()
  const rows = audit(configs, await fetchActual(auth, source), allow)
  if (values.json) print(JSON.stringify({ account: ACCOUNT, token: source, configs: configs.map((c) => c.file), failing: failing(rows), rows }, null, 2))
  else {
    print(`Cloudflare account ${ACCOUNT} (token: ${source === "env" ? "CLOUDFLARE_API_TOKEN" : "wrangler login"}), ${configs.length} wrangler.jsonc files`)
    print(render(rows))
  }
  process.exitCode = failing(rows) ? 1 : 0
}
