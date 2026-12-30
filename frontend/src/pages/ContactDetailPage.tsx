import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, type Contact, type Interaction, type SuggestionSet, type Channel } from '../api'
import ContactForm from '../components/ContactForm'
import { Meters } from '../components/Meters'

const CHANNELS: Channel[] = ['in_person', 'call', 'email', 'message', 'video', 'event', 'other']

function ChipList({ label, items, kind }: { label: string; items: string[]; kind?: 'good' | 'bad' }) {
  return (
    <div>
      <h3>{label}</h3>
      {items.length ? (
        <div className="chips">{items.map((i) => <span key={i} className={`chip ${kind ?? ''}`}>{i}</span>)}</div>
      ) : <p className="muted">None recorded yet.</p>}
    </div>
  )
}

export default function ContactDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [contact, setContact] = useState<Contact | null>(null)
  const [interactions, setInteractions] = useState<Interaction[]>([])
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [suggestions, setSuggestions] = useState<SuggestionSet | null>(null)
  const [suggesting, setSuggesting] = useState(false)
  const [suggestError, setSuggestError] = useState<string | null>(null)
  const [form, setForm] = useState({ occurred_at: new Date().toISOString().slice(0, 16), channel: 'in_person' as Channel, summary: '', notes: '' })

  async function load() {
    if (!id) return
    try {
      setError(null)
      const [c, list] = await Promise.all([api.getContact(id), api.listInteractions(id)])
      setContact(c); setInteractions(list)
      try { setSuggestions(await api.latestSuggestions(id)) } catch { setSuggestions(null) }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load contact')
    }
  }
  useEffect(() => { void load() }, [id])

  async function askAgent() {
    if (!id) return
    setSuggesting(true); setSuggestError(null)
    try {
      setSuggestions(await api.generateSuggestions(id))
    } catch (err) {
      setSuggestError(err instanceof Error ? err.message : 'Agent unavailable')
    } finally {
      setSuggesting(false)
    }
  }

  async function addInteraction(e: FormEvent) {
    e.preventDefault()
    if (!id) return
    await api.addInteraction(id, { occurred_at: new Date(form.occurred_at).toISOString(), channel: form.channel, summary: form.summary || null, notes: form.notes || null })
    setForm((f) => ({ ...f, summary: '', notes: '' }))
    await load()
  }

  if (error) return <div className="empty"><p className="error">{error}</p><Link to="/">← Back to contacts</Link></div>
  if (!contact) return <p className="muted">Loading…</p>

  return (
    <>
      <Link className="back-link" to="/">← All contacts</Link>
      {editing ? (
        <div className="panel">
          <h2>Edit {contact.display_name}</h2>
          <ContactForm initial={contact} submitLabel="Save changes" onCancel={() => setEditing(false)}
            onSubmit={async (values) => { await api.updateContact(contact.id, values); setEditing(false); await load() }} />
        </div>
      ) : (
        <div className="panel anim-in">
          <div className="detail-head">
            <div>
              <span className={`badge ${contact.kind}`}>{contact.kind}</span>
              <h2>{contact.display_name}</h2>
              <p className="muted" style={{ margin: 0 }}>
                {[contact.title, contact.company].filter(Boolean).join(' · ') || 'No role or company yet'}
              </p>
              <div className="detail-facts">
                {contact.location && <span>📍 {contact.location}{contact.timezone ? ` · ${contact.timezone}` : ''}</span>}
                {contact.email && <span>✉ {contact.email}</span>}
                {contact.phone && <span>☎ {contact.phone}</span>}
                {contact.website && <span>{contact.website}</span>}
              </div>
            </div>
            <div style={{ minWidth: 240 }}>
              <Meters closeness={contact.closeness} priority={contact.priority} />
              <p className="muted" style={{ margin: '10px 0 0' }}>
                {contact.closeness_tier} · last contact {contact.last_contact_at ? new Date(contact.last_contact_at).toLocaleDateString() : 'never logged'}
              </p>
            </div>
          </div>
          <ChipList label="Likes" items={contact.likes} kind="good" />
          <ChipList label="Dislikes" items={contact.dislikes} kind="bad" />
          <ChipList label="Traits" items={contact.traits} />
          {contact.notes && <><h3>Notes</h3><p>{contact.notes}</p></>}
          <div className="form-actions">
            <button onClick={() => setEditing(true)}>Edit</button>
            <button className="danger" onClick={async () => { if (confirm(`Delete ${contact.display_name}?`)) { await api.deleteContact(contact.id); navigate('/') } }}>Delete</button>
          </div>
        </div>
      )}

      <div className="panel">
        <h2>Agent suggestions</h2>
        <p className="muted">Asks your local LLM for concrete next steps based on likes, dislikes, traits and recent interactions.</p>
        <button className="primary" onClick={() => void askAgent()} disabled={suggesting}>
          {suggesting ? 'Thinking…' : suggestions ? 'Ask again' : 'Suggest next steps'}
        </button>
        {suggestError && <p className="error">Agent unavailable: {suggestError} — check Settings.</p>}
        {suggestions && (
          <>
            <p className="muted">Generated {new Date(suggestions.generated_at).toLocaleString()} · model: {suggestions.model}</p>
            {suggestions.suggestions.map((s, i) => (
              <div key={i} className="suggestion">
                <h4>{s.title}</h4><p style={{ margin: '4px 0' }}>{s.detail}</p>
                {s.rationale && <p className="muted">{s.rationale}</p>}
                {s.draft && <div className="draft">{s.draft}</div>}
              </div>
            ))}
          </>
        )}
      </div>

      <div className="panel">
        <h2>Log an interaction</h2>
        <form onSubmit={addInteraction}>
          <div className="row">
            <div><label>When</label><input type="datetime-local" required value={form.occurred_at} onChange={(e) => setForm({ ...form, occurred_at: e.target.value })} /></div>
            <div><label>Channel</label>
              <select value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value as Channel })}>
                {CHANNELS.map((c) => <option key={c} value={c}>{c.replace('_', ' ')}</option>)}
              </select>
            </div>
          </div>
          <label>Summary</label>
          <input value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} placeholder="e.g. Coffee — talked about the team relocating" />
          <label>Notes</label>
          <textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          <div style={{ marginTop: 12 }}><button className="primary" type="submit">Log interaction</button></div>
        </form>
      </div>

      <div className="panel">
        <h2>History</h2>
        {interactions.length === 0 && <p className="muted">No interactions logged yet.</p>}
        {interactions.map((i) => (
          <div className="history-item" key={i.id}>
            <time>{new Date(i.occurred_at).toLocaleDateString()}</time>
            <div><span className="channel">{i.channel.replace('_', ' ')}</span><br />{i.summary || i.notes || '(no summary)'}</div>
          </div>
        ))}
      </div>
    </>
  )
}
