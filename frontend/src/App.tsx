import { useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes } from 'react-router-dom'
import HomePage from './pages/HomePage'
import ContactDetailPage from './pages/ContactDetailPage'
import SettingsPage from './pages/SettingsPage'
import { api } from './api'
import { animationsEnabled, loadPrefs, savePrefs, type AnimPref, type Prefs } from './lib/prefs'

export function usePrefs(): [Prefs, (patch: Partial<Prefs>) => void] {
  const [prefs, setPrefs] = useState<Prefs>(() => loadPrefs())
  useEffect(() => {
    document.documentElement.classList.toggle('animations-off', !animationsEnabled(prefs.animations))
  }, [prefs.animations])
  const update = (patch: Partial<Prefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch }
      savePrefs(next)
      return next
    })
  }
  return [prefs, update]
}

function AnimToggle({ value, onChange }: { value: AnimPref; onChange: (v: AnimPref) => void }) {
  const enabled = animationsEnabled(value)
  return (
    <button
      type="button"
      className="anim-toggle"
      aria-pressed={enabled}
      title={value === 'auto' ? 'Animations follow your system setting — click to turn them off' : 'Animations are off — click to turn them on'}
      onClick={() => onChange(enabled ? 'off' : 'on')}
    >
      <span className="switch" aria-hidden="true" />
      {enabled ? 'Animations on' : 'Animations off'}
    </button>
  )
}

export default function App() {
  const [llmModel, setLlmModel] = useState<string | null>(null)
  const [prefs, setPrefs] = usePrefs()

  useEffect(() => {
    api.health().then((h) => setLlmModel(h.llm_model || null)).catch(() => setLlmModel(null))
  }, [])

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link to="/" className="brand">billet<span>.</span></Link>
        <nav>
          <AnimToggle value={prefs.animations} onChange={(animations) => setPrefs({ animations })} />
          <NavLink to="/" end className={({ isActive }) => (isActive ? 'active' : undefined)}>Contacts</NavLink>
          <NavLink to="/settings" className={({ isActive }) => (isActive ? 'active' : undefined)}>Settings</NavLink>
          <span className={`llm-pill ${llmModel ? 'ok' : 'missing'}`} title="Active local-LLM model">
            <span className="dot" aria-hidden="true" />
            {llmModel ?? 'No model selected'}
          </span>
        </nav>
      </header>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/contacts/:id" element={<ContactDetailPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<div className="empty">That page doesn’t exist. <Link to="/">Back to contacts</Link></div>} />
      </Routes>
    </div>
  )
}
