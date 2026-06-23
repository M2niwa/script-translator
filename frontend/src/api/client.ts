import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  timeout: 120000,
})

// ─── Config ────────────────────────────────────────────
export const getConfig = () => api.get('/config')
export const saveConfig = (data: any) => api.post('/config', data)
export const testConfig = (data: any) => api.post('/config/test', data)

// ─── Parse ─────────────────────────────────────────────
export const parseScript = (text: string) => api.post('/parse', { text })

// ─── Translate ─────────────────────────────────────────
export const translateScript = (data: any) =>
  api.post('/translate', data, {
    responseType: 'stream',
    headers: { Accept: 'text/event-stream' },
  })

// ─── Redo ──────────────────────────────────────────────
export const redoTranslation = (data: any) => api.post('/redo', data)

// ─── Export ────────────────────────────────────────────
export const exportData = (data: any) =>
  api.post('/export', data, { responseType: 'blob' })

// ─── Characters ────────────────────────────────────────
export const getCharacters = () => api.get('/characters')
export const createCharacter = (data: any) => api.post('/characters', data)
export const updateCharacter = (id: number, data: any) => api.put(`/characters/${id}`, data)
export const deleteCharacter = (id: number) => api.delete(`/characters/${id}`)

// ─── Templates ─────────────────────────────────────────
export const getTemplates = () => api.get('/templates')
export const createTemplate = (data: any) => api.post('/templates', data)
export const updateTemplate = (id: number, data: any) => api.put(`/templates/${id}`, data)
export const deleteTemplate = (id: number) => api.delete(`/templates/${id}`)
