import { describe, expect, it } from 'vitest'
import {
  contactsToCsv, contactsToVCard, IMPORT_FIELDS, parseContactsFile, parseCsv, parseVCard,
  toContactPayload, type ImportFieldKey,
} from './contactIo'
import type { Contact } from '../api'

const allFields = new Set(IMPORT_FIELDS.map((f) => f.key))

// A vCard 4.0 as exported by iOS Contacts, plus a vCard 3.0 as exported by
// Android (folded long line, quoted-printable, grouped property).
const IOS_VCARD = [
  'BEGIN:VCARD',
  'VERSION:4.0',
  'N:Doe;Jane;;Dr.;',
  'FN:Jane Doe, Dr.',
  'NICKNAME:Janie',
  'ORG:Acme Corp;Engineering',
  'TITLE:Staff Engineer',
  'EMAIL;TYPE=WORK:jane@acme.example',
  'TEL;TYPE=CELL,VOICE:+1 (555) 123-4567',
  'ADR;TYPE=HOME:;;Portland;OR;;United States',
  'URL:https://jane.example',
  'NOTE:Met at the Portland conference; loves trail running.',
  'CATEGORIES:alumni,hiking',
  'END:VCARD',
].join('\r\n')

const ANDROID_VCARD = [
  'BEGIN:VCARD',
  'VERSION:3.0',
  'N:Garcia;Marco;;;',
  'FN:Marco Garcia',
  'item1.TEL;CELL:+34 600 123 456',
  'item2.EMAIL;TYPE=WORK:marco@acme.example',
  'item1.X-ABLABEL:mobile',
  'NOTE;ENCODING=QUOTED-PRINTABLE:Met in Madrid=0A',
  'END:VCARD',
].join('\n')

const FOLDED_VCARD = [
  'BEGIN:VCARD',
  'VERSION:3.0',
  'N:Long;Name;;;',
  'FN:Name Long',
  'NOTE:This is a very long note that was folded by the phone export',
  '  across a line boundary, as vCard requires.', // two leading spaces: one is the fold marker, one is the original space
  'END:VCARD',
].join('\r\n')

describe('parseVCard', () => {
  it('parses an iOS 4.0 card, work email makes it business', () => {
    const [c] = parseVCard(IOS_VCARD)
    expect(c.first_name).toBe('Jane')
    expect(c.last_name).toBe('Doe')
    expect(c.preferred_name).toBe('Janie')
    expect(c.kind).toBe('business')
    expect(c.company).toBe('Acme Corp')
    expect(c.title).toBe('Staff Engineer')
    expect(c.email).toBe('jane@acme.example')
    expect(c.phone).toBe('+1 (555) 123-4567')
    expect(c.location).toBe('Portland, OR')
    expect(c.website).toBe('https://jane.example')
    expect(c.notes).toBe('Met at the Portland conference; loves trail running.')
    expect(c.tags).toEqual(['alumni', 'hiking'])
    expect(c.nameless).toBe(false)
  })

  it('parses Android grouped props and quoted-printable notes', () => {
    const [c] = parseVCard(ANDROID_VCARD)
    expect(c.first_name).toBe('Marco')
    expect(c.last_name).toBe('Garcia')
    expect(c.phone).toBe('+34 600 123 456')
    expect(c.email).toBe('marco@acme.example')
    expect(c.kind).toBe('business')
    expect(c.notes).toBe('Met in Madrid')
  })

  it('unfolds continuation lines', () => {
    const [c] = parseVCard(FOLDED_VCARD)
    expect(c.notes).toContain('folded by the phone export across a line boundary')
  })

  it('falls back to FN when N is absent, keeps extras instead of dropping them', () => {
    const [c] = parseVCard(['BEGIN:VCARD', 'VERSION:3.0', 'FN:Single Person', 'EMAIL:a@x.example', 'EMAIL:b@x.example', 'END:VCARD'].join('\n'))
    expect(c.first_name).toBe('Single')
    expect(c.last_name).toBe('Person')
    expect(c.email).toBe('a@x.example')
    expect(c.extras).toEqual([{ label: 'Email 2', value: 'b@x.example' }])
  })

  it('does not corrupt UTF-8 names tagged CHARSET=UTF-8', () => {
    const [c] = parseVCard(['BEGIN:VCARD', 'VERSION:3.0', 'N;CHARSET=UTF-8:García;José;;;', 'FN;CHARSET=UTF-8:José García', 'END:VCARD'].join('\n'))
    expect(c.first_name).toBe('José')
    expect(c.last_name).toBe('García')
  })

  it('unescapes \\n without turning an escaped backslash-n into a newline', () => {
    const [c] = parseVCard(['BEGIN:VCARD', 'VERSION:3.0', 'N:Back;Slash;;;', 'FN:Slash Back', 'NOTE:Path C:\\\\notes\\\\nfile', 'END:VCARD'].join('\n'))
    expect(c.notes).toBe('Path C:\\notes\\nfile')
  })

  it('marks cards with no name at all as nameless', () => {
    const [c] = parseVCard(['BEGIN:VCARD', 'VERSION:3.0', 'EMAIL:noname@x.example', 'END:VCARD'].join('\n'))
    expect(c.nameless).toBe(true)
  })
})

