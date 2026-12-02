/**
 * Every setting the site needs, in one list: the two Cloudflare secrets the deploy uses, **secrets of this GitHub repository**. That is all. The site reads
 * D1 and asks no service, so the Worker has no key, no token and no secret of its own, and its only `var` is the public beacon token in `wrangler.jsonc`;
 * a binding is no setting at all. `npm run settings:push` sets each from env files kept elsewhere (the private monorepo's `secrets/`), the value on stdin,
 * never on a command line. Nothing of it is ever in a file here.
 */

export interface Setting {
  readonly name: string
  /** `github` for the repository's Actions secrets: the only kind the site has. */
  readonly where: 'github'
  /** What it is and where to get one. */
  readonly about: string
}

export const SETTINGS: readonly Setting[] = [
  {
    name: 'CLOUDFLARE_API_TOKEN',
    where: 'github',
    about: 'a Cloudflare API token that may edit Workers: https://dash.cloudflare.com/profile/api-tokens (the deploy uses it)',
  },
  { name: 'CLOUDFLARE_ACCOUNT_ID', where: 'github', about: "the Cloudflare account's id (the dashboard's sidebar)" },
]

/** `KEY=value` lines, as the env files are written: comments and blank lines skipped, one pair of quotes around a value taken off. */
export function parseEnvFile(text: string): Map<string, string> {
  const values = new Map<string, string>()
  for (const line of text.split('\n')) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/u.exec(line)
    if (match === null || line.trimStart().startsWith('#')) continue
    const [, name = '', raw = ''] = match
    values.set(name, raw.replace(/^(['"])(.*)\1$/u, '$2'))
  }
  return values
}

/** The settings found in the given values (later files win), and the ones not found: what `push` sets and what it says is missing. */
export function plan(settings: readonly Setting[], values: ReadonlyMap<string, string>): { set: { setting: Setting; value: string }[]; missing: Setting[] } {
  const set: { setting: Setting; value: string }[] = []
  const missing: Setting[] = []
  for (const setting of settings) {
    const value = values.get(setting.name)
    if (value === undefined || value === '') missing.push(setting)
    else set.push({ setting, value })
  }
  return { set, missing }
}
