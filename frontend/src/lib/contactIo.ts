/** Import/export of contacts: iOS & Android exports are vCards (2.1/3.0/4.0),
 * plus CSV as a fallback. Pure functions, no I/O — unit-tested. The UI
 * (ImportWizard) asks the user, person by person, which fields to keep;
 * nothing is imported until they confirm each one. */

import type { Contact, ContactPayload, Kind } from '../api'

/* --- Shared draft type --------------------------------------------------- */

/** One parsed person, before the user chooses what to keep. `source` marks
 * where it came from so the review step can say "from iOS Contacts". */
export interface ImportedContact {
  source: 'vCard' | 'CSV'
  first_name: string
  last_name: string | null
  preferred_name: string | null
  kind: Kind
  company: string | null
  title: string | null
  email: string | null
  phone: string | null
  location: string | null
  website: string | null
  notes: string | null
  tags: string[]
  /** Extra values with no Billet home yet (e.g. a second phone), kept so the
   * review step can show them honestly instead of silently dropping them. */
  extras: { label: string; value: string }[]
  /** Set when a card has no usable name at all — still shown, never imported. */
  nameless: boolean
}

/** The Billet fields an imported person can carry. The review step toggles
 * these individually; `kind` is always kept (it decides personal/business
 * playbooks), closeness/priority start at Billet's 3 default. */
export type ImportFieldKey =
  | 'first_name' | 'last_name' | 'preferred_name' | 'company' | 'title'
  | 'email' | 'phone' | 'location' | 'website' | 'notes' | 'tags'

export const IMPORT_FIELDS: { key: ImportFieldKey; label: string }[] = [
  { key: 'first_name', label: 'First name' },
  { key: 'last_name', label: 'Last name' },
  { key: 'preferred_name', label: 'Preferred name' },
  { key: 'company', label: 'Company' },
  { key: 'title', label: 'Role / title' },
  { key: 'email', label: 'Email' },
  { key: 'phone', label: 'Phone' },
  { key: 'location', label: 'Location' },
  { key: 'website', label: 'Website' },
  { key: 'notes', label: 'Notes' },
  { key: 'tags', label: 'Tags' },
]

/** Build the POST body for an imported person from the fields the user kept. */
export function toContactPayload(draft: ImportedContact, keep: Set<ImportFieldKey>): ContactPayload {
  const pick = <K extends ImportFieldKey>(key: K): ImportedContact[K] | null =>
    keep.has(key) ? draft[key] : null
  return {
    first_name: draft.first_name.trim() || 'Unknown',
    last_name: pick('last_name'),
    preferred_name: pick('preferred_name'),
    kind: draft.kind,
    company: pick('company'),
    title: pick('title'),
    email: pick('email'),
    phone: pick('phone'),
    location: pick('location'),
    timezone: null,
    website: pick('website'),
    social: null,
    likes: [], dislikes: [], traits: [],
    notes: pick('notes'),
    closeness: 3,
    priority: 3,
    next_checkin_at: null,
    tags: keep.has('tags') ? draft.tags : [],
  }
}

/* --- Small helpers --------------------------------------------------------- */

const clean = (v: string | null | undefined): string | null => {
  const t = (v ?? '').trim()
  return t ? t : null
}

function firstOf(values: (string | null | undefined)[]): string | null {
  for (const v of values) { const c = clean(v); if (c) return c }
  return null
}

/* --- vCard parsing --------------------------------------------------------- */

interface VCardProp {
  name: string
  params: Record<string, string>
  value: string
}

function unfold(text: string): string[] {
  // RFC 2426/6350: a line starting with a space/tab continues the previous one.
  const lines: string[] = []
  for (const raw of text.split(/\r\n|\n|\r/)) {
    if ((raw.startsWith(' ') || raw.startsWith('\t')) && lines.length) {
      lines[lines.length - 1] += raw.slice(1)
    } else if (raw.trim()) {
      lines.push(raw)
    }
  }
  return lines
}

