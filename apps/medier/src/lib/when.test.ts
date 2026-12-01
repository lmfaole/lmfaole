// The times the pages print: in Oslo whatever the build machine's zone, on the 24-hour clock, and nothing for a time that is not one.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { shortWhen, when } from './when.ts'

test('a time is the day, the month, the year and the clock in Oslo, winter and summer', () => {
  assert.equal(when('2026-11-19T13:05:00Z'), '19. nov. 2026, 14:05')
  assert.equal(when('2026-07-01T13:05:00Z'), '1. juli 2026, 15:05')
})

test('a time that cannot be read is no text, not «Invalid Date»', () => {
  assert.equal(when(''), '')
  assert.equal(when('ikke en tid'), '')
})

test('the short form leaves out the year, and midnight is 00, not 24', () => {
  assert.equal(shortWhen('2026-11-09T11:39:00Z'), '9. nov., 12:39')
  assert.equal(shortWhen('2026-11-08T23:05:00Z'), '9. nov., 00:05')
})
