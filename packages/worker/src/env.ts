/** The env files the scripts read (`.env`, `.dev.vars`): `NAME=value` lines, `export` allowed, `#` comments (a line, or after a space in an unquoted
 *  value), quotes taken off; later files win. For scripts run with node, never for a Worker. */

import { readFileSync } from "node:fs"

export function parseEnvFile(text: string): Map<string, string> {
  const values = new Map<string, string>()
  for (const line of text.split("\n")) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line)
    if (match === null) continue
    const [, name = "", raw = ""] = match
    values.set(name, /^(["']).*\1$/.test(raw) ? raw.slice(1, -1) : raw.replace(/\s+#.*$/, ""))
  }
  return values
}

export function readEnvFiles(files: readonly string[]): Map<string, string> {
  const values = new Map<string, string>()
  for (const file of files) for (const [name, value] of parseEnvFile(readFileSync(file, "utf8"))) values.set(name, value)
  return values
}

/** The named values, or the process ends saying which are missing (never what any value is). */
export function need<const Name extends string>(values: ReadonlyMap<string, string>, names: readonly Name[]): Record<Name, string> {
  const missing = names.filter((name) => (values.get(name) ?? "") === "")
  if (missing.length > 0) {
    console.error(`missing in the env files: ${missing.join(", ")}`)
    process.exit(2)
  }
  const found: Record<string, string> = Object.fromEntries(names.map((name) => [name, values.get(name) ?? ""]))
  return found
}

// What a script tells whoever runs it, on standard output. `console.log` is the debugging the lint does not keep, so a script says what it means
// to say through this; a failure is still `console.error`.
export function print(...lines: readonly string[]): void {
  process.stdout.write(`${lines.join("\n")}\n`)
}
