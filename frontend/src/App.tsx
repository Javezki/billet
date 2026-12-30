import { useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes } from 'react-router-dom'
import HomePage from './pages/HomePage'
import ContactDetailPage from './pages/ContactDetailPage'
import SettingsPage from './pages/SettingsPage'
import { api } from './api'

export default function App() {
  const [llmModel, setLlmModel] = useState<string | null>(null)

  useEffect(() => {
    api.health().then((h) => setLlmModel(h.llm_model || null)).catch(() => setLlmModel(null))
  }, [])

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link to="/" className="brand">billet<span>.</span></Link>
        <nav>
          <NavLink to="/" end className={({ isActive }) => (isActive ? 'active' : undefined)}>Contacts</NavLink>
          <NavLink to="/settings" className={({ isActive }) => (isActive ? 'active' : undefined)}>⚙ Settings</NavLink>
          <span className={`llm-pill ${llmModel ? 'ok' : 'missing'}`} title="Active local-LLM model">
            {llmModel ? `● ${llmModel}` : '⚠ No model selected'}
          </span>
        </nav>
      </header>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/contacts/:id" element={<ContactDetailPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<p>Not found — <Link to="/">go to contacts</Link></p>} />
      </Routes>
    </div>
  )
}