function parseProp(line: string): VCardProp | null {
  const colon = line.indexOf(':')
  if (colon < 0) return null
  const head = line.slice(0, colon).split(';')
  const name = head[0].split('.').pop()!.toUpperCase() // drop group prefix, e.g. item1.EMAIL
  const params: Record<string, string> = {}
  for (const part of head.slice(1)) {
    const eq = part.indexOf('=')
    if (eq > 0) params[part.slice(0, eq).toUpperCase()] = part.slice(eq + 1).replace(/^"|"$/g, '')
  }
  let value = line.slice(colon + 1)
  // Only quoted-printable values are byte-encoded. A plain CHARSET=UTF-8
  // value is already decoded Unicode by file.text() — decoding it again
  // would corrupt non-ASCII names.
  if ((params.ENCODING || '').toUpperCase() === 'QUOTED-PRINTABLE') {
    value = decodeQuotedPrintable(value)
  }
  // N and ADR are structured: splitStructured handles their escapes.
  // Single pass, so an escaped backslash before an `n` stays a backslash.
  if (!['N', 'ADR'].includes(name)) {
    value = value.replace(/\\(n|[\\,;])/gi, (_, c: string) => (c.toLowerCase() === 'n' ? '\n' : c))
  }
  return { name, params, value }
}

/** Minimal quoted-printable decoder: soft breaks (`=\n`) and =XX bytes, UTF-8. */
function decodeQuotedPrintable(value: string): string {
  const bytes: number[] = []
  for (let i = 0; i < value.length; i++) {
    if (value[i] === '=' && i + 1 < value.length) {
      if (value[i + 1] === '\n' || value[i + 1] === '\r') {
        i += value[i + 1] === '\r' && value[i + 2] === '\n' ? 2 : 1
        continue
      }
      const hex = value.slice(i + 1, i + 3)
      if (/^[0-9A-Fa-f]{2}$/.test(hex)) { bytes.push(parseInt(hex, 16)); i += 2; continue }
    }
    bytes.push(value.charCodeAt(i) & 0xff)
  }
  try { return new TextDecoder('utf-8').decode(new Uint8Array(bytes)) } catch { return value }
}

function splitStructured(value: string): string[] {
  return value.split(';').map((p) => p.trim())
}

function addressLocation(value: string): string | null {
  // ADR: PO box; extended; street; locality; region; postal; country
  const parts = splitStructured(value).map((p) => p.replace(/\\,/g, ',').replace(/\\;/g, ';'))
  const city = parts[2], region = parts[3], country = parts[5]
  return firstOf([city ? [city, region].filter(Boolean).join(', ') : null, country, parts[1] || parts[0]])
}

function parseVCardBlock(lines: string[]): ImportedContact | null {
  const props = lines.map(parseProp).filter((p): p is VCardProp => p !== null)
  const getAll = (name: string) => props.filter((p) => p.name === name)
  const first = (name: string) => getAll(name)[0]?.value

  const n = first('N')
  const nParts = n ? splitStructured(n).map((p) => p.replace(/\\,/g, ',').replace(/\\;/g, ';')) : []
  const [family = '', given = ''] = nParts
  const fn = first('FN')
  let first_name = given
  let last_name = family || null
  if (!first_name && fn) {
    // FN with no N: last word is the family name, rest is the given name.
    const words = fn.trim().split(/\s+/)
    first_name = words.length > 1 ? words.slice(0, -1).join(' ') : fn.trim()
    last_name = words.length > 1 ? words[words.length - 1] : null
  }
  const emails = getAll('EMAIL').map((p) => p.value)
  const tels = getAll('TEL').map((p) => p.value)
  const urls = getAll('URL').map((p) => p.value)
  const orgs = getAll('ORG').map((p) => p.value)
  const titles = getAll('TITLE').map((p) => p.value)
  const addresses = getAll('ADR').map((p) => addressLocation(p.value))
  const nicknames = getAll('NICKNAME').map((p) => p.value)
  const notes = getAll('NOTE').map((p) => p.value)

  const extras: ImportedContact['extras'] = []
  const addExtra = (label: string, value: string) => { const c = clean(value); if (c) extras.push({ label, value: c }) }
  emails.slice(1).forEach((v, i) => addExtra(`Email ${i + 2}`, v))
  tels.slice(1).forEach((v, i) => addExtra(`Phone ${i + 2}`, v))
  urls.slice(1).forEach((v, i) => addExtra(`Website ${i + 2}`, v))
  if (orgs[1]) addExtra('Organisation', orgs[1])
  if (titles[1]) addExtra('Title', titles[1])
  if (addresses[1]) addExtra('Address', addresses[1])
  if (nicknames[1]) addExtra('Nickname', nicknames[1])
  if (notes[1]) addExtra('Note', notes[1])
  // Social profiles are not a Billet field; surface them, don't drop silently.
  for (const p of getAll('X-SOCIALPROFILE')) addExtra('Social', p.value)
  for (const p of getAll('IMPP')) addExtra('Instant message', p.value)

  // A work email/organisation alone shouldn't flip a friend to business; only
  // an explicit WORK param on the primary contact details does.
  const primaryWork = ['EMAIL', 'TEL', 'ADR'].some((name) =>
    getAll(name)[0] && (getAll(name)[0].params.TYPE || '').toUpperCase().includes('WORK'))
  return {
    source: 'vCard',
    first_name,
    last_name,
    preferred_name: firstOf([nicknames[0], first('X-NICKNAME')]),
    kind: primaryWork ? 'business' : 'personal',
    company: firstOf([orgs[0]?.split(';')[0]]),
    title: firstOf([titles[0]]),
    email: firstOf([emails[0]]),
    phone: firstOf([tels[0]]),
    location: firstOf(addresses),
    website: firstOf([urls[0]]),
    notes: firstOf(notes),
    tags: getAll('CATEGORIES').flatMap((p) => p.value.split(',').map((t) => t.trim())).filter(Boolean),
    extras,
    nameless: !first_name && !last_name,
  }
}

