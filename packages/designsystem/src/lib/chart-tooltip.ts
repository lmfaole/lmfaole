import type { ChartTooltipOptions } from "@tanstack/charts"
import { tooltip } from "@tanstack/charts/tooltip"

import { formatChartValue } from "./chart-format.ts"
import type { ChartDatum } from "./vocabulary.ts"

/** What the tooltip says of the datum under the pointer: its category as the title and one row naming the value; nothing without one. */
export function datumContent(
  datum: ChartDatum | undefined,
  { valueLabel, formatLabel }: { valueLabel: string; formatLabel: (label: string) => string },
): { title?: string; rows: { label: string; value: string }[] } {
  if (datum === undefined) return { rows: [] }
  return { title: formatLabel(datum.label), rows: [{ label: valueLabel, value: formatChartValue(datum.value) }] }
}

/**
 * The tooltip every chart here shares: the category as its title and one row
 * naming the value, e.g. "1990s" over "Plays 12". Without it the rows are the
 * channel names, `x` and `y`.
 */
export function datumTooltip(valueLabel: string, formatLabel: (label: string) => string = (label) => label) {
  const content: ChartTooltipOptions<ChartDatum>["content"] = (points) => datumContent(points[0]?.datum, { valueLabel, formatLabel })
  return { use: tooltip, content }
}
