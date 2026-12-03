import type { DetailFact } from '@lmfaole/designsystem/components/detail-layout'
import { formatDuration } from '@lmfaole/designsystem/lib/timeline'

import { formatDate, splitSlides, type Deck } from './deck.ts'

/** The facts of a talk, term by term: where and when it is held, how long it is, and its slides. */
export function talkFacts(deck: Deck): DetailFact[] {
  const { shown, reserve } = splitSlides(deck.slides)
  return [
    ['Arrangement', deck.event ?? ''],
    ['Dato', deck.date === undefined ? '' : formatDate(deck.date)],
    ['Varighet', deck.duration === undefined ? '' : formatDuration(deck.duration * 60_000)],
    ['Slides', String(shown.length)],
    ['Reserveslides', reserve.length === 0 ? '' : String(reserve.length)],
  ]
}
