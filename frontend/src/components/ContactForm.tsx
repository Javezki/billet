import { useState, type FormEvent } from 'react'
import type { Contact, ContactPayload, Kind } from '../api'

export type ContactFormValues = ContactPayload

const empty: ContactPayload = {
  first_name: '', last_name: '', preferred_name: '', kind: 'personal',
  company: '', title: '', email: '', phone: '', location: '', timezone: '',
  website: '', social: null, likes: [], dislikes: [], traits: [],
  notes: '', closeness: 3, priority: 3, next_checkin_at: null, tags: [],
}

/** Parse a comma-separated list field, trimming and dropping empties. */
export function parseListField(raw: string): string[] {
  return raw.split(',').map((s) => s.trim()).filter(Boolean)
}

function toFormValues(contact: Contact | null): ContactPayload {
  if (!contact) return empty
  const { id, display_name, closeness_tier, last_contact_at, created_at, updated_at, ...rest } = contact
  void id; void display_name; void closeness_tier; void last_contact_at; void created_at; void updated_at
  return { ...rest, next_checkin_at: rest.next_checkin_at?.slice(0, 10) ?? null }
}

interface Props {
  initial?: Contact | null
  onSubmit: (values: ContactPayload) => Promise<void> | void
  onCancel?: () => void
  submitLabel?: string
}

export default function ContactForm({ initial, onSubmit, onCancel, submitLabel = 'Save contact' }: Props) {
  const [form, setForm] = useState<ContactPayload>(() => toFormValues(initial ?? null))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const set = <K extends keyof ContactPayload>(key: K, value: ContactPayload[K]) =>
    setForm((f) => ({ ...f, [key]: value }))

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError(null)
    try {
      await onSubmit({
        ...form,
        first_name: form.first_name.trim(),
        last_name: form.last_name?.trim() || null,
        preferred_name: form.preferred_name?.trim() || null,
        company: form.company?.trim() || null,
        title: form.title?.trim() || null,
        email: form.email?.trim() || null,
        phone: form.phone?.trim() || null,
        location: form.location?.trim() || null,
        timezone: form.timezone?.trim() || null,
        website: form.website?.trim() || null,
        notes: form.notes?.trim() || null,
        next_checkin_at: form.next_checkin_at ? new Date(form.next_checkin_at).toISOString() : null,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save contact')
    } finally {
      setBusy(false)
    }
  }

  const listInput = (label: string, key: 'likes' | 'dislikes' | 'traits') => (
    <>
      <label>{label}</label>
      <input
        value={form[key].join(', ')}
        onChange={(e) => set(key, parseListField(e.target.value))}
        placeholder="comma, separated, values"
      />
    </>
  )

  return (
    <form onSubmit={handleSubmit}>
      {error && <p className="error">{error}</p>}
      <div className="row">
        <div><label>First name *</label><input required value={form.first_name} onChange={(e) => set('first_name', e.target.value)} /></div>
        <div><label>Last name</label><input value={form.last_name ?? ''} onChange={(e) => set('last_name', e.target.value)} /></div>
        <div><label>Preferred name</label><input value={form.preferred_name ?? ''} onChange={(e) => set('preferred_name', e.target.value)} /></div>
      </div>
      <div className="row">
        <div>
          <label>Network</label>
          <select value={form.kind} onChange={(e) => set('kind', e.target.value as Kind)}>
            <option value="personal">Personal</option>
            <option value="business">Business</option>
            <option value="both">Both</option>
          </select>
        </div>
        <div><label>Company</label><input value={form.company ?? ''} onChange={(e) => set('company', e.target.value)} /></div>
        <div><label>Role / title</label><input value={form.title ?? ''} onChange={(e) => set('title', e.target.value)} /></div>
      </div>
      <div className="row">
        <div><label>Email</label><input type="email" value={form.email ?? ''} onChange={(e) => set('email', e.target.value)} /></div>
        <div><label>Phone</label><input value={form.phone ?? ''} onChange={(e) => set('phone', e.target.value)} /></div>
        <div><label>Location</label><input value={form.location ?? ''} onChange={(e) => set('location', e.target.value)} /></div>
        <div><label>Timezone</label><input value={form.timezone ?? ''} onChange={(e) => set('timezone', e.target.value)} /></div>
      </div>
      <div className="row">
        <div>
          <label>Closeness (0–10) — how close you are</label>
          <input type="number" min={0} max={10} value={form.closeness} onChange={(e) => set('closeness', Number(e.target.value))} />
        </div>
        <div>
          <label>Priority (0–10) — importance to your network</label>
          <input type="number" min={0} max={10} value={form.priority} onChange={(e) => set('priority', Number(e.target.value))} />
        </div>
        <div><label>Next check-in</label><input type="date" value={form.next_checkin_at?.slice(0, 10) ?? ''} onChange={(e) => set('next_checkin_at', e.target.value || null)} /></div>
      </div>
      {listInput('Likes', 'likes')}
      {listInput('Dislikes', 'dislikes')}
      {listInput('Traits', 'traits')}
      <label>Notes</label>
      <textarea rows={4} value={form.notes ?? ''} onChange={(e) => set('notes', e.target.value)} />
      <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
        <button type="submit" className="primary" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
        {onCancel && <button type="button" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  )
}
