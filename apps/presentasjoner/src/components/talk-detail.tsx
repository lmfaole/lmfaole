import { DetailLayout } from '@lmfaole/designsystem/components/detail-layout'
import { LinkButton } from '@lmfaole/designsystem/components/link-button'
import type { ReactNode } from 'react'

import type { Deck } from '../lib/deck'
import { talkFacts } from '../lib/facts'

/**
 * The body of a talk's page: the outline (`children`), and beside it the downloads and the facts. The three are equal ways to the same
 * talk, so each is the same quiet `LinkButton`, and the labels are short: the rail is 16–20rem wide and they stand under each other in it.
 * Watching it as a slideshow here rather than keeping a file is the last of them, and the only one that is not a download: its icon says so.
 */
export function TalkDetail({
  deck,
  downloads,
  view,
  children,
}: {
  deck: Deck
  /** Each format, as `talkDownloads` has it. */ downloads: readonly { label: string; href: string }[]
  /** The same HTML, read in the browser, as `talkView` has it. */ view: { label: string; href: string }
  children: ReactNode
}) {
  return (
    <DetailLayout
      actions={[
        ...downloads.map(({ label, href }) => (
          <LinkButton key={href} href={href} icon="download">
            {label}
          </LinkButton>
        )),
        <LinkButton key={view.href} href={view.href} icon="view">
          {view.label}
        </LinkButton>,
      ]}
      facts={talkFacts(deck)}
    >
      {children}
    </DetailLayout>
  )
}
