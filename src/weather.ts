export type TemperatureResult =
  | { status: 'found'; place: string; country?: string; temperatureC: number; windSpeedKmh?: number }
  | { status: 'not-found' }
  | { status: 'error' }

interface GeocodingResponse {
  results?: { name: string; country?: string; latitude: number; longitude: number }[]
}

interface ForecastResponse {
  current?: { temperature_2m?: unknown; wind_speed_10m?: unknown }
}

export async function getCurrentTemperature(city: string): Promise<TemperatureResult> {
  try {
    const geoParams = new URLSearchParams({ name: city, count: '1', language: 'en', format: 'json' })
    const geoResponse = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${geoParams}`)
    if (!geoResponse.ok) return { status: 'error' }
    const geo = (await geoResponse.json()) as GeocodingResponse
    const match = geo.results?.[0]
    if (!match) return { status: 'not-found' }

    const forecastParams = new URLSearchParams({
      latitude: String(match.latitude),
      longitude: String(match.longitude),
      current: 'temperature_2m,wind_speed_10m',
    })
    const forecastResponse = await fetch(`https://api.open-meteo.com/v1/forecast?${forecastParams}`)
    if (!forecastResponse.ok) return { status: 'error' }
    const forecast = (await forecastResponse.json()) as ForecastResponse
    const temperatureC = forecast.current?.temperature_2m
    if (typeof temperatureC !== 'number' || !Number.isFinite(temperatureC)) return { status: 'error' }

    const windSpeedKmh = forecast.current?.wind_speed_10m
    if (typeof windSpeedKmh !== 'number' || !Number.isFinite(windSpeedKmh)) {
      return { status: 'found', place: match.name, country: match.country, temperatureC }
    }

    return { status: 'found', place: match.name, country: match.country, temperatureC, windSpeedKmh }
  } catch {
    return { status: 'error' }
  }
}

export function formatResultParts(result: Extract<TemperatureResult, { status: 'found' }>): {
  place: string
  temperature: string
  wind: string
} {
  const place = result.country ? `${result.place}, ${result.country}` : result.place
  const temperature = `${Math.round(result.temperatureC * 10) / 10}°C`
  const wind = result.windSpeedKmh === undefined ? 'Wind: –' : `Wind: ${Math.round(result.windSpeedKmh)} km/h`
  return { place, temperature, wind }
}

export function formatResult(result: Extract<TemperatureResult, { status: 'found' }>): string {
  const { place, temperature, wind } = formatResultParts(result)
  return `${place}: ${temperature} · ${wind}`
}
