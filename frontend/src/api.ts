/** Typed client for the Billet FastAPI backend (via Vite's /api proxy). */
const BASE = '/api'

export type Kind = 'personal' | 'business' | 'both'
export type Channel = 'in_person' | 'call' | 'email' | 'message' | 'video' | 'event' | 'other'

export interface Contact {
  id: string
  first_name: string
  last_name: string | null
  preferred_name: string | null
  kind: Kind
  company: string | null
  title: string | null
  email: string | null
  phone: string | null
  location: string | null
  timezone: string | null
  website: string | null
  social: Record<string, string> | null
  likes: string[]
  dislikes: string[]
  traits: string[]
  notes: string | null
  closeness: number
  priority: number
  next_checkin_at: string | null
  tags: string[]
  display_name: string
  closeness_tier: string
  last_contact_at: string | null
  created_at: string
  updated_at: string
}

export type ContactPayload = Omit<
  Contact,
  'id' | 'display_name' | 'closeness_tier' | 'last_contact_at' | 'created_at' | 'updated_at'
>

export interface Interaction {
  id: string
  contact_id: string
  occurred_at: string
  channel: Channel
  summary: string | null
  notes: string | null
  created_at: string
}

export type OutreachChannel =
  | 'reddit' | 'blog' | 'github' | 'linkedin' | 'email' | 'event' | 'call' | 'message' // business
  | 'video' | 'in_person' // personal
export type OutreachFocus =
  | 'maintain' | 'deepen' | 'ask' | 'public' // business
  | 'remember' // personal
export type OutreachLens = 'business' | 'personal'

export interface SuggestionItem {
  title: string
  detail: string
  draft: string | null
  rationale: string
  channel: OutreachChannel | null
  timing: string | null
  hook: string | null
  source: 'llm' | 'heuristic'
  needs_review: boolean
}

export interface SuggestionSet {
  contact_id: string
  generated_at: string
  model: string
  suggestions: SuggestionItem[]
  source: 'llm' | 'heuristic'
  playbook: OutreachLens
  status: string
}

export interface LLMSettings {
  base_url: string
  model: string
  has_api_key: boolean
  timeout_s: number
  custom_models: string[]
}

/** PATCH body for /settings/llm — note `api_key` (write-only, never returned). */
export interface LLMSettingsPatch {
  base_url?: string
  model?: string
  api_key?: string
  timeout_s?: number
  custom_models?: string[]
}

export interface ModelInfo {
  id: string
  source: 'server' | 'custom'
  selected: boolean
}

export interface LLMTestResult {
  ok: boolean
  base_url: string
  model: string
  message: string
  latency_ms: number | null
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
  if (!res.ok) {
    let detail = res.statusText
    try {
      detail = (await res.json()).detail ?? detail
    } catch {
      /* keep statusText */
    }
    throw new Error(typeof detail === 'string' ? detail : JSON.stringify(detail))
  }
  return res.status === 204 ? (undefined as T) : (await res.json() as T)
}

export const api = {
  health: () => req<{ status: string; llm_model: string; llm_base_url: string }>('/health'),
  listContacts: (params: { kind?: string; search?: string; sort?: string } = {}) =>
    req<Contact[]>(`/contacts?${new URLSearchParams(params as Record<string, string>)}`),
  getContact: (id: string) => req<Contact>(`/contacts/${id}`),
  createContact: (payload: ContactPayload) =>
    req<Contact>('/contacts', { method: 'POST', body: JSON.stringify(payload) }),
  updateContact: (id: string, patch: Partial<ContactPayload>) =>
    req<Contact>(`/contacts/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  deleteContact: (id: string) => req<void>(`/contacts/${id}`, { method: 'DELETE' }),
  listInteractions: (id: string, limit = 10) =>
    req<Interaction[]>(`/contacts/${id}/interactions?limit=${limit}`),
  addInteraction: (id: string, payload: Omit<Interaction, 'id' | 'contact_id' | 'created_at'>) =>
    req<Interaction>(`/contacts/${id}/interactions`, { method: 'POST', body: JSON.stringify(payload) }),
  generateSuggestions: (id: string, params: { lens?: OutreachLens; focus?: OutreachFocus; channel?: OutreachChannel } = {}) =>
    req<SuggestionSet>(`/contacts/${id}/suggestions?${new URLSearchParams(params as Record<string, string>)}`, { method: 'POST' }),
  latestSuggestions: (id: string) => req<SuggestionSet>(`/contacts/${id}/suggestions`),
  getLLMSettings: () => req<LLMSettings>('/settings/llm'),
  updateLLMSettings: (patch: LLMSettingsPatch) =>
    req<LLMSettings>('/settings/llm', { method: 'PATCH', body: JSON.stringify(patch) }),
  listModels: () => req<ModelInfo[]>('/settings/llm/models'),
  testLLM: () => req<LLMTestResult>('/settings/llm/test', { method: 'POST' }),
}
