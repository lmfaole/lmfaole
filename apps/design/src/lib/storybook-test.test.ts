// The stub of `storybook/test`: it has every name a drawn story imports (else the build cannot resolve it), and each one fails loudly if
// anything ever runs it, so a story's `play` can never pass in the portal by doing nothing.
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { readCatalogue } from '../integrations/catalogue.ts'
import * as stub from './storybook-test.ts'

/** The design system's folder, where the story paths of the catalogue start. */
const ROOT = join(dirname(fileURLToPath(import.meta.resolve('@lmfaole/designsystem/catalogue'))), '..')

/** The names a source imports from `storybook/test`, its types left out (they are gone before the stub is asked for anything). */
const importedNames = (source: string): string[] =>
  [...source.matchAll(/import\s+(?!type\b)\{([^}]*)\}\s*from\s*['"]storybook\/test['"]/gu)].flatMap((match) =>
    (match[1] ?? '')
      .split(',')
      .map((name) => name.trim())
      .filter((name) => name !== '' && !name.startsWith('type '))
      .map((name) => name.split(/\s+as\s+/u)[0] ?? name),
  )

test('every name a drawn story imports from storybook/test is in the stub', () => {
  const stories = readCatalogue().pages.flatMap((page) => (page.story === undefined ? [] : [page.story]))
  const imported = new Set(stories.flatMap((path) => importedNames(readFileSync(join(ROOT, path), 'utf8'))))
  assert.ok(imported.size > 0, 'no story imports storybook/test; the stub may be gone')
  for (const name of imported) assert.ok(name in stub, `storybook/test's ${name} is not in lib/storybook-test.ts`)
})

test('each of them fails if it is run', () => {
  for (const [name, unused] of Object.entries(stub)) assert.throws(() => unused(), /storybook\/test is not run in the portal/u, name)
})
