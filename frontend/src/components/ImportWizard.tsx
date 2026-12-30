import { useMemo, useRef, useState, type ReactNode } from 'react'
import { api, type Kind } from '../api'
import {
  IMPORT_FIELDS, parseContactsFile, toContactPayload,
  type ImportedContact, type ImportFieldKey,
} from '../lib/contactIo'

/** One imported person at a time. The user picks which fields to keep for
 * that person — Billet is a relationship ledger, not a phone book dump, so
 * nothing is imported wholesale. All parsing stays in the browser. */

interface PersonState {
  draft: ImportedContact
  keep: Set<ImportFieldKey>
  include: boolean
  done: boolean // reviewed — either kept or skipped on purpose
  imported?: boolean // already POSTed; excluded from every later retry
}

function initialState(draft: ImportedContact): PersonState {
  // Default: keep everything that actually has a value, so a one-tap
  // "Keep" is the common path and dropping a field is a deliberate choice.
  const keep = new Set<ImportFieldKey>()
  for (const f of IMPORT_FIELDS) {
    const v = draft[f.key]
    if (v && (Array.isArray(v) ? v.length > 0 : true)) keep.add(f.key)
  }
  return { draft, keep, include: !draft.nameless, done: false }
}

const displayName = (d: ImportedContact) =>
  [d.first_name, d.last_name].filter(Boolean).join(' ') || 'Unnamed person'

function FieldRow({ label, value, checked, onToggle }: {
  label: string; value: ReactNode; checked: boolean; onToggle: () => void
}) {
  return (
    <li className={`import-field${checked ? ' kept' : ''}`}>
      <input type="checkbox" checked={checked} onChange={onToggle}
        aria-label={`Keep ${label}`} />
      <div className="import-field-body">
        <span className="import-field-label">{label}</span>
        <span className="import-field-value">{value}</span>
      </div>
    </li>
  )
}

