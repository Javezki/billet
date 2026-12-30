import { describe, expect, it } from 'vitest'
import { formatPhone, isPhoneComplete, parseListField } from './format'

describe('parseListField', () => {
  it('splits on commas, newlines, semicolons; trims; drops empties', () => {
    expect(parseListField('espresso, Dune ;\ntrail running,,')).toEqual(['espresso', 'Dune', 'trail running'])
  })
  it('dedupes case-insensitively, keeping first spelling', () => {
    expect(parseListField('Coffee, coffee, COFFEE')).toEqual(['Coffee'])
  })
  it('returns [] for empty input', () => {
    expect(parseListField('')).toEqual([])
    expect(parseListField(' , ; \n ')).toEqual([])
  })
})

describe('formatPhone', () => {
  it('formats a full US number', () => {
    expect(formatPhone('5551234567')).toBe('(555) 123-4567')
  })
  it('degrades gracefully while typing', () => {
    expect(formatPhone('5')).toBe('5')
    expect(formatPhone('555')).toBe('555')
    expect(formatPhone('5551')).toBe('(555) 1')
    expect(formatPhone('555123')).toBe('(555) 123')
    expect(formatPhone('5551234')).toBe('(555) 123-4')
  })
  it('strips junk and reformats existing formatting', () => {
    expect(formatPhone('(555) 123-4567')).toBe('(555) 123-4567')
    expect(formatPhone('555.123.4567')).toBe('(555) 123-4567')
    expect(formatPhone('call 5551234567 now')).toBe('(555) 123-4567')
  })
  it('preserves a leading + and groups in threes', () => {
    expect(formatPhone('+14155552671')).toBe('+141 555 526 71')
    expect(formatPhone('+44 20 7946 0958')).toBe('+442 079 460 958')
    expect(formatPhone('+1')).toBe('+1')
    expect(formatPhone('+')).toBe('+')
  })
  it('returns empty for no digits (except a bare +)', () => {
    expect(formatPhone('')).toBe('')
    expect(formatPhone('abc')).toBe('')
  })
})

describe('isPhoneComplete', () => {
  it('accepts empty and 7–15 digits, rejects short/long', () => {
    expect(isPhoneComplete('')).toBe(true)
    expect(isPhoneComplete('(555) 123-4567')).toBe(true)
    expect(isPhoneComplete('123456')).toBe(false)
    expect(isPhoneComplete('1234567890123456')).toBe(false)
  })
})
