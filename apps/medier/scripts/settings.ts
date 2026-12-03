/**
 * The site's settings (`src/lib/settings.ts`).
 *
 *   npm run settings:push -- <env file>… [--dry-run]   sets each setting found in the files as a secret of the repository, with the GitHub CLI (`gh`). The value
 *                                         goes in on stdin, never on the command line, and is never printed.
 *
 * The files are the private monorepo's (`secrets/…`): only the names listed in `settings.ts` are taken. The Worker itself has no secret.
 */

import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

import { parseEnvFile, plan, SETTINGS } from '../src/lib/settings.ts'

const REPOSITORY = process.env['GITHUB_REPOSITORY'] ?? 'lmfaole/lmfaole'
const [command, ...rest] = process.argv.slice(2)
const dry = rest.includes('--dry-run')
const files = rest.filter((word) => word !== '--dry-run')

function put(name: string, value: string): void {
  if (dry) return
  execFileSync('gh', ['secret', 'set', name, '--repo', REPOSITORY], { input: value, stdio: ['pipe', 'ignore', 'inherit'] })
}

if (command === 'push' && files.length > 0) {
  const values = new Map(files.flatMap((file) => [...parseEnvFile(readFileSync(file, 'utf8'))]))
  const { set, missing } = plan(SETTINGS, values)
  for (const { setting, value } of set) {
    put(setting.name, value)
    console.info(`${setting.where} ${setting.name}: ${dry ? 'would be set' : 'set'}`)
  }
  for (const setting of missing) console.info(`${setting.where} ${setting.name}: not in the files (${setting.about})`)
  if (missing.length > 0) process.exitCode = 1
} else {
  console.error('usage: node scripts/settings.ts push <env file>… [--dry-run]')
  process.exit(2)
}
