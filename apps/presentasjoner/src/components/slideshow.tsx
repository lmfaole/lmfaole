import { Markdown } from '@lmfaole/designsystem/components/markdown'
import { Inline, Stack } from '@lmfaole/designsystem/components/layout'
import { Text, TextLink } from '@lmfaole/designsystem/components/text'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { slideCharts } from '../lib/chart'
import { slidePictureFiles } from '../lib/content'
import { boxText, isCredit, notesMarkdown, type Paragraph, slideTitle, splitSlides, type Slide, type Talk } from '../lib/deck'
import type { ShowLayout, ShowSlide } from '../lib/slideshow'
import { SlideText } from './slide-item'
import { charts } from './charts'

/** The template's layouts by how their names begin, in the order they are tried; a function where the name says more (beige, or right). */
const TEMPLATE_LAYOUTS: readonly (readonly [string, (name: string) => ShowLayout])[] = [
  ['forside', () => 'cover'],
  ['siste side', () => 'closing'],
  ['skilleark', (name) => (name.includes('beige') ? 'section-light' : 'section-dark')],
  ['bilde i kant', () => 'picture-edge'],
  ['bilde', (name) => (name.includes('(høyre)') ? 'picture-right' : 'picture-left')],
]

/** Whether a slide has text alone: no pictures, no text boxes, no links. */
const isPlain = (slide: Slide): boolean => [slide.pictures, slide.textboxes, slide.links].every((items) => (items ?? []).length === 0)

/** The layout of a slide that is none of the template's own: the charts (one with its takeaway, two across), else for the text alone three steps, a single statement, or a list. */
function contentLayout(slide: Slide): ShowLayout {
  const charted = slideCharts(slide)
  if (charted.length > 1) return 'charts-two'
  if (charted.length === 1) return 'chart'
  const body = paragraphsOf(slide, '25')
  const plain = isPlain(slide)
  if (plain && body.length === 3) return 'steps'
  if (plain && body.length === 1) return 'quote'
  if (body.length > 0) return 'list'
  return 'content'
}

/**
 * The fixed layout a slide has in the show, chosen from what is on it: the template's layout for a cover, a closing, a divider and a picture next to its text;
 * else the charts (one with its takeaway, two across), and for the text alone three steps, a single statement, or a list.
 */
export function showLayout(slide: Slide): ShowLayout {
  const name = slide.layout.toLowerCase()
  const template = TEMPLATE_LAYOUTS.find(([start]) => name.startsWith(start))
  return template === undefined ? contentLayout(slide) : template[1](name)
}

const paragraphsOf = (slide: Slide, placeholder: string) => (slide.text ?? {})[placeholder] ?? []

const hasText = (paragraphs: readonly Paragraph[]): boolean => boxText(paragraphs) !== ''

/** The three steps of a `steps` slide, each its first line. */
function steps(slide: Slide): ReactNode {
  return (
    <ol className="show-steps">
      {paragraphsOf(slide, '25').map((paragraph, index) => (
        <li key={index}>{typeof paragraph === 'string' ? paragraph : paragraph[0]}</li>
      ))}
    </ol>
  )
}

/** The text of a slide, its media said in words, and its links. */
function bodyOf(slide: Slide, texts: readonly (readonly Paragraph[])[]): ReactNode {
  const links = slide.links ?? []
  return (
    <Stack>
      {texts.filter(hasText).map((paragraphs, index) => (
        <SlideText key={index} paragraphs={paragraphs} />
      ))}
      {(slide.media ?? []).map((item) => (
        <Text key={item.file} role="quiet">{`${item.kind === 'video' ? 'Video' : 'Lyd'}: ${item.alt}`}</Text>
      ))}
      {links.length === 0 ? null : (
        <Inline
          label={`Lenker på slide ${slide.n}`}
          items={links.map((link) => (
            <TextLink key={link.url} href={link.url} external>
              {link.text}
            </TextLink>
          ))}
        />
      )}
    </Stack>
  )
}

/** The figures beside the text (charts and pictures), as markup; none where there are none. */
function sideOf(slug: string, slide: Slide): string {
  const chartElement = charts(slide)
  const figures = [
    ...(chartElement === undefined ? [] : [<div key="charts">{chartElement}</div>]),
    ...slidePictureFiles(slug, slide).map((picture) => <img key={picture.src} src={picture.src} alt={picture.alt} />),
  ]
  return figures.length === 0 ? '' : renderToStaticMarkup(<Stack>{figures}</Stack>)
}

/** The foot (the source and the credits), as markup; none where it has nothing. */
function footOf(slide: Slide): string {
  const foot = [paragraphsOf(slide, '27'), ...(slide.textboxes ?? []).filter(isCredit)].filter(hasText)
  if (foot.length === 0) return ''
  return renderToStaticMarkup(
    <Stack gap="tight">
      {foot.map((paragraphs, index) => (
        <Text key={index} role="note">
          {boxText(paragraphs)}
        </Text>
      ))}
    </Stack>,
  )
}

/** The text of a slide, in the placeholders its layout keeps it in: a cover's lines in 14 and 20, else the body in 25 or 26 and the text boxes that are no credit. */
function bodyTextsOf(slide: Slide, layout: ShowLayout): (readonly Paragraph[])[] {
  if (layout === 'cover' || layout === 'closing') return [paragraphsOf(slide, '14'), paragraphsOf(slide, '20')]
  return [paragraphsOf(slide, '25'), paragraphsOf(slide, '26'), ...(slide.textboxes ?? []).filter((box) => !isCredit(box))]
}

/** The slide as it is shown, in the parts its layout has places for: a kicker over the title, the text, the figures (charts and pictures) beside it, and the foot with the source and the credits. */
function slideParts({ slug, slide }: { slug: string; slide: Slide }, layout: ShowLayout): Pick<ShowSlide, 'kicker' | 'body' | 'side' | 'foot'> {
  // The Fremtind layouts keep the kicker in placeholder 28, the body in 25 or 26, the source in 27 and the lines of the cover in 14 and 20.
  const bodyTexts = bodyTextsOf(slide, layout)
  const empty = !bodyTexts.some(hasText) && (slide.media ?? []).length === 0 && (slide.links ?? []).length === 0
  const body = layout === 'steps' ? steps(slide) : bodyOf(slide, bodyTexts)
  return {
    kicker: boxText(paragraphsOf(slide, '28')),
    body: empty ? '' : renderToStaticMarkup(body),
    side: sideOf(slug, slide),
    foot: footOf(slide),
  }
}

/** The talk's slides for the slideshow: those shown in the talk, then the reserve ones, each as markup from the page's own components. */
export function showSlides({ slug, deck }: Talk): ShowSlide[] {
  const { shown, reserve } = splitSlides(deck.slides)
  const make = (slide: Slide, isReserve: boolean): ShowSlide => ({
    n: slide.n,
    title: slideTitle(slide),
    reserve: isReserve,
    layout: showLayout(slide),
    ...slideParts({ slug, slide }, showLayout(slide)),
    notes:
      slide.notes === undefined || notesMarkdown(slide.notes) === ''
        ? ''
        : renderToStaticMarkup(<Markdown source={notesMarkdown(slide.notes)} size="sm" from="h4" />),
  })
  return [...shown.map((slide) => make(slide, false)), ...reserve.map((slide) => make(slide, true))]
}
