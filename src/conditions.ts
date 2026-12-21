export interface Condition {
  label: string
  emoji: string
}

const CLEAR: Condition = { label: 'Clear', emoji: '☀️' }
const PARTLY_CLOUDY: Condition = { label: 'Partly cloudy', emoji: '⛅' }
const CLOUDY: Condition = { label: 'Cloudy', emoji: '☁️' }
const FOGGY: Condition = { label: 'Foggy', emoji: '🌫️' }
const RAINY: Condition = { label: 'Rainy', emoji: '🌧️' }
const SNOWY: Condition = { label: 'Snowy', emoji: '🌨️' }
const THUNDERSTORM: Condition = { label: 'Thunderstorm', emoji: '⛈️' }

// WMO weather interpretation codes as returned by Open-Meteo's `weather_code`.
export function getCondition(code: number | undefined): Condition | undefined {
  if (code === undefined || !Number.isInteger(code)) return undefined
  if (code === 0) return CLEAR
  if (code === 1 || code === 2) return PARTLY_CLOUDY
  if (code === 3) return CLOUDY
  if (code === 45 || code === 48) return FOGGY
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return RAINY
  if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) return SNOWY
  if (code >= 95 && code <= 99) return THUNDERSTORM
  return undefined
}
