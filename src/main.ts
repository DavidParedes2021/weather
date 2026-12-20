import { celsiusToFahrenheit } from './temperature.ts'
import { formatResult, getCurrentTemperature } from './weather.ts'

const app = document.querySelector<HTMLDivElement>('#app')
if (app) {
  const celsius = 20
  app.innerHTML = `<h1>Weather</h1>
<form id="city-form">
  <label for="city-input">City</label>
  <input id="city-input" name="city" type="text" autocomplete="off" />
  <button type="submit">Get temperature</button>
</form>
<p id="status" aria-live="polite"></p>
<p>${celsius}°C is ${celsiusToFahrenheit(celsius)}°F</p>`

  const form = app.querySelector<HTMLFormElement>('#city-form')!
  const input = app.querySelector<HTMLInputElement>('#city-input')!
  const button = form.querySelector<HTMLButtonElement>('button')!
  const status = app.querySelector<HTMLParagraphElement>('#status')!

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    const city = input.value.trim()
    if (!city) {
      status.textContent = 'Please enter a city name.'
      return
    }

    status.textContent = 'Loading…'
    button.disabled = true
    try {
      const result = await getCurrentTemperature(city)
      switch (result.status) {
        case 'found':
          status.textContent = formatResult(result)
          break
        case 'not-found':
          status.textContent = 'City not found'
          break
        case 'error':
          status.textContent = 'Could not get the temperature. Please try again.'
          break
      }
    } finally {
      button.disabled = false
    }
  })
}
