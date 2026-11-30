/**
 * `npm run auth -- <env files> [--dry-run]`: signs in to Trakt once with the device flow (a code to type in at Trakt's page), puts the token in the
 * deployed Worker's KV (`trakt_token`; the Worker replaces it at every refresh) and the app's id (and secret, where it has one) in its secrets. It
 * prints no token. The files have TRAKT_CLIENT_ID, and TRAKT_CLIENT_SECRET only where Trakt gave the app one. Deploy the Worker first: the KV
 * namespace is made by the first `wrangler deploy`.
 */

import { spawnSync } from "node:child_process"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { need, readEnvFiles } from "@lmfaole/worker/env"

import { TOKEN } from "../src/sync.ts"
import { AUTH, deviceCodeBody, deviceTokenBody, headers, parseToken, type Token } from "../src/trakt.ts"

const args = process.argv.slice(2)
const files = args.filter((arg) => !arg.startsWith("--"))
const dryRun = args.includes("--dry-run")
if (files.length === 0) {
  console.error("usage: npm run auth -- <env files> [--dry-run]")
  process.exit(2)
}
const values = readEnvFiles(files)
const { TRAKT_CLIENT_ID: clientId } = need(values, ["TRAKT_CLIENT_ID"])
const clientSecret = values.get("TRAKT_CLIENT_SECRET") || undefined

const post = (path: string, body: string): Promise<Response> => fetch(`${AUTH}${path}`, { method: "POST", headers: headers(clientId), body })

const code = (await (await post("/oauth/device/code", deviceCodeBody(clientId))).json()) as {
  device_code?: string
  user_code?: string
  verification_url?: string
  expires_in?: number
  interval?: number
}
if (!code.device_code || !code.user_code) throw new Error("Trakt gave no device code: is TRAKT_CLIENT_ID right?")
console.log(`Open ${code.verification_url ?? `${AUTH}/activate`} and type in ${code.user_code} (waiting up to ${Math.round((code.expires_in ?? 600) / 60)} minutes).`)

let interval = (code.interval ?? 5) * 1000
const until = Date.now() + (code.expires_in ?? 600) * 1000
let token: Token | null = null
while (token === null) {
  if (Date.now() > until) throw new Error("Trakt: the code ran out before it was approved")
  await new Promise((resolve) => setTimeout(resolve, interval))
  const answer = await post("/oauth/device/token", deviceTokenBody(clientId, clientSecret, code.device_code))
  // 400: not approved yet; 429: polling too fast. 404, 409, 410 and 418 (unknown, used, ran out, denied) end it.
  if (answer.status === 400) continue
  if (answer.status === 429) {
    interval += 1000
    continue
  }
  if (!answer.ok) throw new Error(`Trakt turned the sign-in down (${answer.status})`)
  token = parseToken(await answer.json(), Math.floor(Date.now() / 1000))
  if (token === null) throw new Error("Trakt's answer had no token")
}
console.log(`Trakt: signed in; the token runs to ${new Date(token.expiresAt * 1000).toISOString()}.`)

const wrangler = (command: string[], input?: string): void => {
  if (dryRun) return console.log(`would run: wrangler ${command.join(" ")}`)
  const run = spawnSync("npx", ["wrangler", ...command], { input, stdio: [input === undefined ? "ignore" : "pipe", "inherit", "inherit"] })
  if (run.status !== 0) throw new Error(`wrangler ${command[0]} ${command[1]} failed`)
}

// From a file only this user can read, so the token is never in a process list.
const dir = mkdtempSync(join(tmpdir(), "film-sync-"))
try {
  const file = join(dir, "token.json")
  writeFileSync(file, JSON.stringify(token), { mode: 0o600 })
  wrangler(["kv", "key", "put", TOKEN, "--path", file, "--binding", "STATE", "--remote"])
} finally {
  rmSync(dir, { recursive: true, force: true })
}
const secrets: Record<string, string> = { TRAKT_CLIENT_ID: clientId, ...(clientSecret === undefined ? {} : { TRAKT_CLIENT_SECRET: clientSecret }) }
console.log(`setting ${Object.keys(secrets).join(", ")}`)
wrangler(["secret", "bulk"], JSON.stringify(secrets))
console.log("Done: the Worker sends new diary entries to Trakt from its next run.")
