// ============================================================
// script-translator 全局类型定义
// 消除所有 `any`，为 API、Store、组件提供完整类型约束
// ============================================================

// ─── 核心数据模型 ──────────────────────────────────────────

/** 剧本解析后的单行结构化数据 */
export interface ScriptLine {
  index: number
  scene: string
  character: string
  original_text: string
  line_type: LineType
}

/** 台词行类型 */
export type LineType = 'dialogue' | 'action' | 'stage_direction' | 'scene_transition' | 'sound'

/** 翻译结果单行 */
export interface TranslationRow {
  index: number
  character_name: string
  source_text: string
  line_type: LineType
  translations: Record<LanguageCode, string>
}

/** 支持的目标语言 */
export type LanguageCode =
  | 'character_name_en'
  | 'simplified_chinese'
  | 'traditional_chinese'
  | 'english'
  | 'japanese'
  | 'french'
  | 'russian'
  | 'spanish'
  | 'italian'
  | 'tagalog'

/** 角色档案 */
export interface Character {
  id?: number
  name: string
  alias: string
  profile: string
  background: string
  speech_style: string
}

/** 翻译模板 */
export interface Template {
  id?: number
  name: string
  description: string
  config: TemplateConfig
}

export interface TemplateConfig {
  activeLanguages: LanguageCode[]
  exportFormat: 'xlsx' | 'csv'
}

// ─── API 配置 ──────────────────────────────────────────────

export interface ApiConfig {
  provider: string
  base_url: string
  api_key: string
  model_name: string
  temperature: number
  max_concurrency: number
}

export interface ProviderPreset {
  key: string
  label: string
  base_url: string
  models: string[]
  provider_type: 'openai_compatible' | 'anthropic' | 'gemini'
  help_text: string
}

// ─── API 请求体 ────────────────────────────────────────────

export interface TranslateRequest {
  lines: ScriptLine[]
  target_languages: LanguageCode[]
  translate_chinese_variants: boolean
}

export interface RedoRequest {
  row_indices?: number[]
  target_languages?: LanguageCode[]
  full_redo?: boolean
}

export interface ExportRequest {
  rows: TranslationRow[]
  format: 'xlsx' | 'csv'
}

export interface ConfigTestRequest {
  provider: string
  base_url: string
  api_key: string
  model_name: string
}

// ─── API 响应体 ────────────────────────────────────────────

export interface ParseResponse {
  lines: ScriptLine[]
  total_lines: number
}

export interface ConfigTestResponse {
  status: 'ok' | 'error'
  model?: string
  message?: string
}

export interface ConfigResponse extends ApiConfig {}

/** SSE 流式推送的单条消息 */
export type SSEMessage =
  | { type: 'progress'; current: number; total: number; row?: TranslationRow }
  | { type: 'complete'; total: number; rows?: TranslationRow[] }

// ─── SSE Hook 类型 ─────────────────────────────────────────

export interface SSEStreamState {
  progress: number
  total: number
  rows: TranslationRow[]
  isStreaming: boolean
  error: string | null
}

export interface SSEStreamResult extends SSEStreamState {
  abort: () => void
  start: (body: TranslateRequest) => void
}

// ─── 表格相关 ──────────────────────────────────────────────

export interface ColumnHeader {
  key: LanguageCode | 'index' | 'selection'
  title: string
  width?: number
  minWidth?: number
}

export type ExportFormat = 'xlsx' | 'csv'

// ─── 通用工具类型 ──────────────────────────────────────────

/** 安全的错误提取（替代 `catch (err: any)`） */
export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  if (typeof error === 'string') return error
  return '未知错误'
}

/** 判断是否为 AbortError */
export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}
