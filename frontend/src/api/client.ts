import type { AxiosResponse } from 'axios'
import axios from 'axios'
import type {
  ConfigResponse,
  ConfigTestResponse,
  ConfigTestRequest,
  ParseResponse,
  Character,
  Template,
  ExportRequest,
  RedoRequest,
  ProviderPreset,
} from '../types/api'

const api = axios.create({
  baseURL: '/api',
  timeout: 120000,
})

// ─── 响应拦截器：自动 unwrap response.data ──────────────────
// 所有 api.get/post/put/delete 返回的直接就是后端数据，不再是 AxiosResponse

api.interceptors.response.use(
  (response: AxiosResponse) => response.data,
  (error: unknown) => Promise.reject(error),
)

// ─── Config ────────────────────────────────────────────────

export const getConfig = (): Promise<ConfigResponse> =>
  api.get('/config')

export const saveConfig = (data: Partial<ConfigResponse>): Promise<{ status: string }> =>
  api.post('/config', data)

export const testConfig = (data: ConfigTestRequest): Promise<ConfigTestResponse> =>
  api.post('/config/test', data)

export const getProviders = (): Promise<ProviderPreset[]> =>
  api.get('/providers')

// ─── Parse ─────────────────────────────────────────────────

export const parseScript = (text: string): Promise<ParseResponse> =>
  api.post('/parse', { text })

// ─── Translate ─────────────────────────────────────────────
// 返回原始 fetch Response，不经过 axios 拦截器

export const translateScript = (data: {
  lines: { index: number; scene: string; character: string; original_text: string; line_type: string }[]
  target_languages: string[]
  translate_chinese_variants: boolean
}): ReturnType<typeof fetch> =>
  fetch('/api/translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })

// ─── Redo ──────────────────────────────────────────────────

export const redoTranslation = (data: RedoRequest): Promise<{ status: string }> =>
  api.post('/redo', data)

// ─── Export ────────────────────────────────────────────────

export const exportData = (data: ExportRequest): Promise<Blob> =>
  api.post('/export', data, { responseType: 'blob' })

// ─── Characters ────────────────────────────────────────────

export const getCharacters = (): Promise<Character[]> =>
  api.get('/characters')

export const createCharacter = (data: Omit<Character, 'id'>): Promise<Character> =>
  api.post('/characters', data)

export const updateCharacter = (id: number, data: Partial<Character>): Promise<Character> =>
  api.put(`/characters/${id}`, data)

export const deleteCharacter = (id: number): Promise<{ status: string }> =>
  api.delete(`/characters/${id}`)

// ─── Templates ─────────────────────────────────────────────

export const getTemplates = (): Promise<Template[]> =>
  api.get('/templates')

export const createTemplate = (data: Omit<Template, 'id'>): Promise<Template> =>
  api.post('/templates', data)

export const updateTemplate = (id: number, data: Partial<Template>): Promise<Template> =>
  api.put(`/templates/${id}`, data)

export const deleteTemplate = (id: number): Promise<{ status: string }> =>
  api.delete(`/templates/${id}`)
