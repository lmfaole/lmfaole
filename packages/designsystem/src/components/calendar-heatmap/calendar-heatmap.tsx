import { heatColour } from "../../lib/chart-colors"
import { formatChartValue } from "../../lib/chart-format"
import { summariseCalendar, type Unit, unitWord } from "../../lib/chart-summary-complex"
import { type CalendarDay, calendarWeeks, dayName, monthRows } from "../../lib/heatmap"
import { ChartEmpty } from "../chart-empty/chart-empty"
import { ChartSummary } from "../chart-summary/chart-summary"
import { ChartTable } from "../chart-table/chart-table"
import { HeatLegend } from "../internal/heat-legend"

interface CalendarHeatmapProps {
  /** One row per day with something to say, `YYYY-MM-DD`; a day with no row is drawn as nothing, a row with 0 as zero. */
  data: readonly CalendarDay[]
  /** Names the calendar and what it shows, for a screen reader: «Avspillinger per dag i 2025». */
  ariaLabel: string
  /** What a value counts: the plural alone («avspillinger»), or `{ one: "avspilling", many: "avspillinger" }` so a count of one reads right. */
  unit: Unit
  /** A text under the chart; `summariseCalendar` writes one by default. */
  summary?: string
}

const WEEKDAYS = ["man.", "", "ons.", "", "fre.", "", ""]
const CELL = 14

/**
 * A day-by-day calendar, one column a week (Monday first), for rhythm: which days, which weekdays, which stretches had anything. Four steps from
 * the quantiles of the busy days (one huge day does not flatten the rest), and every step is also in the cell's title and the table by month.
 * Plain HTML on the server, no script; a year is wider than a phone, so it scrolls inside its own box. Not for a total, a trend or a comparison: those
 * are columns and lines.
 */
export function CalendarHeatmap({ data: days, ariaLabel, unit, summary }: CalendarHeatmapProps) {
  const weeks = calendarWeeks(days)
  if (weeks.length === 0) return <ChartEmpty what="data" />
  const text = summary ?? summariseCalendar(days, unit)
  return (
    <div className="grid gap-3">
      <div
        className="focus-visible:ring-ring overflow-x-auto rounded-md focus-visible:ring-2 focus-visible:outline-none"
        tabIndex={0}
        role="region"
        aria-label={`${ariaLabel}, rull sideveis`}
      >
        <div role="img" aria-label={ariaLabel} className="grid w-max grid-cols-[auto_auto] gap-x-2 text-xs">
          <span />
          <div className="text-muted-foreground grid gap-0.75" style={{ gridTemplateColumns: `repeat(${weeks.length}, ${CELL / 16}rem)` }} aria-hidden>
            {weeks.map((week, index) => (
              <span key={index} className="overflow-visible whitespace-nowrap">
                {week.month}
              </span>
            ))}
          </div>
          <div className="text-muted-foreground grid grid-rows-7 gap-0.75 text-end" aria-hidden>
            {WEEKDAYS.map((name, index) => (
              <span key={index} className="leading-3.5">
                {name}
              </span>
            ))}
          </div>
          <div className="grid grid-flow-col grid-rows-7 gap-0.75" style={{ gridTemplateColumns: `repeat(${weeks.length}, ${CELL / 16}rem)` }} aria-hidden>
            {weeks.flatMap((week, weekIndex) =>
              week.days.map((cell, dayIndex) =>
                cell === null ? (
                  <span key={`${weekIndex}-${dayIndex}`} />
                ) : (
                  <span
                    key={cell.date}
                    title={`${dayName(cell.date)}: ${cell.value === null ? "ingen data" : `${formatChartValue(cell.value)} ${unitWord(cell.value, unit)}`}`}
                    className="border-border size-3.5 rounded-[0.1875rem] border"
                    style={{ background: heatColour(cell.level), forcedColorAdjust: "none" }}
                  />
                ),
              ),
            )}
          </div>
        </div>
      </div>
      <HeatLegend />
      {text === null ? null : <ChartSummary text={text} />}
      <ChartTable caption={ariaLabel} columns={["Måned", `Sum (${unitWord(2, unit)})`, "Dager med noe"]} rows={monthRows(days)} />
    </div>
  )
}