export function parseVCard(text: string): ImportedContact[] {
  const out: ImportedContact[] = []
  let block: string[] | null = null
  for (const line of unfold(text)) {
    const prop = parseProp(line)
    if (!prop) continue
    if (prop.name === 'BEGIN' && prop.value.toUpperCase() === 'VCARD') { block = []; continue }
    if (prop.name === 'END' && prop.value.toUpperCase() === 'VCARD' && block) {
      const parsed = parseVCardBlock(block)
      if (parsed) out.push(parsed)
      block = null
      continue
    }
    if (block) block.push(line)
  }
  return out
}

/* --- CSV parsing ------------------------------------------------------------ */

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = [], field = '', inQuotes = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++ } else inQuotes = false
      } else field += ch
    } else if (ch === '"') inQuotes = true
    else if (ch === ',') { row.push(field); field = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(field); field = ''
      if (row.some((c) => c.trim())) rows.push(row)
      row = []
    } else field += ch
  }
  if (field || row.length) { row.push(field); if (row.some((c) => c.trim())) rows.push(row) }
  return rows
}

const CSV_HEADERS: Record<string, keyof Pick<ImportedContact,
  'first_name' | 'last_name' | 'preferred_name' | 'company' | 'title' | 'email' | 'phone' | 'location' | 'website' | 'notes'>> = {
  first: 'first_name', firstname: 'first_name', 'first name': 'first_name', given: 'first_name', givenname: 'first_name',
  last: 'last_name', lastname: 'last_name', 'last name': 'last_name', family: 'last_name', surname: 'last_name',
  nickname: 'preferred_name', 'preferred name': 'preferred_name', preferred: 'preferred_name',
  company: 'company', organisation: 'company', organization: 'company', org: 'company',
  title: 'title', jobtitle: 'title', 'job title': 'title', role: 'title',
  email: 'email', 'e-mail': 'email', email1: 'email', 'work email': 'email', 'home email': 'email', 'personal email': 'email',
  phone: 'phone', telephone: 'phone', mobile: 'phone', cell: 'phone', 'phone number': 'phone', tel: 'phone', 'mobile phone': 'phone', 'cell phone': 'phone', 'work phone': 'phone', 'home phone': 'phone',
  location: 'location', city: 'location', address: 'location', 'work location': 'location', 'home location': 'location',
  website: 'website', url: 'website', homepage: 'website',
  notes: 'notes', note: 'notes', comment: 'notes',
}

