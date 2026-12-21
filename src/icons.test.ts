import { describe, expect, it } from 'vitest'
import { THERMOMETER_ICON, WIND_ICON } from './icons.ts'

describe.each([
  ['THERMOMETER_ICON', THERMOMETER_ICON],
  ['WIND_ICON', WIND_ICON],
])('%s', (_name, icon) => {
  it('is a single svg element', () => {
    expect(icon.startsWith('<svg')).toBe(true)
  })

  it('is hidden from assistive technology and not focusable', () => {
    expect(icon).toContain('aria-hidden="true"')
    expect(icon).toContain('focusable="false"')
    expect(icon).toContain('class="result-icon"')
  })

  it('uses the current text colour', () => {
    expect(icon).toContain('currentColor')
  })

  it('has no text content or external references', () => {
    for (const forbidden of ['<title', '<desc', '<text', 'href', 'url(']) {
      expect(icon).not.toContain(forbidden)
    }
  })
})
