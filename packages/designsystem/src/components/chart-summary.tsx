import { Text } from "./text"

/** The text that says what a chart shows, under it and visible to everyone: type, range, trend and extremes. `summariseSeries` writes one when nobody has. */
export function ChartSummary({ text }: { /** The sentence that says what the chart shows: its type, range, trend and extremes. */ text: string }) {
  return (
    <Text role="quiet">
      {text}
    </Text>
  )
}
