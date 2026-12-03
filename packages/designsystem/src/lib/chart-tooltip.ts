import type { ChartTooltipOptions } from "@tanstack/charts"
import { tooltip } from "@tanstack/charts/tooltip"

import { formatChartValue } from "./chart-format"
import type { ChartDatum } from "./vocabulary"

/**
 * The tooltip every chart here shares: the category as its title and one row
 * naming the value, e.g. "1990s" over "Plays 12". Without it the rows are the
 * channel names, `x` and `y`.
 */
export function datumTooltip(valueLabel: string, formatLabel: (label: string) => string = (label) => label) {
  const content: ChartTooltipOptions<ChartDatum>["content"] = (points) => {
    const datum = points[0]?.datum
    if (datum === undefined) return { rows: [] }
    return { title: formatLabel(datum.label), rows: [{ label: valueLabel, value: formatChartValue(datum.value) }] }
  }
  return { use: tooltip, content }
}
