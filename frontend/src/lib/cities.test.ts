import { describe, expect, it } from 'vitest'
import { cityForLocation, formatLocation, searchCities, timezoneForLocation } from './cities'

describe('searchCities', () => {
  it('matches by prefix before substring', () => {
    const names = searchCities('par').map((c) => c.name)
    expect(names[0]).toBe('Paris')
    expect(searchCities('london').map((c) => c.name)).toEqual(['London'])
  })
  it('returns [] for empty or unknown queries', () => {
    expect(searchCities('')).toEqual([])
    expect(searchCities('zzzz')).toEqual([])
  })
  it('caps results', () => {
    expect(searchCities('a').length).toBeLessThanOrEqual(6)
  })
})

describe('formatLocation / timezoneForLocation', () => {
  it('formats City, Region, Country and resolves its timezone', () => {
    const paris = searchCities('Paris')[0]
    expect(formatLocation(paris)).toBe('Paris, Île-de-France, France')
    expect(timezoneForLocation('Paris, Île-de-France, France')).toBe('Europe/Paris')
  })
  it('resolves timezone from a bare city name', () => {
    expect(timezoneForLocation('Tokyo')).toBe('Asia/Tokyo')
    expect(timezoneForLocation('Portland, Oregon, United States')).toBe('America/Los_Angeles')
  })
  it('returns null for unknown locations', () => {
    expect(timezoneForLocation('Smalltown')).toBeNull()
    expect(timezoneForLocation('')).toBeNull()
    expect(timezoneForLocation(null)).toBeNull()
  })
  it('finds exact city for a formatted location', () => {
    expect(cityForLocation('Tokyo, Japan')?.name).toBe('Tokyo')
    expect(cityForLocation('Nowhere')).toBeNull()
  })
})