export function parseCsv(text: string): ImportedContact[] {
  const rows = parseCsvRows(text.replace(/^﻿/, ''))
  if (rows.length < 2) return []
  const header = rows[0].map((h) => h.trim().toLowerCase())
  const colFor = (key: string) => header.indexOf(key)
  const pick = (row: string[], key: string) => { const i = colFor(key); return i >= 0 ? clean(row[i]) : null }
  return rows.slice(1).map((row) => {
    const get = (field: string) => {
      for (const [alias, target] of Object.entries(CSV_HEADERS)) if (target === field) {
        const v = pick(row, alias); if (v) return v
      }
      return null
    }
    const tags = pick(row, 'tags')?.split(/[;,]/).map((t) => t.trim()).filter(Boolean) ?? []
    const kindRaw = (pick(row, 'kind') || pick(row, 'network') || '').toLowerCase()
    const first = get('first_name') ?? ''
    return {
      source: 'CSV',
      first_name: first,
      last_name: get('last_name'),
      preferred_name: get('preferred_name'),
      kind: (kindRaw === 'business' || kindRaw === 'both' ? kindRaw : 'personal') as Kind,
      company: get('company'), title: get('title'), email: get('email'),
      phone: get('phone'), location: get('location'), website: get('website'),
      notes: get('notes'), tags, extras: [], nameless: !first && !get('last_name'),
    }
  })
}

export function parseContactsFile(text: string): { contacts: ImportedContact[]; format: 'vCard' | 'CSV' | 'unknown' } {
  if (/BEGIN:VCARD/i.test(text)) return { contacts: parseVCard(text), format: 'vCard' }
  const rows = parseCsvRows(text)
  if (rows.length >= 2 && rows[0].some((h) => CSV_HEADERS[h.trim().toLowerCase()])) {
    return { contacts: parseCsv(text), format: 'CSV' }
  }
  return { contacts: [], format: 'unknown' }
}

/* --- Export ------------------------------------------------------------------ */

const escapeVCard = (v: string) => v.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')

/** Fold long lines at 75 octets (RFC 6350 §3.2) so iOS/Android accept the file. */
function foldLine(line: string): string {
  const out: string[] = []
  let rest = line
  while (rest.length > 75) {
    out.push(rest.slice(0, 75))
    rest = ' ' + rest.slice(75)
  }
  out.push(rest)
  return out.join('\r\n')
}

export function contactsToVCard(contacts: Contact[]): string {
  const cards = contacts.map((c) => {
    const lines = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `N;CHARSET=UTF-8:${escapeVCard(c.last_name ?? '')};${escapeVCard(c.first_name)};;;`,
      `FN;CHARSET=UTF-8:${escapeVCard(c.display_name)}`,
    ]
    if (c.preferred_name) lines.push(`NICKNAME;CHARSET=UTF-8:${escapeVCard(c.preferred_name)}`)
    if (c.company) lines.push(`ORG;CHARSET=UTF-8:${escapeVCard(c.company)}`)
    if (c.title) lines.push(`TITLE;CHARSET=UTF-8:${escapeVCard(c.title)}`)
    if (c.email) lines.push(`EMAIL;TYPE=INTERNET:${escapeVCard(c.email)}`)
    if (c.phone) lines.push(`TEL;TYPE=CELL,VOICE:${escapeVCard(c.phone)}`)
    if (c.location) lines.push(`ADR;TYPE=HOME:;;${escapeVCard(c.location)};;;`)
    if (c.website) lines.push(`URL:${escapeVCard(c.website)}`)
    if (c.notes) lines.push(`NOTE;CHARSET=UTF-8:${escapeVCard(c.notes)}`)
    if (c.tags.length) lines.push(`CATEGORIES:${c.tags.map(escapeVCard).join(',')}`)
    lines.push('END:VCARD')
    return lines.map(foldLine).join('\r\n')
  })
  return cards.join('\r\n') + '\r\n'
}

const csvCell = (v: string | null | undefined) => {
  const s = v ?? ''
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function contactsToCsv(contacts: Contact[]): string {
  const header = ['First Name', 'Last Name', 'Preferred Name', 'Kind', 'Company', 'Title', 'Email', 'Phone', 'Location', 'Website', 'Notes', 'Tags']
  const rows = contacts.map((c) => [
    c.first_name, c.last_name, c.preferred_name, c.kind, c.company, c.title,
    c.email, c.phone, c.location, c.website, c.notes, c.tags.join(';'),
  ].map(csvCell).join(','))
  return [header.join(','), ...rows].join('\r\n') + '\r\n'
}
