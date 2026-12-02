import { SourceList, type Source } from "../internal/source-list"
import { SettingsSection } from "../internal/settings-section"

export type { Source }

/*
 * The part of «Innstillinger» every app has, with the same words in every app: where the data comes from.
 */

/**
 * «Kilder»: where the app's data comes from, said once, last on the overview rather than on every page that uses it. Each source with
 * its mark, its name linking to it, what the app gets from it, and the credit its terms ask for.
 */
export function SourcesSettings({
  sources,
}: {
  /** Where the data comes from, in the order shown: each with its mark, its link, what it gives and its credit. */
  sources: readonly Source[]
}) {
  return (
    <SettingsSection id="kilder" title="Kilder" description="Hvor dataene kommer fra, hva hver kilde gir, og det kildene ber oss si.">
      <SourceList sources={sources} />
    </SettingsSection>
  )
}
