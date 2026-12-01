// What a story imports from `storybook/test`, for the portal, which draws the stories and never runs their `play`: there only so the
// import resolves, and an error if anything calls it. Aliased in `integrations/catalogue.ts`.
const unused = (): never => {
  throw new Error('storybook/test is not run in the portal: a story’s play is Storybook’s')
}

export const expect = unused
export const userEvent = unused
export const within = unused
export const waitFor = unused
export const spyOn = unused
