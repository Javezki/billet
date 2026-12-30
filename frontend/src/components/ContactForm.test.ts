import { describe, expect, it } from 'vitest'
import { parseListField } from './ContactForm'

describe('parseListField', () => {
  it('splits, trims, and drops empties', () => {
    expect(parseListField('espresso, Dune , ,trail running')).toEqual(['espresso', 'Dune', 'trail running'])
  })
  it('returns [] for empty input', () => {
    expect(parseListField('')).toEqual([])
    expect(parseListField(' , , ')).toEqual([])
  })
})
