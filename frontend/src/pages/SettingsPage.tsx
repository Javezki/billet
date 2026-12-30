import { useEffect, useState, type FormEvent } from 'react'
import { api, type LLMSettings, type LLMSettingsPatch, type LLMTestResult, type ModelInfo } from '../api'

/**
 * LLM settings — the one place the local-LLM connection is configured.
 * Server-discovered models come from GET {base}/models; users can also add
 * custom model names (for servers that don't list them) and pick any.
 * Changes persist server-side (SQLite) and take effect immediately.
 */
export default function SettingsPage() {
  const [settings, setSettings] = useState<LLMSettings | null>(null)
  const [models, setModels] = useState<ModelInfo[]>([])
  const [baseUrl, setBaseUrl] = useState('')
  const [model, setModel] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [timeoutS, setTimeoutS] = useState(30)
  const [newModel, setNewModel] = useState('')
  const [busy, setBusy] = useState(false)
  const [test, setTest] = useState<LLMTestResult | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function refresh() {
    try {
      const [s, m] = await Promise.all([api.getLLMSettings(), api.listModels()])
      setSettings(s); setModels(m)
      setBaseUrl(s.base_url); setModel(s.model); setTimeoutS(s.timeout_s)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load settings')
    }
  }
  useEffect(() => { void refresh() }, [])

  async function save(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError(null); setMessage(null); setTest(null)
    try {
      const patch: LLMSettingsPatch = {
        base_url: baseUrl.trim(),
        model: model.trim(),
        timeout_s: timeoutS,
      }
      // Only send the key when the user typed a new one; blank = keep existing.
      if (apiKey.trim()) patch.api_key = apiKey.trim()
      const updated = await api.updateLLMSettings(patch)
      setSettings(updated); setApiKey('')
      setMessage('Settings saved. Changes take effect immediately.')
      void refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings')
    } finally {
      setBusy(false)
    }
  }

  async function selectModel(id: string) {
    setBusy(true); setError(null)
    try {
      const updated = await api.updateLLMSettings({ model: id })
      setSettings(updated); setModel(id)
      void refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to select model')
    } finally {
      setBusy(false)
    }
  }

  async function addCustomModel(e: FormEvent) {
    e.preventDefault()
    const name = newModel.trim()
    if (!name || !settings) return
    setBusy(true); setError(null)
    try {
      const custom = [...settings.custom_models.filter((m) => m.toLowerCase() !== name.toLowerCase()), name]
      await api.updateLLMSettings({ custom_models: custom, model: name })
      setNewModel(''); setModel(name)
      setMessage(`Added “${name}” as a custom model and selected it.`)
      void refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add model')
    } finally {
      setBusy(false)
    }
  }

  async function removeCustomModel(name: string) {
    if (!settings) return
    await api.updateLLMSettings({
      custom_models: settings.custom_models.filter((m) => m !== name),
      ...(settings.model === name ? { model: '' } : {}),
    })
    void refresh()
  }

  async function runTest() {
    setBusy(true); setTest(null); setError(null)
    try {
      setTest(await api.testLLM())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Test request failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="panel anim-in" style={{ maxWidth: 760 }}>
      <h2>Local LLM settings</h2>
      <p className="muted">
        Billet talks to any OpenAI-compatible local server (Ollama, LM Studio, vLLM…)
        via <code>{'{base}/v1/chat/completions'}</code>. Default endpoint is
        <code> http://localhost:8088/v1</code>. Changes are saved on the backend and apply immediately.
      </p>
      {error && <p className="error">{error}</p>}
      {message && <p>{message}</p>}
      {!settings ? <p>Loading…</p> : (
        <form onSubmit={save}>
          <div className="field"><label>Base URL</label>
          <input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="http://localhost:8088/v1" />
          <p className="field-hint">Tip: <code>http://localhost:8088</code> works too — <code>/v1</code> is added automatically.</p></div>

          <div className="field"><label>Active model</label>
          <input value={model} onChange={(e) => setModel(e.target.value)} placeholder="Pick one below, or type a model name" list="model-suggestions" />
          <datalist id="model-suggestions">
            {models.map((m) => <option key={m.id} value={m.id} />)}
          </datalist></div>

          <div className="row">
            <div className="field" style={{ marginBottom: 0 }}>
              <label>API key (optional)</label>
              <input type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)}
                     placeholder={settings.has_api_key ? '•••••••• (set — leave blank to keep)' : 'Leave blank if your server needs no key'} />
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label>Timeout (seconds)</label>
              <input type="number" min={1} max={300} value={timeoutS} onChange={(e) => setTimeoutS(Number(e.target.value))} />
            </div>
          </div>
          <div className="form-actions">
            <button className="primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button>
            <button type="button" onClick={() => void runTest()} disabled={busy}>Test connection</button>
            <button className="ghost" type="button" onClick={() => void refresh()} disabled={busy}>Refresh models</button>
          </div>
          {test && (
            <p className={test.ok ? '' : 'error'}>
              {test.ok ? 'Connected. ' : 'Not connected. '} {test.message}
              {test.latency_ms != null && ` (${test.latency_ms} ms)`}
            </p>
          )}
        </form>
      )}

      <h3 style={{ marginTop: 28 }}>Models</h3>
      {models.length === 0 ? (
        <p className="muted">No models found yet. Check the base URL above, press <strong>Test connection</strong>, then <strong>Refresh models</strong> — or add a custom model below.</p>
      ) : (
        models.map((m) => (
          <div key={m.id} className="model-row">
            <span className="id" style={{ fontWeight: m.selected ? 700 : 400 }}>{m.id}</span>
            <span className="badge">{m.source}</span>
            {m.selected ? <span className="badge">active</span>
              : <button disabled={busy} onClick={() => void selectModel(m.id)}>Use this model</button>}
            {m.source === 'custom' && (
              <button className="danger" disabled={busy} onClick={() => void removeCustomModel(m.id)}>Remove</button>
            )}
          </div>
        ))
      )}

      <form onSubmit={addCustomModel} style={{ marginTop: 16 }}>
        <label>Add a custom model name</label>
        <div className="row">
          <input value={newModel} onChange={(e) => setNewModel(e.target.value)} placeholder="e.g. qwen2.5:14b" />
          <button type="submit" disabled={busy || !newModel.trim()}>Add &amp; select</button>
        </div>
        <p className="muted">Use this for models your server doesn’t list via <code>/models</code>. The name is stored as-is and sent to the server.</p>
      </form>
    </div>
  )
}
