import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, type Contact } from '../api'
import ContactForm from '../components/ContactForm'
import ImportWizard from '../components/ImportWizard'
import { Meters } from '../components/Meters'
import { contactsToCsv, contactsToVCard } from '../lib/contactIo'

type KindFilter = 'all' | 'personal' | 'business' | 'both'

function download(content: string, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = document.createElement('a')
  a.href = url; a.download = filename; a.click()
  URL.revokeObjectURL(url)
}

export default function HomePage() {
  const [contacts, setContacts] = useState<Contact[]>([])
  const [kind, setKind] = useState<KindFilter>('all')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('priority')
  const [showForm, setShowForm] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null)

  async function load(params: { kind?: string; search?: string; sort?: string } = {}) {
    try {
      setError(null)
      setContacts(await api.listContacts({ kind, search, sort, ...params }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load contacts')
    }
  }

  // Search as you type (debounced), instead of Enter-only.
  useEffect(() => {
    if (debounce.current) clearTimeout(debounce.current)
    debounce.current = setTimeout(() => { void load() }, 220)
    return () => { if (debounce.current) clearTimeout(debounce.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, sort, search])

  const counts = {
    all: contacts.length,
    personal: contacts.filter((c) => c.kind === 'personal' || c.kind === 'both').length,
    business: contacts.filter((c) => c.kind === 'business' || c.kind === 'both').length,
  }
  const due = contacts.filter((c) => c.next_checkin_at && new Date(c.next_checkin_at) <= new Date()).length

  return (
    <>
      <div className="page-hero anim-in">
        <h1>Your people, <em>kept close.</em></h1>
        <p>Who they are, what matters to them, and when to reach out — in one place, before the thread goes quiet.</p>
      </div>

      <div className="stats-row anim-in-1" aria-label="Showing summary">
        <div className="stat"><b>{counts.all}</b><span>showing</span></div>
        <div className="stat"><b>{counts.personal}</b><span>personal</span></div>
        <div className="stat"><b>{counts.business}</b><span>business</span></div>
        {due > 0 && <div className="stat"><b>{due}</b><span>check-in{ due === 1 ? '' : 's'} due</span></div>}
      </div>

      <div className="toolbar anim-in-2">
        <div className="grow field" style={{ marginBottom: 0 }}>
          <label htmlFor="q">Search name or company</label>
          <input id="q" value={search} onChange={(e) => setSearch(e.target.value)}
                 placeholder="Start typing…" />
        </div>
        <div className="field" style={{ marginBottom: 0 }}>
          <label>Network</label>
          <select value={kind} onChange={(e) => setKind(e.target.value as KindFilter)}>
            <option value="all">All networks</option>
            <option value="personal">Personal</option>
            <option value="business">Business</option>
            <option value="both">Both only</option>
          </select>
        </div>
        <div className="field" style={{ marginBottom: 0 }}>
          <label>Sort by</label>
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="priority">Priority</option>
            <option value="closeness">Closeness</option>
            <option value="last_contact">Last contact</option>
          </select>
        </div>
        <div className="actions">
          <button className="ghost" onClick={() => void load()}>Refresh</button>
          <button className="ghost" onClick={() => { setShowForm(false); setShowImport((v) => !v) }}
                  aria-expanded={showImport}>Import</button>
          <button className="ghost" disabled={contacts.length === 0}
                  title={contacts.length === 0 ? 'No contacts to export yet' : 'Download all currently shown contacts as a vCard file for iPhone / Android'}
                  onClick={() => download(contactsToVCard(contacts), 'billet-contacts.vcf', 'text/vcard;charset=utf-8')}>Export .vcf</button>
          <button className="ghost" disabled={contacts.length === 0}
                  title={contacts.length === 0 ? 'No contacts to export yet' : 'Download all currently shown contacts as CSV'}
                  onClick={() => download(contactsToCsv(contacts), 'billet-contacts.csv', 'text/csv;charset=utf-8')}>Export CSV</button>
          <button
            type="button"
            className={`primary new-contact${showForm ? ' open' : ''}`}
            aria-expanded={showForm}
            onClick={() => setShowForm(!showForm)}
          >
            <span className="plus" aria-hidden="true">+</span>
            {showForm ? 'Close form' : 'New contact'}
          </button>
        </div>
      </div>

      {showImport && (
        <ImportWizard
          onClose={() => setShowImport(false)}
          onImported={() => { setShowImport(false); void load() }}
        />
      )}

      {showForm && (
        <div className="panel form-panel">
          <h2>New contact</h2>
          <ContactForm
            onCancel={() => setShowForm(false)}
            onSubmit={async (values) => { await api.createContact(values); setShowForm(false); await load() }}
          />
        </div>
      )}

      {error && <p className="error" role="alert">{error}</p>}
      {contacts.length === 0 && !error && (
        <div className="empty">
          {search || kind !== 'all'
            ? 'No one matches that. Try a different search, or add a new contact.'
            : 'No contacts yet. Add your first person above — it takes under ten seconds.'}
        </div>
      )}
      <div className="contact-grid">
        {contacts.map((c) => (
          <Link key={c.id} to={`/contacts/${c.id}`} className="card">
            <span className={`badge ${c.kind}`}>{c.kind}</span>
            <h3>{c.display_name}</h3>
            <div className="sub">{[c.title, c.company].filter(Boolean).join(' · ') || '—'}</div>
            <Meters closeness={c.closeness} priority={c.priority} />
            <div className="meta">
              {c.location ? `${c.location} · ` : ''}
              {c.last_contact_at ? `Last contact ${new Date(c.last_contact_at).toLocaleDateString()}` : 'Never logged'}
            </div>
          </Link>
        ))}
      </div>
      {contacts.length > 0 && (
        <p className="muted" style={{ marginTop: 16 }}>
          Click a contact to see likes, dislikes and traits, and ask the agent for a next step.
        </p>
      )}
    </>
  )
}
