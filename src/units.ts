import { celsiusToFahrenheit } from './temperature.ts'

export type TemperatureUnit = 'C' | 'F'

const STORAGE_KEY = 'weather.temperatureUnit'

function roundToTenth(value: number): number {
  return Math.round(value * 10) / 10
}

export function formatTemperature(celsius: number, unit: TemperatureUnit): string {
  return unit === 'F' ? `${roundToTenth(celsiusToFahrenheit(celsius))}°F` : `${roundToTenth(celsius)}°C`
}

// Storage is passed as a getter so that reading window.localStorage itself, which can throw, happens inside the try.
export function loadUnit(getStorage: () => Pick<Storage, 'getItem'>): TemperatureUnit {
  try {
    return getStorage().getItem(STORAGE_KEY) === 'F' ? 'F' : 'C'
  } catch {
    return 'C'
  }
}

export function saveUnit(getStorage: () => Pick<Storage, 'setItem'>, unit: TemperatureUnit): void {
  try {
    getStorage().setItem(STORAGE_KEY, unit)
  } catch {
    // The unit then lasts only for this page load.
  }
}
