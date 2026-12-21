import { formatTemperature, type TemperatureUnit } from './units.ts'

export type TemperatureResult =
  | { status: 'found'; place: string; country?: string; temperatureC: number; windSpeedKmh?: number; weatherCode?: number }
  | { status: 'not-found' }
  | { status: 'error' }

export interface PlaceSuggestion {
  name: string
  country?: string
  region?: string
  latitude: number
  longitude: number
  label: string
}

interface GeocodingResponse {
  results?: { name: string; country?: string; admin1?: string; latitude: number; longitude: number }[]
}

interface ForecastResponse {
  current?: { temperature_2m?: unknown; wind_speed_10m?: unknown; weather_code?: unknown }
}

const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search'

export async function suggestPlaces(query: string, signal?: AbortSignal): Promise<PlaceSuggestion[]> {
  try {
    const params = new URLSearchParams({ name: query, count: '5', language: 'en', format: 'json' })
    const response = await fetch(`${GEOCODING_URL}?${params}`, { signal })
    if (!response.ok) return []
    const geo = (await response.json()) as GeocodingResponse
    if (!Array.isArray(geo.results)) return []
    return geo.results.slice(0, 5).map((result) => ({
      name: result.name,
      country: result.country,
      region: result.admin1,
      latitude: result.latitude,
      longitude: result.longitude,
      label: [result.name, result.admin1, result.country].filter((part) => part).join(', '),
    }))
  } catch {
    return []
  }
}

export async function getCurrentTemperature(city: string): Promise<TemperatureResult> {
  try {
    const geoParams = new URLSearchParams({ name: city, count: '1', language: 'en', format: 'json' })
    const geoResponse = await fetch(`${GEOCODING_URL}?${geoParams}`)
    if (!geoResponse.ok) return { status: 'error' }
    const geo = (await geoResponse.json()) as GeocodingResponse
    const match = geo.results?.[0]
    if (!match) return { status: 'not-found' }
    return await getTemperatureAt(match)
  } catch {
    return { status: 'error' }
  }
}

export async function getTemperatureAt(place: {
  name: string
  country?: string
  latitude: number
  longitude: number
}): Promise<TemperatureResult> {
  try {
    const forecastParams = new URLSearchParams({
      latitude: String(place.latitude),
      longitude: String(place.longitude),
      current: 'temperature_2m,wind_speed_10m,weather_code',
    })
    const forecastResponse = await fetch(`https://api.open-meteo.com/v1/forecast?${forecastParams}`)
    if (!forecastResponse.ok) return { status: 'error' }
    const forecast = (await forecastResponse.json()) as ForecastResponse
    const temperatureC = forecast.current?.temperature_2m
    if (typeof temperatureC !== 'number' || !Number.isFinite(temperatureC)) return { status: 'error' }

    const result: Extract<TemperatureResult, { status: 'found' }> = {
      status: 'found',
      place: place.name,
      country: place.country,
      temperatureC,
    }

    const windSpeedKmh = forecast.current?.wind_speed_10m
    if (typeof windSpeedKmh === 'number' && Number.isFinite(windSpeedKmh)) result.windSpeedKmh = windSpeedKmh

    const weatherCode = forecast.current?.weather_code
    if (typeof weatherCode === 'number' && Number.isFinite(weatherCode)) result.weatherCode = weatherCode

    return result
  } catch {
    return { status: 'error' }
  }
}

export function formatResultParts(
  result: Extract<TemperatureResult, { status: 'found' }>,
  unit: TemperatureUnit = 'C',
): {
  place: string
  temperature: string
  wind: string
} {
  const place = result.country ? `${result.place}, ${result.country}` : result.place
  const temperature = formatTemperature(result.temperatureC, unit)
  const wind = result.windSpeedKmh === undefined ? 'Wind: –' : `Wind: ${Math.round(result.windSpeedKmh)} km/h`
  return { place, temperature, wind }
}

export function formatResult(result: Extract<TemperatureResult, { status: 'found' }>): string {
  const { place, temperature, wind } = formatResultParts(result)
  return `${place}: ${temperature} · ${wind}`
}
