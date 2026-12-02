import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import { parseWeek, weekAt } from './weeks.ts'

const at = (iso: string): number => Date.parse(iso)

test("a week is ISO's: week 47 of 2026 is Monday 16 to Sunday 22 November, and an id is read back to the same week", () => {
  const week = parseWeek('2026-47')
  assert.equal(week?.monday, '2026-11-16')
  assert.equal(week?.sunday, '2026-11-22')
  assert.equal(weekAt(at('2026-11-19T10:00:00Z')).id, '2026-47')
  assert.equal(weekAt(at('2026-11-16T00:00:00+01:00')).id, '2026-47')
  assert.equal(weekAt(at('2026-11-15T23:59:59+01:00')).id, '2026-46')
})

test('a week begins and ends at midnight in Oslo, so no moment is in two weeks or none', () => {
  const week = parseWeek('2026-47')
  assert.equal(week?.start, at('2026-11-15T23:00:00Z') / 1000)
  assert.equal(week?.end, at('2026-11-22T23:00:00Z') / 1000)
  assert.equal(weekAt((week?.start ?? 0) * 1000 - 1).id, '2026-46')
  assert.equal(weekAt((week?.end ?? 0) * 1000).id, '2026-48')
})

test('the week summer time begins is an hour short and the one it ends an hour long', () => {
  const hours = (id: string) => {
    const week = parseWeek(id)
    return week === null ? 0 : (week.end - week.start) / 3600
  }
  assert.equal(hours('2026-13'), 167)
  assert.equal(hours('2026-43'), 169)
  assert.equal(hours('2026-47'), 168)
})

test('the weeks around New Year follow ISO: 1 January 2027 is in week 53 of 2026, and week 53 is only in a year that has one', () => {
  assert.equal(weekAt(at('2027-01-01T12:00:00Z')).id, '2026-53')
  assert.equal(weekAt(at('2021-01-01T12:00:00Z')).id, '2020-53')
  assert.equal(weekAt(at('2027-01-04T12:00:00Z')).id, '2027-01')
  assert.equal(weekAt(at('2025-12-29T12:00:00Z')).id, '2026-01')
  assert.notEqual(parseWeek('2026-53'), null)
  assert.equal(parseWeek('2025-53'), null)
  for (const bad of ['2026-00', '2026-54', '26-47', '2026-4', 'nonsense', '']) assert.equal(parseWeek(bad), null, bad)
})
