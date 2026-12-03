import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import { type Month, monthAt, monthText, monthTitle, nextMonth, parseMonth, previousMonth } from './months.ts'

const at = (iso: string): number => Date.parse(iso)

/** The month of an id that is one. */
function monthOf(id: string): Month {
  const found = parseMonth(id)
  assert.ok(found !== null, id)
  return found
}

test('a month is a calendar month: an id is read back to the same month, and an id that is no month is nothing', () => {
  const month = parseMonth('2026-11')
  assert.equal(month?.first, '2026-11-01')
  assert.equal(month?.last, '2026-11-30')
  assert.equal(month?.days, 30)
  assert.equal(monthAt(at('2026-11-19T10:00:00Z')).id, '2026-11')
  for (const bad of ['2026-00', '2026-13', '26-11', '2026-1', 'nonsense', '']) assert.equal(parseMonth(bad), null, bad)
})

test('a month begins and ends at midnight in Oslo, so no moment is in two months or none, and the 1st just after midnight is in the new month', () => {
  const november = monthOf('2026-11')
  assert.equal(november.start, at('2026-10-31T23:00:00Z') / 1000)
  assert.equal(november.end, at('2026-11-30T23:00:00Z') / 1000)
  assert.equal(previousMonth(november).end, november.start)
  assert.equal(nextMonth(november).start, november.end)
  assert.equal(monthAt(at('2026-12-01T00:30:00+01:00')).id, '2026-12')
  assert.equal(monthAt(at('2026-11-30T23:59:59+01:00')).id, '2026-11')
})

test('the month summer time begins is a day short of an hour and the one it ends a day and an hour, and February has the days it has', () => {
  const hours = (id: string) => {
    const month = parseMonth(id)
    return month === null ? 0 : (month.end - month.start) / 3600
  }
  assert.equal(hours('2026-03'), 31 * 24 - 1)
  assert.equal(hours('2026-10'), 31 * 24 + 1)
  assert.equal(parseMonth('2026-02')?.days, 28)
  assert.equal(parseMonth('2028-02')?.days, 29)
})

test('December is followed by January of the next year, and January by December of the year before', () => {
  assert.equal(nextMonth(monthOf('2026-12')).id, '2027-01')
  assert.equal(previousMonth(monthOf('2027-01')).id, '2026-12')
})

test('a month is written as it is said, and its days as far as they go', () => {
  const november = monthOf('2026-11')
  assert.equal(monthText(november), 'november 2026')
  assert.equal(monthTitle(november), 'November 2026')
})
