import { formatChartValue } from "./chart-format.ts"

export interface SummaryDatum {
  label: string
  value: number
}

export interface SummaryOptions {
  /** The kind of chart, as it is called: «Søylediagram», «Områdediagram», «Rangering». */
  kind: string
  /** What a value counts, with its unit: «Avspillinger», «Temperatur (°C)». */
  valueLabel: string
  /** How a category reads, as on the axis. */
  formatLabel?: (label: string) => string
  /** The data runs in order (time): then the summary says how it moved. Off for categories, where it says which is highest and lowest. */
  ordered?: boolean
}

/** Below this share of the range, a change is «omtrent uendret». */
const FLAT = 0.02

/**
 * A short text for a chart, in Norwegian: its kind, what it counts, how many values, the highest and the lowest, and, for data in order, how
 * it moved from the first to the last. It does not repeat the title or list every point (the table does that). Nothing for no data. An author
 * can write a better one; this is what a chart says when nobody has (W3C WAI, complex images: a short description and the data).
 */
export function summariseSeries(
  data: readonly SummaryDatum[],
  { kind, valueLabel, formatLabel = (label) => label, ordered = false }: SummaryOptions,
): string | null {
  const first = data[0]
  const last = data.at(-1)
  if (first === undefined || last === undefined) return null
  if (data.length === 1) return `${kind}. ${valueLabel}, én verdi. ${formatLabel(first.label)}: ${formatChartValue(first.value)}.`
  const { max, min } = extremes(data, first)
  const spread =
    max.value === min.value
      ? `Alle er ${formatChartValue(max.value)}.`
      : `Høyest ${formatLabel(max.label)} (${formatChartValue(max.value)}), lavest ${formatLabel(min.label)} (${formatChartValue(min.value)}).`
  const parts = [`${kind}. ${valueLabel}, ${data.length} verdier.`, spread]
  if (ordered) parts.push(trendWords({ from: first.value, to: last.value, range: max.value - min.value }))
  return parts.join(" ")
}

/** The first of the highest and the first of the lowest of the data. */
function extremes<T extends { value: number }>(data: readonly T[], first: T): { max: T; min: T } {
  let max = first
  let min = first
  for (const datum of data) {
    if (datum.value > max.value) max = datum
    if (datum.value < min.value) min = datum
  }
  return { max, min }
}

/** How data in order moved from the first value to the last: «Omtrent uendret.» for a change within `FLAT` of the range. */
function trendWords({ from, to, range }: { from: number; to: number; range: number }): string {
  const change = to - from
  if (range === 0 || Math.abs(change) <= range * FLAT) return "Omtrent uendret."
  return `${change > 0 ? "Økte" : "Falt"} fra ${formatChartValue(from)} til ${formatChartValue(to)}.`
}
