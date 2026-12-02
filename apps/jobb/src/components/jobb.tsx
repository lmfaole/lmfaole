// `/jobb/`: one year of what the owner opened on GitHub, newest first, each row a link out to the pull request or issue, and the way to the years beside it.
// A year with nothing is said once (`EmptyState`), never a timeline of nothing. Rendered on the server, no script.
import { EmptyState } from '@lmfaole/designsystem/components/empty-state'
import { PageHeader } from '@lmfaole/designsystem/components/page-header'
import { PageSection } from '@lmfaole/designsystem/components/page-section'
import { Pager } from '@lmfaole/designsystem/components/pager'
import { Timeline } from '@lmfaole/designsystem/components/timeline'

import type { GithubItem } from '../lib/stored'
import { streamOf, yearHref, yearsBeside } from '../lib/stream'

const count = new Intl.NumberFormat('nb-NO')

/** «1 bidrag», «12 bidrag»: the word is the same in the singular and the plural. */
const contributions = (items: number): string => `${count.format(items)} bidrag`

export function Jobb({
  title,
  description,
  year,
  items,
  now,
  base,
}: {
  title: string
  description: string
  year: number
  items: GithubItem[]
  now: Date
  base: string
}) {
  const beside = yearsBeside(year, now)
  return (
    <>
      <PageHeader title={title} description={description} />
      <PageSection id={`aar-${year}`} title={items.length === 0 ? String(year) : `${year} · ${contributions(items.length)}`} icon="calendar">
        {items.length === 0 ? (
          <EmptyState reason="nothing-yet" what="bidrag" description={`Pull requests og issues fra ${year} dukker opp her når de er hentet fra GitHub.`} />
        ) : (
          <Timeline label={`Bidrag på GitHub i ${year}`} events={streamOf(items)} now={now.toISOString()} />
        )}
      </PageSection>
      <Pager
        previous={beside.newer === null ? undefined : { href: yearHref(base, beside.newer, now), label: `Nyere: ${beside.newer}` }}
        next={beside.older === null ? undefined : { href: yearHref(base, beside.older, now), label: `Eldre: ${beside.older}` }}
      />
    </>
  )
}
