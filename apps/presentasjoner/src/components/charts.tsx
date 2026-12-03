import { slideCharts } from '../lib/chart'
import type { Slide } from '../lib/deck'
import { SlideCharts } from './slide-charts'

/** The slide's charts, drawn where they stand and read as they are: the file has no script, so there is nothing to hydrate them with. */
export const charts = (slide: Slide) => {
  const plans = slideCharts(slide)
  return plans.length === 0 ? undefined : <SlideCharts plans={plans} />
}