export default function ImportWizard({ onClose, onImported }: {
  onClose: () => void
  onImported: () => void
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [people, setPeople] = useState<PersonState[] | null>(null)
  const [index, setIndex] = useState(0)
  const [fileError, setFileError] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  const [finished, setFinished] = useState<{ imported: number; skipped: number } | null>(null)

  const current = people?.[index] ?? null
  const reviewed = people ? people.filter((p) => p.done).length : 0
  const toImport = useMemo(
    () => people?.filter((p) => p.done && p.include && !p.imported && !p.draft.nameless).length ?? 0, [people])

  async function onFile(file: File) {
    setFileError(null)
    try {
      const text = await file.text()
      const { contacts, format } = parseContactsFile(text)
      if (format === 'unknown' || contacts.length === 0) {
        setFileError('That file doesn’t look like a contacts export. Try a .vcf (iOS / Android) or .csv file.')
        return
      }
      setPeople(contacts.map(initialState))
      setIndex(0)
    } catch {
      setFileError('Could not read that file. Try again.')
    }
  }

  const patchCurrent = (patch: Partial<PersonState>) =>
    setPeople((prev) => prev?.map((p, i) => (i === index ? { ...p, ...patch } : p)) ?? prev)

  const toggleField = (key: ImportFieldKey) => {
    const next = new Set(current!.keep)
    if (next.has(key)) next.delete(key); else next.add(key)
    patchCurrent({ keep: next })
  }

  function decide(include: boolean) {
    patchCurrent({ include, done: true })
    if (people && index < people.length - 1) setIndex(index + 1)
  }

  async function importAll() {
    if (!people) return
    setImporting(true)
    let imported = 0
    const skipped = people.filter((p) => p.done && !p.include && !p.imported).length
    for (let i = 0; i < people.length; i++) {
      const p = people[i]
      if (!p.done || !p.include || p.imported || p.draft.nameless) continue
      try {
        await api.createContact(toContactPayload(p.draft, p.keep))
        imported++
        // Mark it imported so a retry after a later failure never re-POSTs it.
        setPeople((prev) => prev?.map((q, j) => (j === i ? { ...q, imported: true } : q)) ?? prev)
      } catch (err) {
        setFileError(`Imported ${imported} so far, then hit an error: ${err instanceof Error ? err.message : 'unknown'}. The people already added are safe — try again and only the rest will be added.`)
        setImporting(false)
        return
      }
    }
    setImporting(false)
    setFinished({ imported, skipped })
    onImported()
  }

  if (finished) {
    return (
      <div className="panel form-panel import-panel">
        <h2>Import complete</h2>
        <p className="import-lede">
          <b>{finished.imported}</b> {finished.imported === 1 ? 'person' : 'people'} added to Billet
          {finished.skipped > 0 && <>, {finished.skipped} left behind on purpose</>}.
          Everyone kept their own choices — no one was imported wholesale.
        </p>
        <div className="form-actions">
          <button type="button" className="primary" onClick={onClose}>Back to your people</button>
        </div>
      </div>
    )
  }

  if (!people) {
    return (
      <div className="panel form-panel import-panel">
        <h2>Import contacts</h2>
        <p className="import-lede">
          Export from <b>iPhone Contacts</b> or <b>Android Contacts</b> (a <code>.vcf</code> file),
          or pick a <code>.csv</code>. Then you’ll review <em>each person one at a time</em> —
          keeping only the fields that matter for that relationship.
        </p>
        <p className="field-hint">
          Your file never leaves this browser. Parsing happens locally; Billet only receives
          the people you approve, field by field.
        </p>
        <input ref={fileRef} type="file" accept=".vcf,.vcard,.csv,text/vcard,text/csv" hidden
          onChange={(e) => { const f = e.target.files?.[0]; if (f) void onFile(f); e.target.value = '' }} />
        <div className="form-actions">
          <button type="button" className="primary" onClick={() => fileRef.current?.click()}>Choose a contacts file</button>
          <button type="button" onClick={onClose}>Cancel</button>
        </div>
        {fileError && <p className="error" role="alert" style={{ marginTop: 14 }}>{fileError}</p>}
      </div>
    )
  }

  if (!current) return null
  const d = current.draft
  const kindLabel: Record<Kind, string> = { personal: 'Personal', business: 'Business', both: 'Both' }

  return (
    <div className="panel form-panel import-panel">
      <div className="import-head">
        <h2>Review each person</h2>
        <span className="import-progress" aria-live="polite">
          Person {index + 1} of {people.length} · {reviewed} reviewed
        </span>
      </div>
      <p className="import-lede">
        Every person gets their own moment here. Keep only what helps you remember
        <em> this</em> person — a work email for a colleague, a nickname for a friend.
        Nothing is imported until you say so.
      </p>

      <div className="import-person anim-in" key={displayName(d) + index}>
        <div className="import-person-head">
          <span className="import-avatar" aria-hidden="true">
            {displayName(d).split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?'}
          </span>
          <div>
            <h3>{displayName(d)}</h3>
            <p className="import-person-meta">
              from {d.source === 'vCard' ? 'iOS / Android export' : 'CSV'} · guessed: {kindLabel[d.kind]}
              <button type="button" className="linklike" onClick={() =>
                patchCurrent({ draft: { ...d, kind: d.kind === 'personal' ? 'business' : 'personal' } })}>
                switch to {d.kind === 'personal' ? 'business' : 'personal'}
              </button>
            </p>
          </div>
        </div>

        {d.nameless && (
          <p className="status err">This card has no name, so Billet can’t keep it as a person.
            It will be skipped — check the source file if you need it.</p>
        )}

        <ul className="import-fields">
          {IMPORT_FIELDS.map((f) => {
            const value = d[f.key]
            const empty = !value || (Array.isArray(value) && value.length === 0)
            return (
              <FieldRow key={f.key} label={f.label} checked={current.keep.has(f.key)}
                onToggle={() => toggleField(f.key)}
                value={empty
                  ? <span className="import-empty">not on this card</span>
                  : Array.isArray(value) ? value.join(', ') : value} />
            )
          })}
        </ul>

        {d.extras.length > 0 && (
          <details className="import-extras">
            <summary>Also on this card — {d.extras.length} extra{d.extras.length === 1 ? '' : 's'} Billet has no home for yet</summary>
            <ul>
              {d.extras.map((x, i) => <li key={i}><b>{x.label}:</b> {x.value}</li>)}
            </ul>
            <p className="field-hint">These are shown, not imported — keeping the primary value above is enough for now.</p>
          </details>
        )}

        <div className="form-actions import-decisions">
          <button type="button" className="ghost" onClick={() => decide(false)} disabled={importing}>
            Leave this person out
          </button>
          <button type="button" className="primary" onClick={() => decide(true)} disabled={d.nameless || importing}>
            Keep this person{current.keep.size ? ` · ${current.keep.size} field${current.keep.size === 1 ? '' : 's'}` : ' · no fields selected'}
          </button>
        </div>
      </div>

      {reviewed === people.length && (
        <div className="import-finish">
          <p className="import-lede">
            All {people.length} reviewed. <b>{toImport}</b> {toImport === 1 ? 'person' : 'people'} to add
            {people.length - toImport > 0 && <>, {people.length - toImport} left out</>}.
          </p>
          <div className="form-actions">
            <button type="button" className="primary new-contact" onClick={() => void importAll()} disabled={importing || toImport === 0}>
              {importing ? 'Adding…' : `Add ${toImport} ${toImport === 1 ? 'person' : 'people'} to Billet`}
            </button>
            <button type="button" onClick={() => { setPeople(null); setIndex(0) }}>Start over</button>
          </div>
          {fileError && <p className="error" role="alert">{fileError}</p>}
        </div>
      )}
      {index > 0 && reviewed < people.length && (
        <div className="form-actions">
          <button type="button" onClick={() => setIndex(index - 1)}>← Back to previous person</button>
        </div>
      )}
    </div>
  )
}
