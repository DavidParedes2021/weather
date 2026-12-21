import { describe, expect, it, vi } from 'vitest'
import { formatTemperature, loadUnit, saveUnit } from './units.ts'

function storageWith(value: string | null) {
  return { getItem: vi.fn().mockReturnValue(value) }
}

describe('formatTemperature', () => {
  it('formats celsius rounded to one decimal', () => {
    expect(formatTemperature(12.34, 'C')).toBe('12.3°C')
    expect(formatTemperature(0, 'C')).toBe('0°C')
  })

  it('converts to fahrenheit and rounds to one decimal', () => {
    expect(formatTemperature(12.3, 'F')).toBe('54.1°F')
    expect(formatTemperature(0, 'F')).toBe('32°F')
    expect(formatTemperature(-40, 'F')).toBe('-40°F')
  })
})

describe('loadUnit', () => {
  it('returns F when F is stored', () => {
    const storage = storageWith('F')
    expect(loadUnit(() => storage)).toBe('F')
    expect(storage.getItem).toHaveBeenCalledWith('weather.temperatureUnit')
  })

  it('returns C when C is stored', () => {
    expect(loadUnit(() => storageWith('C'))).toBe('C')
  })

  it('returns C when the key is missing', () => {
    expect(loadUnit(() => storageWith(null))).toBe('C')
  })

  it('returns C for an unrecognised value', () => {
    expect(loadUnit(() => storageWith('kelvin'))).toBe('C')
  })

  it('returns C when getting the storage throws', () => {
    expect(
      loadUnit(() => {
        throw new Error('SecurityError')
      }),
    ).toBe('C')
  })

  it('returns C when getItem throws', () => {
    const storage = {
      getItem: () => {
        throw new Error('SecurityError')
      },
    }
    expect(loadUnit(() => storage)).toBe('C')
  })
})

describe('saveUnit', () => {
  it('writes the unit under the storage key', () => {
    const storage = { setItem: vi.fn() }
    saveUnit(() => storage, 'F')
    expect(storage.setItem).toHaveBeenCalledWith('weather.temperatureUnit', 'F')
  })

  it('ignores a thrown error', () => {
    const storage = {
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
    }
    expect(() => saveUnit(() => storage, 'C')).not.toThrow()
    expect(() =>
      saveUnit(() => {
        throw new Error('SecurityError')
      }, 'C'),
    ).not.toThrow()
  })
})
