import { describe, expect, it } from 'vitest'
import { getCondition } from './conditions.ts'

describe('getCondition', () => {
  it.each([
    [0, 'Clear'],
    [1, 'Partly cloudy'],
    [2, 'Partly cloudy'],
    [3, 'Cloudy'],
    [45, 'Foggy'],
    [48, 'Foggy'],
    [51, 'Rainy'],
    [61, 'Rainy'],
    [67, 'Rainy'],
    [80, 'Rainy'],
    [82, 'Rainy'],
    [71, 'Snowy'],
    [77, 'Snowy'],
    [85, 'Snowy'],
    [86, 'Snowy'],
    [95, 'Thunderstorm'],
    [99, 'Thunderstorm'],
  ])('maps code %i to %s', (code, label) => {
    const condition = getCondition(code)
    expect(condition?.label).toBe(label)
    expect(condition?.emoji).toBeTruthy()
  })

  it('gives each group its own emoji', () => {
    const emoji = [0, 1, 3, 45, 61, 71, 95].map((code) => getCondition(code)?.emoji)
    expect(new Set(emoji).size).toBe(7)
  })

  it.each([undefined, Number.NaN, Number.POSITIVE_INFINITY, 2.5, 4, 68, 70, 78, 83, 90, 100, -1])(
    'returns undefined for %s',
    (code) => {
      expect(getCondition(code)).toBeUndefined()
    },
  )
})
