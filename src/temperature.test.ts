import { describe, expect, it } from 'vitest'
import { celsiusToFahrenheit, fahrenheitToCelsius } from './temperature.ts'

describe('temperature', () => {
  it('converts celsius to fahrenheit', () => {
    expect(celsiusToFahrenheit(0)).toBe(32)
    expect(celsiusToFahrenheit(100)).toBe(212)
  })

  it('converts fahrenheit to celsius', () => {
    expect(fahrenheitToCelsius(32)).toBe(0)
    expect(fahrenheitToCelsius(-40)).toBe(-40)
  })
})
