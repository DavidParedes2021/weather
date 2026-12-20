import { celsiusToFahrenheit } from './temperature.ts'

const app = document.querySelector<HTMLDivElement>('#app')
if (app) {
  const celsius = 20
  app.innerHTML = `<h1>Weather</h1><p>${celsius}°C is ${celsiusToFahrenheit(celsius)}°F</p>`
}
