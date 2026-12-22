export type ComfortLevel = 'good' | 'fair' | 'poor'

export interface Comfort {
  score: number
  level: ComfortLevel
  label: string
}

export interface AdviceInput {
  temperatureC?: number
  humidityPercent?: number
  windSpeedKmh?: number
  uvIndex?: number
  precipitationProbabilityPercent?: number
}

export interface Advice {
  comfort?: Comfort
  // Absent only when the temperature is unusable.
  clothing?: string
  tips: string[]
}

const RAIN_LIKELY_PERCENT = 50

function usable(value: number | undefined, min: number, max: number): number | undefined {
  return value !== undefined && Number.isFinite(value) && value >= min && value <= max ? value : undefined
}

function above(value: number, limit: number): number {
  return Math.max(0, value - limit)
}

function getLevel(score: number): Pick<Comfort, 'level' | 'label'> {
  if (score >= 70) return { level: 'good', label: 'Good' }
  if (score >= 40) return { level: 'fair', label: 'Fair' }
  return { level: 'poor', label: 'Poor' }
}

// The score starts at 100 and loses 4 per °C below 18 or 5 per °C above 24, 0.5 per point of humidity above 60%,
// 1 per km/h of wind above 15, 4 per UV point above 2, and 0.4 per point of precipitation probability.
function getComfort(
  temperature: number | undefined,
  humidity: number | undefined,
  wind: number | undefined,
  uv: number | undefined,
  precipitation: number | undefined,
): Comfort | undefined {
  if (
    temperature === undefined ||
    humidity === undefined ||
    wind === undefined ||
    uv === undefined ||
    precipitation === undefined
  ) {
    return undefined
  }
  const penalty =
    4 * above(18, temperature) +
    5 * above(temperature, 24) +
    0.5 * above(humidity, 60) +
    above(wind, 15) +
    4 * above(uv, 2) +
    0.4 * precipitation
  const score = Math.round(Math.min(100, Math.max(0, 100 - penalty)))
  return { score, ...getLevel(score) }
}

function getClothing(temperature: number, rainLikely: boolean): string {
  if (temperature < 5) return rainLikely ? 'Warm waterproof coat, hat and gloves' : 'Warm coat, hat and gloves'
  if (temperature < 12) return rainLikely ? 'Rain jacket over a warm layer' : 'Warm jacket'
  if (rainLikely) return 'Light rain jacket'
  return temperature < 20 ? 'Light layers' : 'Light, breathable clothing'
}

export function getAdvice(input: AdviceInput): Advice {
  const temperature = usable(input.temperatureC, -Infinity, Infinity)
  const humidity = usable(input.humidityPercent, 0, 100)
  const wind = usable(input.windSpeedKmh, 0, Infinity)
  const uv = usable(input.uvIndex, 0, Infinity)
  const precipitation = usable(input.precipitationProbabilityPercent, 0, 100)
  const rainLikely = precipitation !== undefined && precipitation >= RAIN_LIKELY_PERCENT

  const tips: string[] = []
  if (temperature !== undefined && temperature >= 35) tips.push('Extreme heat: drink water and stay in the shade.')
  if (temperature !== undefined && temperature <= 0) tips.push('Freezing temperatures: watch for ice and keep warm.')
  if (wind !== undefined && wind >= 40) tips.push('Strong wind: take care outside and secure loose items.')
  if (uv !== undefined && uv >= 6) tips.push('High UV: use sunscreen, a hat and sunglasses.')
  if (rainLikely && temperature !== undefined) {
    tips.push(
      temperature > 0
        ? 'Rain likely: take an umbrella or waterproof.'
        : 'Snow or freezing rain likely: take care on slippery ground.',
    )
  }

  return {
    comfort: getComfort(temperature, humidity, wind, uv, precipitation),
    clothing: temperature === undefined ? undefined : getClothing(temperature, rainLikely),
    tips,
  }
}
