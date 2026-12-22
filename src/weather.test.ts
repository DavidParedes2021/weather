import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatResult, formatResultParts, getCurrentTemperature, getTemperatureAt, suggestPlaces } from './weather.ts'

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

  it('asks the forecast for weather_code after temperature_2m and wind_speed_10m', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ results: [{ name: 'Paris', country: 'France', latitude: 48.85, longitude: 2.35 }] }))
      .mockResolvedValueOnce(jsonResponse({ current: { temperature_2m: 12.3, wind_speed_10m: 9, weather_code: 3 } }))
    vi.stubGlobal('fetch', fetchMock)

    await getCurrentTemperature('Paris')

    const forecastUrl = String(fetchMock.mock.calls[1][0])
    expect(forecastUrl).toContain('current=temperature_2m%2Cwind_speed_10m%2Cweather_code')
  })

  it('returns weatherCode when the forecast has a numeric weather_code', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(jsonResponse({ results: [{ name: 'Paris', country: 'France', latitude: 48.85, longitude: 2.35 }] }))
        .mockResolvedValueOnce(jsonResponse({ current: { temperature_2m: 12.3, wind_speed_10m: 9, weather_code: 61 } })),
    )

    expect(await getCurrentTemperature('Paris')).toEqual({
      status: 'found',
      place: 'Paris',
      country: 'France',
      temperatureC: 12.3,
      windSpeedKmh: 9,
      weatherCode: 61,
    })
  })

  it('returns weatherCode without windSpeedKmh when only the wind value is missing', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(jsonResponse({ results: [{ name: 'Paris', country: 'France', latitude: 48.85, longitude: 2.35 }] }))
        .mockResolvedValueOnce(jsonResponse({ current: { temperature_2m: 12.3, weather_code: 0 } })),
    )

    const result = await getCurrentTemperature('Paris')

    expect(result).toEqual({ status: 'found', place: 'Paris', country: 'France', temperatureC: 12.3, weatherCode: 0 })
    expect(result).not.toHaveProperty('windSpeedKmh')
  })

  it('returns found without weatherCode when the forecast has no weather_code', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(jsonResponse({ results: [{ name: 'Paris', country: 'France', latitude: 48.85, longitude: 2.35 }] }))
        .mockResolvedValueOnce(jsonResponse({ current: { temperature_2m: 12.3, wind_speed_10m: 9 } })),
    )

    const result = await getCurrentTemperature('Paris')

    expect(result).toEqual({ status: 'found', place: 'Paris', country: 'France', temperatureC: 12.3, windSpeedKmh: 9 })
    expect(result).not.toHaveProperty('weatherCode')
  })

  it.each(['61', null, Number.NaN])('returns found without weatherCode when weather_code is %s', async (weatherCode) => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(jsonResponse({ results: [{ name: 'Paris', country: 'France', latitude: 48.85, longitude: 2.35 }] }))
        .mockResolvedValueOnce(
          jsonResponse({ current: { temperature_2m: 12.3, wind_speed_10m: 9, weather_code: weatherCode } }),
        ),
    )

    const result = await getCurrentTemperature('Paris')

    expect(result).toEqual({ status: 'found', place: 'Paris', country: 'France', temperatureC: 12.3, windSpeedKmh: 9 })
    expect(result).not.toHaveProperty('weatherCode')
  })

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

describe('suggestPlaces', () => {
  it('sends count=5 and the encoded name', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse({ results: [] }))
    vi.stubGlobal('fetch', fetchMock)

    await suggestPlaces('São Paulo')

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const geoUrl = String(fetchMock.mock.calls[0][0])
    expect(geoUrl).toContain('https://geocoding-api.open-meteo.com/v1/search?')
    expect(geoUrl).toContain('name=S%C3%A3o+Paulo')
    expect(geoUrl).toContain('count=5')
    expect(geoUrl).toContain('language=en')
    expect(geoUrl).toContain('format=json')
  })

  it('returns at most 5 suggestions even if the API returns more', async () => {
    const results = Array.from({ length: 7 }, (_, i) => ({
      name: `Paris ${i}`,
      country: 'France',
      latitude: 48 + i,
      longitude: 2,
    }))
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ results })))

    const suggestions = await suggestPlaces('paris')

    expect(suggestions).toHaveLength(5)
    expect(suggestions.map((s) => s.name)).toEqual(['Paris 0', 'Paris 1', 'Paris 2', 'Paris 3', 'Paris 4'])
  })

  it('labels a suggestion with name, region and country', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        jsonResponse({
          results: [{ id: 1, name: 'Paris', admin1: 'Texas', country: 'United States', latitude: 33.66, longitude: -95.56 }],
        }),
      ),
    )

    expect(await suggestPlaces('paris')).toEqual([
      {
        name: 'Paris',
        region: 'Texas',
        country: 'United States',
        latitude: 33.66,
        longitude: -95.56,
        label: 'Paris, Texas, United States',
      },
    ])
  })

  it('skips a missing region in the label', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        jsonResponse({ results: [{ name: 'Monaco', country: 'Monaco', latitude: 43.73, longitude: 7.42 }] }),
      ),
    )

    const [suggestion] = await suggestPlaces('monaco')

    expect(suggestion.label).toBe('Monaco, Monaco')
    expect(suggestion.region).toBeUndefined()
  })

  it('skips a missing country and an empty region in the label', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        jsonResponse({
          results: [
            { name: 'Somewhere', admin1: 'Region', latitude: 1, longitude: 2 },
            { name: 'Elsewhere', admin1: '', latitude: 3, longitude: 4 },
          ],
        }),
      ),
    )

    const suggestions = await suggestPlaces('where')

    expect(suggestions.map((s) => s.label)).toEqual(['Somewhere, Region', 'Elsewhere'])
    expect(suggestions[0].country).toBeUndefined()
  })

  it('returns [] on a non-OK response (failure)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({}, 500)))

    expect(await suggestPlaces('paris')).toEqual([])
  })

  it('returns [] when fetch rejects (failure)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    expect(await suggestPlaces('paris')).toEqual([])
  })

  it('returns [] when the response has no results', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ generationtime_ms: 0.1 })))

    expect(await suggestPlaces('xyzzyqqqplonk')).toEqual([])
  })

  it('returns [] on malformed JSON (failure)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('not json', { status: 200 })))

    expect(await suggestPlaces('paris')).toEqual([])
  })

  it('passes the abort signal to fetch and returns [] when aborted', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new DOMException('Aborted', 'AbortError'))
    vi.stubGlobal('fetch', fetchMock)
    const controller = new AbortController()

    expect(await suggestPlaces('paris', controller.signal)).toEqual([])
    expect(fetchMock.mock.calls[0][1]).toEqual({ signal: controller.signal })
  })
})

