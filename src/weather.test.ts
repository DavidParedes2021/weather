import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatResult, formatResultParts, getCurrentTemperature } from './weather.ts'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('getCurrentTemperature', () => {
  it('returns the place, country, temperature and wind speed when the city is found', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ results: [{ name: 'São Paulo', country: 'Brazil', latitude: -23.5, longitude: -46.6 }] }),
      )
      .mockResolvedValueOnce(jsonResponse({ current: { temperature_2m: 24.6, wind_speed_10m: 14.2 } }))
    vi.stubGlobal('fetch', fetchMock)

    const result = await getCurrentTemperature('São Paulo')

    expect(result).toEqual({
      status: 'found',
      place: 'São Paulo',
      country: 'Brazil',
      temperatureC: 24.6,
      windSpeedKmh: 14.2,
    })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    const geoUrl = String(fetchMock.mock.calls[0][0])
    expect(geoUrl).toContain('name=S%C3%A3o+Paulo')
    expect(geoUrl).toContain('count=1')
    const forecastUrl = String(fetchMock.mock.calls[1][0])
    expect(forecastUrl).toContain('latitude=-23.5')
    expect(forecastUrl).toContain('longitude=-46.6')
    expect(forecastUrl).toContain('current=temperature_2m%2Cwind_speed_10m')
  })

  it('asks the forecast for wind_speed_10m alongside temperature_2m', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ results: [{ name: 'Paris', country: 'France', latitude: 48.85, longitude: 2.35 }] }))
      .mockResolvedValueOnce(jsonResponse({ current: { temperature_2m: 12.3, wind_speed_10m: 9 } }))
    vi.stubGlobal('fetch', fetchMock)

    await getCurrentTemperature('Paris')

    const forecastUrl = String(fetchMock.mock.calls[1][0])
    expect(forecastUrl).toContain('temperature_2m')
    expect(forecastUrl).toContain('wind_speed_10m')
  })

  it('returns found without windSpeedKmh when the forecast has no wind value', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          jsonResponse({ results: [{ name: 'São Paulo', country: 'Brazil', latitude: -23.5, longitude: -46.6 }] }),
        )
        .mockResolvedValueOnce(jsonResponse({ current: { temperature_2m: 24.6 } })),
    )

    const result = await getCurrentTemperature('São Paulo')

    expect(result).toEqual({ status: 'found', place: 'São Paulo', country: 'Brazil', temperatureC: 24.6 })
    expect(result).not.toHaveProperty('windSpeedKmh')
  })

  it.each([null, 'fast', Number.NaN])(
    'returns found without windSpeedKmh when the wind value is %s',
    async (windSpeed) => {
      vi.stubGlobal(
        'fetch',
        vi
          .fn()
          .mockResolvedValueOnce(
            jsonResponse({ results: [{ name: 'São Paulo', country: 'Brazil', latitude: -23.5, longitude: -46.6 }] }),
          )
          .mockResolvedValueOnce(jsonResponse({ current: { temperature_2m: 24.6, wind_speed_10m: windSpeed } })),
      )

      const result = await getCurrentTemperature('São Paulo')

      expect(result).toEqual({ status: 'found', place: 'São Paulo', country: 'Brazil', temperatureC: 24.6 })
      expect(result).not.toHaveProperty('windSpeedKmh')
    },
  )

  it('returns not-found without a forecast request when there are no results', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse({ generationtime_ms: 0.1 }))
    vi.stubGlobal('fetch', fetchMock)

    expect(await getCurrentTemperature('Xyzzyqqqplonk')).toEqual({ status: 'not-found' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('returns not-found when the results array is empty', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse({ results: [] }))
    vi.stubGlobal('fetch', fetchMock)

    expect(await getCurrentTemperature('Nowhere')).toEqual({ status: 'not-found' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('returns error when fetch rejects (failure)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    expect(await getCurrentTemperature('Paris')).toEqual({ status: 'error' })
  })

  it('returns error on a non-OK response (failure)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({}, 500)))

    expect(await getCurrentTemperature('Paris')).toEqual({ status: 'error' })
  })

  it('returns error when the forecast has no numeric temperature (failure)', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(jsonResponse({ results: [{ name: 'Paris', country: 'France', latitude: 48.85, longitude: 2.35 }] }))
        .mockResolvedValueOnce(jsonResponse({ current: {} })),
    )

    expect(await getCurrentTemperature('Paris')).toEqual({ status: 'error' })
  })
})

describe('formatResult', () => {
  it('formats the place with a country', () => {
    expect(
      formatResult({ status: 'found', place: 'Paris', country: 'France', temperatureC: 12.3, windSpeedKmh: 14.4 }),
    ).toBe('Paris, France: 12.3°C · Wind: 14 km/h')
  })

  it('formats the place without a country', () => {
    expect(formatResult({ status: 'found', place: 'Paris', temperatureC: 12.3, windSpeedKmh: 14.4 })).toBe(
      'Paris: 12.3°C · Wind: 14 km/h',
    )
  })

  it('rounds to at most one decimal place', () => {
    expect(formatResult({ status: 'found', place: 'Paris', temperatureC: 12.34 })).toBe('Paris: 12.3°C · Wind: –')
    expect(formatResult({ status: 'found', place: 'Paris', temperatureC: 12 })).toBe('Paris: 12°C · Wind: –')
  })

  it('rounds the wind speed to a whole number', () => {
    expect(formatResult({ status: 'found', place: 'Paris', temperatureC: 12.3, windSpeedKmh: 14.4 })).toBe(
      'Paris: 12.3°C · Wind: 14 km/h',
    )
    expect(formatResult({ status: 'found', place: 'Paris', temperatureC: 12.3, windSpeedKmh: 14.6 })).toBe(
      'Paris: 12.3°C · Wind: 15 km/h',
    )
  })

  it('shows a dash when the wind speed is missing', () => {
    expect(formatResult({ status: 'found', place: 'Paris', temperatureC: 12.3 })).toBe('Paris: 12.3°C · Wind: \u2013')
  })
})

describe('formatResultParts', () => {
  it('splits a result with a country into place, temperature and wind', () => {
    expect(
      formatResultParts({ status: 'found', place: 'Paris', country: 'France', temperatureC: 12.3, windSpeedKmh: 14.4 }),
    ).toEqual({ place: 'Paris, France', temperature: '12.3°C', wind: 'Wind: 14 km/h' })
  })

  it('uses the place alone without a country', () => {
    expect(formatResultParts({ status: 'found', place: 'Paris', temperatureC: 12.3, windSpeedKmh: 14.4 })).toEqual({
      place: 'Paris',
      temperature: '12.3°C',
      wind: 'Wind: 14 km/h',
    })
  })

  it('shows a dash when the wind speed is missing', () => {
    expect(formatResultParts({ status: 'found', place: 'Paris', country: 'France', temperatureC: 12.3 })).toEqual({
      place: 'Paris, France',
      temperature: '12.3°C',
      wind: 'Wind: \u2013',
    })
  })

  it('joins into the formatResult text', () => {
    const result = { status: 'found', place: 'Paris', country: 'France', temperatureC: 12.34, windSpeedKmh: 14.6 } as const
    const { place, temperature, wind } = formatResultParts(result)
    expect(formatResult(result)).toBe(`${place}: ${temperature} · ${wind}`)
  })
})
