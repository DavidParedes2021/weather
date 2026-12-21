import './style.css'
import { celsiusToFahrenheit } from './temperature.ts'
import { formatResultParts, getCurrentTemperature } from './weather.ts'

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

  function span(className: string, text: string): HTMLSpanElement {
    const element = document.createElement('span')
    element.className = className
    element.textContent = text
    return element
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    const city = input.value.trim()
    if (!city) {
      status.dataset.state = 'error'
      status.textContent = 'Please enter a city name.'
      return
    }

    status.dataset.state = 'loading'
    status.textContent = 'Loading…'
    button.disabled = true
    try {
      const result = await getCurrentTemperature(city)
      switch (result.status) {
        case 'found': {
          const { place, temperature, wind } = formatResultParts(result)
          status.dataset.state = 'result'
          status.replaceChildren(
            span('result-place', place),
            document.createTextNode(': '),
            span('result-temp', temperature),
            document.createTextNode(' · '),
            span('result-wind', wind),
          )
          break
        }
        case 'not-found':
          status.dataset.state = 'error'
          status.textContent = 'City not found'
          break
        case 'error':
          status.dataset.state = 'error'
          status.textContent = 'Could not get the temperature. Please try again.'
          break
      }
    } finally {
      button.disabled = false
    }
  })
}
