import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, type Contact } from '../api'
import ContactForm from '../components/ContactForm'

type KindFilter = 'all' | 'personal' | 'business' | 'both'

export default function HomePage() {
  const [contacts, setContacts] = useState<Contact[]>([])
  const [kind, setKind] = useState<KindFilter>('all')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('priority')
  const [showForm, setShowForm] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    try {
      setError(null)
      setContacts(await api.listContacts({ kind, search, sort }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load contacts')
    }
  }

  useEffect(() => { void load() }, [kind, sort])

  return (
    <>
      <div className="toolbar">
        <div className="grow">
          <label htmlFor="q">Search name or company</label>
          <input id="q" value={search} onChange={(e) => setSearch(e.target.value)}
                 onKeyDown={(e) => e.key === 'Enter' && void load()} placeholder="Type and press Enter" />
        </div>
        <div>
          <label>Network</label>
          <select value={kind} onChange={(e) => setKind(e.target.value as KindFilter)}>
            <option value="all">All networks</option>
            <option value="personal">Personal</option>
            <option value="business">Business</option>
            <option value="both">Both only</option>
          </select>
        </div>
        <div>
          <label>Sort by</label>
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="priority">Priority</option>
            <option value="closeness">Closeness</option>
            <option value="last_contact">Last contact</option>
          </select>
        </div>
        <button onClick={() => void load()}>Refresh</button>
        <button className="primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Close form' : '+ New contact'}
        </button>
      </div>

      {showForm && (
        <div className="panel">
          <h2>New contact</h2>
          <ContactForm
            onCancel={() => setShowForm(false)}
            onSubmit={async (values) => { await api.createContact(values); setShowForm(false); await load() }}
          />
        </div>
      )}

      {error && <p className="error">{error}</p>}
      {contacts.length === 0 && !error && (
        <div className="empty">No contacts yet. Add your first person above — it takes under 10 seconds.</div>
      )}
      <div className="contact-grid">
        {contacts.map((c) => (
          <Link key={c.id} to={`/contacts/${c.id}`} className="card">
            <span className={`badge ${c.kind}`}>{c.kind}</span>
            <h3>{c.display_name}</h3>
            <div className="sub">{[c.title, c.company].filter(Boolean).join(' · ') || '—'}</div>
            <div className="score">Closeness {c.closeness}/10 · Priority {c.priority}/10</div>
            <div className="score">{c.last_contact_at ? `Last contact ${new Date(c.last_contact_at).toLocaleDateString()}` : 'Never logged'}</div>
          </Link>
        ))}
      </div>
      <p className="muted" style={{ marginTop: 16 }}>
        Tip: click a contact to see likes/dislikes/traits and ask the agent for a next step.
      </p>
    </>
  )
}
