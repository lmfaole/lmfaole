import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { Deck, Slide } from './deck.ts'
import { talkFacts } from './facts.ts'

const slide = (n: number, hidden = false): Slide => ({ n, layout: 'Tittel og innhold', title: null, ...(hidden ? { hidden } : {}) })

test('a talk’s facts: where, when, how long, and its slides shown and in reserve, empty where it says nothing', () => {
  const deck: Deck = { title: 'T', file: 't.pptx', aspect: '16:9', event: 'Frempa', date: '2026-11-27', slides: [slide(1), slide(2), slide(3, true)] }
  const facts = new Map(talkFacts(deck))
  assert.equal(facts.get('Arrangement'), 'Frempa')
  assert.equal(facts.get('Dato'), '27. november 2026')
  assert.equal(facts.get('Varighet'), '')
  assert.equal(facts.get('Slides'), '2')
  assert.equal(facts.get('Reserveslides'), '1')
  assert.equal(new Map(talkFacts({ ...deck, slides: [slide(1)] })).get('Reserveslides'), '')
})
