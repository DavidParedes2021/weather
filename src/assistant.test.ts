import { describe, expect, it } from 'vitest'
import { getAdvice, type AdviceInput } from './assistant.ts'

const MILD = {
  temperatureC: 21,
  humidityPercent: 50,
  windSpeedKmh: 10,
  uvIndex: 2,
  precipitationProbabilityPercent: 0,
}

const HEAT = 'Extreme heat: drink water and stay in the shade.'
const FREEZING = 'Freezing temperatures: watch for ice and keep warm.'
const WIND = 'Strong wind: take care outside and secure loose items.'
const UV = 'High UV: use sunscreen, a hat and sunglasses.'
const RAIN = 'Rain likely: take an umbrella or waterproof.'
const SNOW = 'Snow or freezing rain likely: take care on slippery ground.'

describe('getAdvice comfort score', () => {
  it.each([
    [21, 50, 10, 2, 0, 100, 'Good'],
    [18, 60, 15, 2, 0, 100, 'Good'],
    [24, 60, 15, 2, 0, 100, 'Good'],
    [21, 50, 45, 0, 0, 70, 'Good'],
    [21, 50, 46, 0, 0, 69, 'Fair'],
    [10, 80, 20, 1, 30, 41, 'Fair'],
    [3, 50, 10, 0, 0, 40, 'Fair'],
    [3, 62, 10, 0, 0, 39, 'Poor'],
    [35, 40, 10, 9, 0, 17, 'Poor'],
    [-30, 50, 10, 0, 0, 0, 'Poor'],
  ])(
    'scores %d °C, %d%% humidity, %d km/h, UV %d, %d%% precipitation as %d %s',
    (temperatureC, humidityPercent, windSpeedKmh, uvIndex, precipitationProbabilityPercent, score, label) => {
      expect(
        getAdvice({ temperatureC, humidityPercent, windSpeedKmh, uvIndex, precipitationProbabilityPercent }).comfort,
      ).toEqual({ score, label, level: label.toLowerCase() })
    },
  )

  it.each<[keyof AdviceInput, number, number]>([
    ['temperatureC', -0.5, -40],
    ['temperatureC', 0.5, 55],
    ['humidityPercent', 0.5, 100],
    ['windSpeedKmh', 0.5, 150],
    ['uvIndex', 0.1, 15],
    ['precipitationProbabilityPercent', 0.5, 100],
  ])('never raises the score as %s moves by %d to %d', (key, step, end) => {
    const start = MILD[key]
    const scores = Array.from(
      { length: Math.round((end - start) / step) + 1 },
      (_, i) => getAdvice({ ...MILD, [key]: Math.min(start + i * step, Math.max(start, end)) }).comfort!.score,
    )
    expect(scores[0]).toBe(100)
    expect(scores.at(-1)).toBeLessThan(100)
    scores.slice(1).forEach((score, i) => expect(score).toBeLessThanOrEqual(scores[i]))
  })

  it.each<[keyof AdviceInput, number | undefined]>([
    ['temperatureC', undefined],
    ['temperatureC', Number.NaN],
    ['humidityPercent', undefined],
    ['humidityPercent', -1],
    ['humidityPercent', 101],
    ['windSpeedKmh', undefined],
    ['windSpeedKmh', -1],
    ['windSpeedKmh', Number.POSITIVE_INFINITY],
    ['uvIndex', undefined],
    ['uvIndex', -1],
    ['precipitationProbabilityPercent', undefined],
    ['precipitationProbabilityPercent', -1],
    ['precipitationProbabilityPercent', 101],
  ])('has no score when %s is %s', (key, value) => {
    expect(getAdvice({ ...MILD, [key]: value }).comfort).toBeUndefined()
  })
})

describe('getAdvice clothing', () => {
  it.each([
    [4.9, 'Warm coat, hat and gloves', 'Warm waterproof coat, hat and gloves'],
    [5, 'Warm jacket', 'Rain jacket over a warm layer'],
    [11.9, 'Warm jacket', 'Rain jacket over a warm layer'],
    [12, 'Light layers', 'Light rain jacket'],
    [19.9, 'Light layers', 'Light rain jacket'],
    [20, 'Light, breathable clothing', 'Light rain jacket'],
  ])('at %d °C suggests "%s", or "%s" when rain is likely', (temperatureC, otherwise, rainLikely) => {
    const clothing = (precipitationProbabilityPercent?: number) =>
      getAdvice({ ...MILD, temperatureC, precipitationProbabilityPercent }).clothing
    expect(clothing(49)).toBe(otherwise)
    expect(clothing(undefined)).toBe(otherwise)
    expect(clothing(50)).toBe(rainLikely)
  })

  it('makes no suggestion without a usable temperature', () => {
    expect(getAdvice({ ...MILD, temperatureC: Number.NaN }).clothing).toBeUndefined()
  })
})

describe('getAdvice safety tips', () => {
  it.each<[AdviceInput, string[]]>([
    [{}, []],
    [{ temperatureC: 34.9 }, []],
    [{ temperatureC: 35 }, [HEAT]],
    [{ temperatureC: 0.1 }, []],
    [{ temperatureC: 0 }, [FREEZING]],
    [{ windSpeedKmh: 39.9 }, []],
    [{ windSpeedKmh: 40 }, [WIND]],
    [{ uvIndex: 5.9 }, []],
    [{ uvIndex: 6 }, [UV]],
    [{ precipitationProbabilityPercent: 49 }, []],
    [{ precipitationProbabilityPercent: 50 }, [RAIN]],
    [{ temperatureC: 0.1, precipitationProbabilityPercent: 50 }, [RAIN]],
    [{ temperatureC: 0, precipitationProbabilityPercent: 49 }, [FREEZING]],
    [{ temperatureC: 0, precipitationProbabilityPercent: 50 }, [FREEZING, SNOW]],
  ])('gives the tips due when mild weather changes to %o', (change, tips) => {
    expect(getAdvice({ ...MILD, ...change }).tips).toEqual(tips)
  })

  it('gives every tip that is due, in order', () => {
    const windy = { windSpeedKmh: 60, uvIndex: 8, precipitationProbabilityPercent: 90 }
    expect(getAdvice({ ...MILD, ...windy, temperatureC: 36 }).tips).toEqual([HEAT, WIND, UV, RAIN])
    expect(getAdvice({ ...MILD, ...windy, temperatureC: -5 }).tips).toEqual([FREEZING, WIND, UV, SNOW])
  })

  it.each<[keyof AdviceInput, string[]]>([
    ['temperatureC', [WIND, UV]],
    ['humidityPercent', [HEAT, WIND, UV, RAIN]],
    ['windSpeedKmh', [HEAT, UV, RAIN]],
    ['uvIndex', [HEAT, WIND, RAIN]],
    ['precipitationProbabilityPercent', [HEAT, WIND, UV]],
  ])('gives only the tips it still can when %s is missing', (key, tips) => {
    const severe = {
      temperatureC: 36,
      humidityPercent: 50,
      windSpeedKmh: 60,
      uvIndex: 8,
      precipitationProbabilityPercent: 90,
    }
    expect(getAdvice({ ...severe, [key]: undefined }).tips).toEqual(tips)
  })
})
