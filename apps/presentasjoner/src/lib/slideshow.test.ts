import assert from 'node:assert/strict'
import { test } from 'node:test'

import { slideshowDocument, type ShowSlide } from './slideshow.ts'

const slides: ShowSlide[] = [
  {
    n: 1,
    title: 'Gamle <UU>-feil',
    reserve: false,
    layout: 'content',
    kicker: 'Linje',
    body: '<p>Tekst</p>',
    side: '<svg></svg>',
    foot: '<p>Kilde</p>',
    notes: '',
  },
  { n: 2, title: 'Reserve', reserve: true, layout: 'section-dark', kicker: '', body: '', side: '', foot: '', notes: '<p>Notat</p>' },
]
const file = slideshowDocument({ title: 'Tale', description: 'Om "UU"', css: '.a{}', slides, backHref: '/presentasjoner/tale/' })

test('every slide is a section with its number, its title escaped and its body', () => {
  assert.match(file, /<section class="show-slide" id="slide-1" data-n="1" data-reserve="false"/u)
  assert.match(file, /<h2>Gamle &lt;UU&gt;-feil<\/h2>/u)
  assert.match(file, /<p>Tekst<\/p>/u)
})

test('a reserve slide says so, and has its notes; a slide without notes has no notes block', () => {
  assert.match(file, /data-reserve="true"[^>]*>.*<p class="show-kicker">Reserve<\/p>/su)
  assert.equal(file.match(/class="show-notes"/gu)?.length, 1)
})

test('the file is one: the stylesheet and the script inline, and a way back', () => {
  assert.match(file, /<style>\.a\{\}/u)
  assert.match(file, /<script>[\s\S]*ArrowRight[\s\S]*<\/script>/u)
  assert.match(file, /<a href="\/presentasjoner\/tale\/">Til oversikten<\/a>/u)
  assert.doesNotMatch(file, /<link|src="http/u)
  assert.match(file, /content="Om &quot;UU&quot;"/u)
})

test('the overview lists every slide as an anchor, and the move respects reduced motion', () => {
  assert.match(
    file,
    /<dialog class="show-overview" data-overlay="wide"[\s\S]*<a href="#1"><small>1<\/small><span>Gamle &lt;UU&gt;-feil<\/span><\/a>[\s\S]*<a href="#2"><small>R2<\/small>/u,
  )
  assert.match(file, /scroll-snap-type:x mandatory/u)
  assert.doesNotMatch(file, /view-transition/u)
  assert.match(file, /@supports selector\(::scroll-button\(\*\)\)[\s\S]*scroll-marker-group:after[\s\S]*::scroll-button\(right\)/u)
  assert.match(file, /prefers-reduced-motion:reduce/u)
})

test('the slide is a 16:9 stage that scales with the window, with a fixed place for every layout', () => {
  assert.match(file, /aspect-ratio:16\/9/u)
  assert.match(file, /html\.js\{font-size:max\(12px,calc\(min\(100vw,\(100dvh - 62px\)\*16\/9\)\/60\)\)\}/u)
  assert.match(
    file,
    /<div class="show-stage" data-layout="content"><p class="show-kicker">Linje<\/p><h2>[\s\S]*<div class="show-content"><p>Tekst<\/p><\/div><div class="show-side"><svg><\/svg><\/div><footer class="show-foot"><p>Kilde<\/p><\/footer><\/div><\/section>/u,
  )
  assert.match(file, /data-layout=steps[\s\S]*counter-increment:step/u)
  assert.doesNotMatch(file, /show-rise/u)
})
