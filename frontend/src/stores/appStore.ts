import { create } from 'zustand'

export interface ScriptLine {
  index: number
  scene: string
  character: string
  original_text: string
  line_type: string
}

export interface TranslationRow {
  index: number
  character_name: string
  source_text: string
  line_type: string
  translations: Record<string, string>
}

export interface Character {
  id?: number
  name: string
  alias: string
  profile: string
  background: string
  speech_style: string
}

export interface Template {
  id?: number
  name: string
  description: string
  config: any
}

interface AppState {
  // Script
  rawScript: string
  parsedLines: ScriptLine[]
  setRawScript: (text: string) => void
  setParsedLines: (lines: ScriptLine[]) => void

  // Translation
  translationRows: TranslationRow[]
  isTranslating: boolean
  translateProgress: number
  translateTotal: number
  setTranslationRows: (rows: TranslationRow[]) => void
  updateTranslationRow: (index: number, translations: Record<string, string>) => void
  setIsTranslating: (v: boolean) => void
  setTranslateProgress: (current: number, total: number) => void

  // Config
  apiConfig: {
    provider: string
    base_url: string
    api_key: string
    model_name: string
    temperature: number
    max_concurrency: number
  }
  setApiConfig: (config: Partial<AppState['apiConfig']>) => void

  // Characters
  characters: Character[]
  setCharacters: (chars: Character[]) => void

  // Templates
  templates: Template[]
  setTemplates: (templates: Template[]) => void

  // Active language columns
  activeLanguages: string[]
  setActiveLanguages: (langs: string[]) => void
}

export const useAppStore = create<AppState>((set) => ({
  rawScript: '',
  parsedLines: [],
  setRawScript: (text) => set({ rawScript: text }),
  setParsedLines: (lines) => set({ parsedLines: lines }),

  translationRows: [],
  isTranslating: false,
  translateProgress: 0,
  translateTotal: 0,
  setTranslationRows: (rows) => set({ translationRows: rows }),
  updateTranslationRow: (index, translations) =>
    set((state) => ({
      translationRows: state.translationRows.map((row) =>
        row.index === index
          ? { ...row, translations: { ...row.translations, ...translations } }
          : row
      ),
    })),
  setIsTranslating: (v) => set({ isTranslating: v }),
  setTranslateProgress: (current, total) => set({ translateProgress: current, translateTotal: total }),

  apiConfig: {
    provider: 'openai',
    base_url: 'https://api.openai.com/v1',
    api_key: '',
    model_name: 'gpt-4o',
    temperature: 0.3,
    max_concurrency: 5,
  },
  setApiConfig: (config) =>
    set((state) => ({ apiConfig: { ...state.apiConfig, ...config } })),

  characters: [],
  setCharacters: (chars) => set({ characters: chars }),

  templates: [],
  setTemplates: (templates) => set({ templates }),

  activeLanguages: ['english', 'japanese', 'french', 'russian', 'spanish', 'italian', 'tagalog'],
  setActiveLanguages: (langs) => set({ activeLanguages: langs }),
}))
