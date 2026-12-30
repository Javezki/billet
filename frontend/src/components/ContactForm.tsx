import { useState, type FormEvent } from 'react'
import type { Contact, ContactPayload } from '../api'
import { formatPhone, isPhoneComplete } from '../lib/format'
import { timezoneForLocation } from '../lib/cities'
import ChipInput from './ChipInput'
import LocationInput from './LocationInput'

export type ContactFormValues = ContactPayload

const empty: ContactPayload = {
  first_name: '', last_name: '', preferred_name: '', kind: 'personal',
  company: '', title: '', email: '', phone: '', location: '', timezone: '',
  website: '', social: null, likes: [], dislikes: [], traits: [],
  notes: '', closeness: 3, priority: 3, next_checkin_at: null, tags: [],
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
  const [phoneTouched, setPhoneTouched] = useState(false)

  const set = <K extends keyof ContactPayload>(key: K, value: ContactPayload[K]) =>
    setForm((f) => ({ ...f, [key]: value }))

  const setPhone = (raw: string) => set('phone', formatPhone(raw))

  // A picked (or recognised) city fills the timezone; free-text edits that no
  // longer match a known city leave a manually-set timezone alone.
  const onCityPick = (timezone: string) => set('timezone', timezone)
  const onLocationText = (value: string) => {
    const tz = timezoneForLocation(value)
    setForm((f) => ({ ...f, location: value, ...(tz ? { timezone: tz } : {}) }))
  }

  const phoneInvalid = phoneTouched && !isPhoneComplete(form.phone)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setPhoneTouched(true)
    if (!isPhoneComplete(form.phone)) { setError('Phone number looks incomplete — check the digits, or clear the field.'); return }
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

  return (
    <form onSubmit={handleSubmit} noValidate>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row">
        <div className="field"><label>First name *</label>
          <input required value={form.first_name} onChange={(e) => set('first_name', e.target.value)} /></div>
        <div className="field"><label>Last name</label>
          <input value={form.last_name ?? ''} onChange={(e) => set('last_name', e.target.value)} /></div>
        <div className="field"><label>Preferred name</label>
          <input value={form.preferred_name ?? ''} onChange={(e) => set('preferred_name', e.target.value)} /></div>
      </div>
      <div className="row">
        <div className="field">
          <label>Network</label>
          <select value={form.kind} onChange={(e) => set('kind', e.target.value as ContactPayload['kind'])}>
            <option value="personal">Personal</option>
            <option value="business">Business</option>
            <option value="both">Both</option>
          </select>
        </div>
        <div className="field"><label>Company</label>
          <input value={form.company ?? ''} onChange={(e) => set('company', e.target.value)} /></div>
        <div className="field"><label>Role / title</label>
          <input value={form.title ?? ''} onChange={(e) => set('title', e.target.value)} /></div>
      </div>
      <div className="row">
        <div className="field"><label>Email</label>
          <input type="email" value={form.email ?? ''} onChange={(e) => set('email', e.target.value)} /></div>
        <div className="field">
          <label>Phone</label>
          <input type="tel" inputMode="tel" autoComplete="tel" value={form.phone ?? ''}
            onChange={(e) => setPhone(e.target.value)}
            onBlur={() => setPhoneTouched(true)}
            placeholder="(555) 123-4567" aria-invalid={phoneInvalid || undefined} />
          {phoneInvalid && <p className="field-hint error">That number looks short — add a few more digits.</p>}
        </div>
        <div className="field"><label>Timezone</label>
          <input list="iana-timezones" value={form.timezone ?? ''}
            onChange={(e) => set('timezone', e.target.value)}
            placeholder="America/New_York" />
          <datalist id="iana-timezones">
            {Intl.supportedValuesOf('timeZone').map((tz) => <option key={tz} value={tz} />)}
          </datalist>
          <p className="field-hint">Auto-filled when you pick a city; change it freely.</p>
        </div>
      </div>
      <div className="row">
        <div className="field" style={{ flex: 2, minWidth: 240 }}>
          <LocationInput location={form.location ?? ''} onChange={onLocationText}
            onCityPick={(city) => onCityPick(city.timezone)} />
        </div>
        <div className="field"><label>Website</label>
          <input value={form.website ?? ''} onChange={(e) => set('website', e.target.value)} /></div>
      </div>
      <div className="row">
        <div className="field">
          <label>Closeness (0–10) — how close you are</label>
          <input type="number" min={0} max={10} value={form.closeness}
            onChange={(e) => set('closeness', Number(e.target.value))} />
        </div>
        <div className="field">
          <label>Priority (0–10) — importance to your network</label>
          <input type="number" min={0} max={10} value={form.priority}
            onChange={(e) => set('priority', Number(e.target.value))} />
        </div>
        <div className="field"><label>Next check-in</label>
          <input type="date" value={form.next_checkin_at?.slice(0, 10) ?? ''}
            onChange={(e) => set('next_checkin_at', e.target.value || null)} /></div>
      </div>

      <ChipInput label="Likes" id="likes" value={form.likes} tone="good"
        onChange={(v) => set('likes', v)} placeholder="e.g. espresso, trail running"
        hint="Press Enter or comma to add. Paste a comma-separated list to add several at once." />
      <ChipInput label="Dislikes" id="dislikes" value={form.dislikes} tone="bad"
        onChange={(v) => set('dislikes', v)} placeholder="e.g. loud parties" />
      <ChipInput label="Traits" id="traits" value={form.traits}
        onChange={(v) => set('traits', v)} placeholder="e.g. thoughtful, early riser" />
      <ChipInput label="Tags" id="tags" value={form.tags}
        onChange={(v) => set('tags', v)} placeholder="e.g. hiking, alumni" />

      <div className="field"><label>Notes</label>
        <textarea rows={4} value={form.notes ?? ''} onChange={(e) => set('notes', e.target.value)} /></div>
      <div className="form-actions">
        <button type="submit" className="primary" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
        {onCancel && <button type="button" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  )
}
