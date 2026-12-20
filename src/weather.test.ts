import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatResult, getCurrentTemperature } from './weather.ts'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('getCurrentTemperature', () => {
  it('returns the place, country and temperature when the city is found', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ results: [{ name: 'São Paulo', country: 'Brazil', latitude: -23.5, longitude: -46.6 }] }),
      )
      .mockResolvedValueOnce(jsonResponse({ current: { temperature_2m: 24.6 } }))
    vi.stubGlobal('fetch', fetchMock)

    const result = await getCurrentTemperature('São Paulo')

    expect(result).toEqual({ status: 'found', place: 'São Paulo', country: 'Brazil', temperatureC: 24.6 })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    const geoUrl = String(fetchMock.mock.calls[0][0])
    expect(geoUrl).toContain('name=S%C3%A3o+Paulo')
    expect(geoUrl).toContain('count=1')
    const forecastUrl = String(fetchMock.mock.calls[1][0])
    expect(forecastUrl).toContain('latitude=-23.5')
    expect(forecastUrl).toContain('longitude=-46.6')
    expect(forecastUrl).toContain('current=temperature_2m')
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

describe('formatResult', () => {
  it('formats the place with a country', () => {
    expect(formatResult({ status: 'found', place: 'Paris', country: 'France', temperatureC: 12.3 })).toBe(
      'Paris, France: 12.3°C',
    )
  })

  it('formats the place without a country', () => {
    expect(formatResult({ status: 'found', place: 'Paris', temperatureC: 12.3 })).toBe('Paris: 12.3°C')
  })

  it('rounds to at most one decimal place', () => {
    expect(formatResult({ status: 'found', place: 'Paris', temperatureC: 12.34 })).toBe('Paris: 12.3°C')
    expect(formatResult({ status: 'found', place: 'Paris', temperatureC: 12 })).toBe('Paris: 12°C')
  })
})
