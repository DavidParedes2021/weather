import './style.css'
import { getAdvice } from './assistant.ts'
import { getCondition } from './conditions.ts'
import { THERMOMETER_ICON, WIND_ICON } from './icons.ts'
import { celsiusToFahrenheit } from './temperature.ts'
import { loadUnit, saveUnit, type TemperatureUnit } from './units.ts'
import {
  formatResultParts,
  getCurrentTemperature,
  getTemperatureAt,
  suggestPlaces,
  type PlaceSuggestion,
  type TemperatureResult,
} from './weather.ts'

const SUGGEST_MIN_LENGTH = 2
const SUGGEST_DELAY_MS = 300

const app = document.querySelector<HTMLDivElement>('#app')
if (app) {
  const celsius = 20
  app.innerHTML = `<h1>Weather</h1>
<form id="city-form">
  <label id="city-label" for="city-input">City</label>
  <div class="city-field">
    <input id="city-input" name="city" type="text" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="city-suggestions" />
    <ul id="city-suggestions" role="listbox" aria-labelledby="city-label" hidden></ul>
  </div>
  <button type="submit">Get temperature</button>
</form>
<button id="unit-toggle" type="button"><span data-unit="C">°C</span> / <span data-unit="F">°F</span></button>
<p id="status" aria-live="polite"></p>
<section id="assistant" aria-labelledby="assistant-heading" hidden>
  <h2 id="assistant-heading">Weather Assistant</h2>
  <div id="assistant-content"></div>
</section>
<p>${celsius}°C is ${celsiusToFahrenheit(celsius)}°F</p>`

  const form = app.querySelector<HTMLFormElement>('#city-form')!
  const input = app.querySelector<HTMLInputElement>('#city-input')!
  const list = app.querySelector<HTMLUListElement>('#city-suggestions')!
  const button = form.querySelector<HTMLButtonElement>('button')!
  const status = app.querySelector<HTMLParagraphElement>('#status')!
  const assistant = app.querySelector<HTMLElement>('#assistant')!
  const assistantContent = app.querySelector<HTMLDivElement>('#assistant-content')!
  const unitToggle = app.querySelector<HTMLButtonElement>('#unit-toggle')!

  let unit: TemperatureUnit = loadUnit(() => localStorage)
  // The last found result, kept so a unit change can redraw it without a new request.
  let lastResult: Extract<TemperatureResult, { status: 'found' }> | undefined

  // Bumped whenever a place starts loading, so older responses are ignored.
  let weatherRequest = 0

  let suggestions: PlaceSuggestion[] = []
  let highlighted = -1
  let debounceTimer: ReturnType<typeof setTimeout> | undefined
  let suggestController: AbortController | undefined
  // Bumped whenever the list closes or a new lookup starts, so stale responses are ignored.
  let suggestRequest = 0

  function span(className: string, text: string): HTMLSpanElement {
    const element = document.createElement('span')
    element.className = className
    element.textContent = text
    return element
  }

  function iconSpan(className: string, icon: string, text: string): HTMLSpanElement {
    const element = span(className, text)
    const template = document.createElement('template')
    template.innerHTML = icon
    element.prepend(template.content.firstElementChild!)
    return element
  }

  function textElement(tag: 'h3' | 'p' | 'li', text: string): HTMLElement {
    const element = document.createElement(tag)
    element.textContent = text
    return element
  }

  function renderAssistant(result: Extract<TemperatureResult, { status: 'found' }>) {
    const { comfort, clothing, tips } = getAdvice(result)
    assistantContent.replaceChildren()
    if (comfort) {
      assistant.dataset.level = comfort.level
      const score = document.createElement('p')
      score.className = 'assistant-score'
      score.append(
        span('assistant-score-value', `Comfort score: ${comfort.score} / 100`),
        ' ',
        span('assistant-label', comfort.label),
      )
      const bar = document.createElement('div')
      bar.className = 'assistant-bar'
      bar.setAttribute('aria-hidden', 'true')
      const fill = document.createElement('div')
      fill.className = 'assistant-bar-fill'
      fill.style.width = `${comfort.score}%`
      bar.append(fill)
      assistantContent.append(score, bar)
    } else {
      delete assistant.dataset.level
      assistantContent.append(textElement('p', 'Comfort score unavailable: some weather data is missing.'))
    }
    if (clothing) assistantContent.append(textElement('h3', 'What to wear'), textElement('p', clothing))
    if (tips.length > 0) {
      const tipList = document.createElement('ul')
      tipList.append(...tips.map((tip) => textElement('li', tip)))
      assistantContent.append(textElement('h3', 'Safety tips'), tipList)
    }
    assistant.hidden = false
  }

  function renderUnitToggle() {
    unitToggle.dataset.unit = unit
    unitToggle.setAttribute('aria-label', `°C / °F, showing ${unit === 'F' ? 'Fahrenheit' : 'Celsius'}`)
    unitToggle.querySelectorAll<HTMLSpanElement>('span').forEach((symbol) => {
      symbol.classList.toggle('unit-active', symbol.dataset.unit === unit)
    })
  }

  function renderResult(result: TemperatureResult) {
    lastResult = result.status === 'found' ? result : undefined
    switch (result.status) {
      case 'found': {
        const { place, temperature, wind } = formatResultParts(result, unit)
        status.dataset.state = 'result'
        status.replaceChildren(
          span('result-place', place),
          document.createTextNode(': '),
          iconSpan('result-temp', THERMOMETER_ICON, temperature),
          document.createTextNode(' · '),
          iconSpan('result-wind', WIND_ICON, wind),
        )
        const condition = getCondition(result.weatherCode)
        if (condition) {
          const icon = span('result-condition', condition.emoji)
          icon.setAttribute('role', 'img')
          icon.setAttribute('aria-label', condition.label)
          icon.title = condition.label
          status.prepend(icon)
        }
        renderAssistant(result)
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
  }

  async function showWeather(load: () => Promise<TemperatureResult>) {
    const request = ++weatherRequest
    lastResult = undefined
    assistant.hidden = true
    status.dataset.state = 'loading'
    status.textContent = 'Loading…'
    button.disabled = true
    try {
      const result = await load()
      if (request === weatherRequest) renderResult(result)
    } finally {
      if (request === weatherRequest) button.disabled = false
    }
  }

  unitToggle.addEventListener('click', () => {
    unit = unit === 'C' ? 'F' : 'C'
    saveUnit(() => localStorage, unit)
    renderUnitToggle()
    if (status.dataset.state === 'result' && lastResult) renderResult(lastResult)
  })

  renderUnitToggle()

  function cancelSuggestions() {
    clearTimeout(debounceTimer)
    debounceTimer = undefined
    suggestController?.abort()
    suggestController = undefined
    suggestRequest++
  }

  function closeList() {
    cancelSuggestions()
    suggestions = []
    setHighlight(-1)
    list.replaceChildren()
    list.hidden = true
    input.setAttribute('aria-expanded', 'false')
  }

  function setHighlight(index: number) {
    highlighted = index
    list.querySelectorAll<HTMLLIElement>('[role="option"]').forEach((option, i) => {
      option.setAttribute('aria-selected', String(i === index))
    })
    if (index >= 0) {
      input.setAttribute('aria-activedescendant', `city-suggestion-${index}`)
    } else {
      input.removeAttribute('aria-activedescendant')
    }
  }

  function openList(places: PlaceSuggestion[]) {
    suggestions = places
    list.replaceChildren(
      ...places.map((place, i) => {
        const option = document.createElement('li')
        option.id = `city-suggestion-${i}`
        option.setAttribute('role', 'option')
        option.setAttribute('aria-selected', 'false')
        option.textContent = place.label
        return option
      }),
    )
    setHighlight(-1)
    list.hidden = false
    input.setAttribute('aria-expanded', 'true')
  }

  function choose(place: PlaceSuggestion) {
    closeList()
    input.value = place.label
    void showWeather(() => getTemperatureAt(place))
  }

  input.addEventListener('input', () => {
    const query = input.value.trim()
    if (query.length < SUGGEST_MIN_LENGTH) {
      closeList()
      return
    }

    cancelSuggestions()
    const request = suggestRequest
    debounceTimer = setTimeout(async () => {
      suggestController = new AbortController()
      const places = await suggestPlaces(query, suggestController.signal)
      if (request !== suggestRequest) return
      suggestController = undefined
      if (places.length > 0) {
        openList(places)
      } else {
        closeList()
      }
    }, SUGGEST_DELAY_MS)
  })

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (!list.hidden) event.preventDefault()
      closeList()
      return
    }
    if (list.hidden) return
    const count = suggestions.length
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        setHighlight((highlighted + 1) % count)
        break
      case 'ArrowUp':
        event.preventDefault()
        setHighlight(highlighted <= 0 ? count - 1 : highlighted - 1)
        break
      case 'Enter':
        if (highlighted >= 0) {
          event.preventDefault()
          choose(suggestions[highlighted])
        }
        break
    }
  })

  // Keep focus in the input so blur doesn't interfere with choosing an option.
  list.addEventListener('mousedown', (event) => {
    event.preventDefault()
  })

  list.addEventListener('click', (event) => {
    const option = (event.target as Element).closest<HTMLLIElement>('[role="option"]')
    if (!option) return
    const index = Array.from(list.children).indexOf(option)
    if (index >= 0) choose(suggestions[index])
  })

  document.addEventListener('mousedown', (event) => {
    const target = event.target as Node
    if (!input.contains(target) && !list.contains(target)) closeList()
  })

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    closeList()
    const city = input.value.trim()
    if (!city) {
      lastResult = undefined
      assistant.hidden = true
      status.dataset.state = 'error'
      status.textContent = 'Please enter a city name.'
      return
    }

    await showWeather(() => getCurrentTemperature(city))
  })
}
