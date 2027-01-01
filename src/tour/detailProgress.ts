// Local progress only. The original walkthrough keeps its own scroll span.
export const stops = [0, .674, .808, .978] as const
export const steps = ['Finishes', 'Water supply', 'Drainage', 'Connected home'] as const

export function detailStep(t: number) {
  if (t < .602) return 0
  if (t < .749) return 1
  return t < .905 ? 2 : 3
}

// Each new finish holds until the visitor scrolls back or takes control.
export function finishDemo(t: number) {
  const order = [1, 0, 2, 3, 4, 5]
  const choices = [0, 0, 0, 0, 0, 0]
  const examples = [1, 1, 1, 2, 1, 1]
  let active = order[0]
  for (const [i, material] of order.entries()) {
    if (t >= .044 + .088*i) {
      active = material
      choices[material] = examples[material]
    }
  }
  return {active, choices}
}
