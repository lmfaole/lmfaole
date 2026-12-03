// Every app that uses this package (`apps/*` with `@lmfaole/web` among its dependencies) is made the same way: its Worker as `conventions.ts` says, its Astro
// config `appConfig`, its tsconfig this package's, its Astro, React, Tailwind and TypeScript the versions this package is written for, and one wrangler for all.
// A change to one of them that leaves the others behind fails here.
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

import { parseJsonc, wranglerProblems } from './conventions.ts'
import { type Fields, field, isFields } from './json.ts'

type Kind = 'dependencies' | 'devDependencies'

const APPS = new URL('../../../apps/', import.meta.url)
const OWN: unknown = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))

/** A manifest's dependencies of one kind, name to version; none where it has no such field. */
const dependenciesOf = (manifest: unknown, kind: Kind): Fields => {
  const found = field(manifest, kind)
  return isFields(found) ? found : {}
}
const read = (app: string, file: string): string => readFileSync(new URL(`${app}/${file}`, APPS), 'utf8')

const apps = readdirSync(APPS).filter((app) => {
  if (!existsSync(new URL(`${app}/package.json`, APPS))) return false
  return '@lmfaole/web' in dependenciesOf(JSON.parse(read(app, 'package.json')), 'dependencies')
})

test('there are apps that use the package', () => {
  assert.ok(apps.length > 0)
})

for (const app of apps) {
  test(`${app}: the Worker, the Astro config and the tsconfig are the shared ones`, () => {
    const config = read(app, 'astro.config.ts')
    assert.match(config, /export default appConfig\(/, 'astro.config.ts exports appConfig(…)')
    const base = /\bbase: '([^']+)'/.exec(config)?.[1] ?? ''
    const wrangler = parseJsonc(read(app, 'wrangler.jsonc'))
    assert.deepEqual(wranglerProblems(isFields(wrangler) ? wrangler : {}, base), [])
    assert.equal(field(JSON.parse(read(app, 'tsconfig.json')), 'extends'), '@lmfaole/web/tsconfig.app.json')
  })
}

/** That an app has each dependency of one kind this package has, at its version. */
function assertSameVersions(app: string, manifest: unknown, kind: Kind): void {
  const own = dependenciesOf(manifest, kind)
  for (const [name, version] of Object.entries(dependenciesOf(OWN, kind))) {
    // The conventions and the D1 stand-in come through this package; an app need not name it.
    if (name === '@lmfaole/worker') continue
    assert.equal(own[name], version, `${app}: ${kind}.${name}`)
  }
}

test('every app has the versions of this package’s dependencies, and the same wrangler', () => {
  const wranglers = new Set<unknown>()
  for (const app of apps) {
    const manifest: unknown = JSON.parse(read(app, 'package.json'))
    for (const kind of ['dependencies', 'devDependencies'] as const) assertSameVersions(app, manifest, kind)
    wranglers.add(dependenciesOf(manifest, 'dependencies')['wrangler'])
  }
  assert.equal(wranglers.size, 1, `one wrangler: ${[...wranglers].join(', ')}`)
})