describe('getTemperatureAt', () => {
  it('sends the given coordinates to the forecast and returns the given name and country', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ current: { temperature_2m: 18.4, wind_speed_10m: 11.2 } }))
    vi.stubGlobal('fetch', fetchMock)

    const result = await getTemperatureAt({ name: 'Paris', country: 'United States', latitude: 33.66, longitude: -95.56 })

    expect(result).toEqual({
      status: 'found',
      place: 'Paris',
      country: 'United States',
      temperatureC: 18.4,
      windSpeedKmh: 11.2,
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const forecastUrl = String(fetchMock.mock.calls[0][0])
    expect(forecastUrl).toContain('https://api.open-meteo.com/v1/forecast?')
    expect(forecastUrl).toContain('latitude=33.66')
    expect(forecastUrl).toContain('longitude=-95.56')
    expect(forecastUrl).toContain('current=temperature_2m%2Cwind_speed_10m')
    expect(forecastUrl).not.toContain('geocoding-api')
  })

  it('returns error when the forecast has no numeric temperature (failure)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ current: {} })))

    expect(await getTemperatureAt({ name: 'Paris', latitude: 48.85, longitude: 2.35 })).toEqual({ status: 'error' })
  })

  it('asks for all six current values in one request and returns them', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      jsonResponse({
        current: {
          temperature_2m: 18.4,
          wind_speed_10m: 11.2,
          weather_code: 3,
          relative_humidity_2m: 64,
          uv_index: 0,
          precipitation_probability: 35,
        },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    expect(await getTemperatureAt({ name: 'Paris', latitude: 48.85, longitude: 2.35 })).toEqual({
      status: 'found',
      place: 'Paris',
      temperatureC: 18.4,
      windSpeedKmh: 11.2,
      weatherCode: 3,
      humidityPercent: 64,
      uvIndex: 0,
      precipitationProbabilityPercent: 35,
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(new URL(String(fetchMock.mock.calls[0][0])).searchParams.get('current')).toBe(
      'temperature_2m,wind_speed_10m,weather_code,relative_humidity_2m,uv_index,precipitation_probability',
    )
  })

  describe.each([
    ['relative_humidity_2m', 'humidityPercent'],
    ['uv_index', 'uvIndex'],
    ['precipitation_probability', 'precipitationProbabilityPercent'],
  ])('when %s is unusable', (field, property) => {
    it.each([undefined, null, '5'])(`returns found without ${property} for %s`, async (value) => {
      const current = {
        temperature_2m: 18.4,
        relative_humidity_2m: 64,
        uv_index: 1,
        precipitation_probability: 35,
        [field]: value,
      }
      vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ current })))

      const result = await getTemperatureAt({ name: 'Paris', latitude: 48.85, longitude: 2.35 })

      const others = { humidityPercent: 64, uvIndex: 1, precipitationProbabilityPercent: 35, [property]: undefined }
      expect(result).toEqual({ status: 'found', place: 'Paris', temperatureC: 18.4, ...others })
      expect(result).not.toHaveProperty(property)
    })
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

  it('formats the temperature in fahrenheit when asked', () => {
    expect(
      formatResultParts({ status: 'found', place: 'Paris', country: 'France', temperatureC: 12.3, windSpeedKmh: 14.4 }, 'F'),
    ).toEqual({ place: 'Paris, France', temperature: '54.1°F', wind: 'Wind: 14 km/h' })
  })
})