describe('parseCsv', () => {
  it('maps common Google/Apple CSV headers', () => {
    const [c] = parseCsv('First Name,Last Name,Company,Work Email,Mobile Phone,City,Notes,Tags\r\nAda,Lovelace,Analytical Engines,ada@eng.example,+44 20 7946 0000,London,First programmer,friends;alumni\r\n')
    expect(c.first_name).toBe('Ada')
    expect(c.last_name).toBe('Lovelace')
    expect(c.company).toBe('Analytical Engines')
    expect(c.email).toBe('ada@eng.example')
    expect(c.phone).toBe('+44 20 7946 0000')
    expect(c.location).toBe('London')
    expect(c.tags).toEqual(['friends', 'alumni'])
  })

  it('handles quoted fields with commas', () => {
    const [c] = parseCsv('First Name,Last Name,Notes\r\n"Smith, Jr.",Bob,"said ""hi"", then left"\r\n')
    expect(c.first_name).toBe('Smith, Jr.')
    expect(c.notes).toBe('said "hi", then left')
  })
})

describe('parseContactsFile', () => {
  it('detects vCard and CSV, rejects junk', () => {
    expect(parseContactsFile(IOS_VCARD).format).toBe('vCard')
    expect(parseContactsFile('First Name,Last Name\nA,B').format).toBe('CSV')
    expect(parseContactsFile('hello world').format).toBe('unknown')
  })
})

describe('toContactPayload', () => {
  it('only includes the fields the user kept', () => {
    const [draft] = parseVCard(IOS_VCARD)
    const keep = new Set<ImportFieldKey>(['first_name', 'email'])
    const payload = toContactPayload(draft, keep)
    expect(payload.first_name).toBe('Jane')
    expect(payload.email).toBe('jane@acme.example')
    expect(payload.last_name).toBeNull()
    expect(payload.company).toBeNull()
    expect(payload.tags).toEqual([])
    expect(payload.closeness).toBe(3)
  })

  it('keeps everything when all fields are selected', () => {
    const [draft] = parseVCard(IOS_VCARD)
    const payload = toContactPayload(draft, allFields)
    expect(payload.last_name).toBe('Doe')
    expect(payload.tags).toEqual(['alumni', 'hiking'])
  })
})

const sample: Contact = {
  id: '1', first_name: 'Jane', last_name: 'Doe', preferred_name: 'Janie', kind: 'business',
  company: 'Acme Corp', title: 'Staff Engineer', email: 'jane@acme.example',
  phone: '+1 (555) 123-4567', location: 'Portland, OR', timezone: 'America/Los_Angeles',
  website: 'https://jane.example', social: null, likes: [], dislikes: [], traits: [],
  notes: 'Met at the conference; loves trail running.', closeness: 5, priority: 6,
  next_checkin_at: null, tags: ['alumni', 'hiking'], display_name: 'Janie Doe',
  closeness_tier: 'Trusted', last_contact_at: null, created_at: '2026-01-01', updated_at: '2026-01-01',
}

describe('export', () => {
  it('vCard round-trips through the parser', () => {
    const [back] = parseVCard(contactsToVCard([sample]))
    expect(back.first_name).toBe('Jane')
    expect(back.last_name).toBe('Doe')
    expect(back.preferred_name).toBe('Janie')
    expect(back.company).toBe('Acme Corp')
    expect(back.email).toBe('jane@acme.example')
    expect(back.phone).toBe('+1 (555) 123-4567')
    expect(back.location).toBe('Portland, OR')
    expect(back.notes).toBe('Met at the conference; loves trail running.')
    expect(back.tags).toEqual(['alumni', 'hiking'])
  })

  it('folds long vCard lines', () => {
    const vcard = contactsToVCard([{ ...sample, notes: 'x'.repeat(200) }])
    expect(vcard.split('\r\n').every((l) => l.length <= 76)).toBe(true)
  })

  it('CSV round-trips through the parser', () => {
    const [back] = parseCsv(contactsToCsv([sample]))
    expect(back.first_name).toBe('Jane')
    expect(back.last_name).toBe('Doe')
    expect(back.company).toBe('Acme Corp')
    expect(back.email).toBe('jane@acme.example')
    expect(back.location).toBe('Portland, OR')
    expect(back.tags).toEqual(['alumni', 'hiking'])
  })
})
