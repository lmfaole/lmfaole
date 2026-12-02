import assert from 'node:assert/strict'
import { test } from 'node:test'

import { collapseRuns } from '@lmfaole/designsystem/lib/timeline'

import type { GithubItem } from './stored.ts'
import { currentYear, eventOf, FIRST_YEAR, streamOf, windowOf, yearFor, yearHref, yearsBeside } from './stream.ts'

const item = (change: Partial<GithubItem> = {}): GithubItem => ({
  id: 1,
  kind: 'pr',
  repo: 'navikt/aksel',
  number: 1798,
  title: 'Ikon label og tekstendringer',
  state: 'merged',
  href: 'https://github.com/navikt/aksel/pull/1798',
  openedAt: '2025-02-09T13:00:00.000Z',
  closedAt: '2025-02-10T08:00:00.000Z',
  ...change,
})

test('a row is the item at the time it was opened, its title a link out, grouped by repository', () => {
  assert.deepEqual(eventOf(item()), {
    id: 'github-1',
    at: '2025-02-09T13:00:00.000Z',
    kind: 'event',
    icon: 'merge',
    tone: 'accent',
    summary: 'Pull request i navikt/aksel',
    target: { label: 'Ikon label og tekstendringer', href: 'https://github.com/navikt/aksel/pull/1798' },
    badge: 'Flettet',
    group: 'repo:navikt/aksel',
    groupNoun: 'bidrag',
  })
})

test('what became of an item is the badge, the icon and the tone of its one row', () => {
  const look = (change: Partial<GithubItem>) => {
    const event = eventOf(item(change))
    return [event.summary.split(' i ')[0], event.badge, event.icon, event.tone]
  }
  assert.deepEqual(look({ state: 'open' }), ['Pull request', 'Åpen', 'pull-request', 'success'])
  assert.deepEqual(look({ state: 'closed' }), ['Pull request', 'Lukket', 'pull-request-closed', 'neutral'])
  assert.deepEqual(look({ kind: 'issue', state: 'open' }), ['Issue', 'Åpen', 'issue', 'success'])
  assert.deepEqual(look({ kind: 'issue', state: 'closed' }), ['Issue', 'Lukket', 'closed', 'neutral'])
})

test('many items in one repository on one day fold into «bidrag»; one row per item, in the order given', () => {
  const items = [1, 2, 3, 4, 5].map((id) => item({ id, openedAt: `2025-02-09T1${id}:00:00.000Z` }))
  const events = streamOf(items)
  assert.deepEqual(
    events.map((event) => event.id),
    ['github-1', 'github-2', 'github-3', 'github-4', 'github-5'],
  )
  const [run] = collapseRuns(events, 3, {})
  assert.equal(run?.kind, 'run')
  assert.equal(run?.kind === 'run' ? run.noun : '', 'bidrag')
})

test('a year is counted in Oslo: it begins an hour before it does in UTC', () => {
  assert.deepEqual(windowOf(2025), { year: 2025, from: new Date('2024-12-31T23:00:00Z'), to: new Date('2025-12-31T23:00:00Z') })
  assert.equal(currentYear(new Date('2025-12-31T22:59:59Z')), 2025)
  assert.equal(currentYear(new Date('2025-12-31T23:00:00Z')), 2026)
})

test('the address asks for this year, a year the page has, or something that is a 404', () => {
  const now = new Date('2026-12-02T12:00:00Z')
  assert.equal(yearFor(null, now), 2026)
  assert.equal(yearFor('2026', now), 2026)
  assert.equal(yearFor(String(FIRST_YEAR), now), 2018)
  for (const asked of ['2017', '2027', '', '25', '2025-01', ' 2025', '2025.0', 'abcd']) assert.equal(yearFor(asked, now), null, asked)
})

test('this year has the page’s own address; «Eldre» goes back to FIRST_YEAR and «Nyere» up to this year', () => {
  const now = new Date('2026-12-02T12:00:00Z')
  assert.equal(yearHref('/jobb/', 2026, now), '/jobb/')
  assert.equal(yearHref('/jobb/', 2024, now), '/jobb/?for=2024')
  assert.deepEqual(yearsBeside(2026, now), { newer: null, older: 2025 })
  assert.deepEqual(yearsBeside(2022, now), { newer: 2023, older: 2021 })
  assert.deepEqual(yearsBeside(FIRST_YEAR, now), { newer: 2019, older: null })
})
