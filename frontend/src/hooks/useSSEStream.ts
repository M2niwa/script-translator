import { useState, useRef, useCallback } from 'react'
import type { TranslationRow, SSEMessage, TranslateRequest } from '../types/api'
import { getErrorMessage, isAbortError } from '../types/api'

interface UseSSEStreamOptions {
  /** SSE 流式翻译完成回调 */
  onComplete?: (rows: TranslationRow[]) => void
  /** 进度更新回调 */
  onProgress?: (current: number, total: number, row?: TranslationRow) => void
  /** 错误回调 */
  onError?: (message: string) => void
}

interface SSEStreamState {
  rows: TranslationRow[]
  progress: number
  total: number
  isStreaming: boolean
  error: string | null
}

/**
 * 通用 SSE ReadableStream 解析 hook
 *
 * 消除了 TranslationWorkspace 中 50+ 行重复的流式解析逻辑。
 * handleStartTranslate 和 handleLocalRedo 现在共享此 hook。
 *
 * @example
 * ```tsx
 * const { rows, progress, total, isStreaming, start, abort } = useSSEStream({
 *   onComplete: (rows) => setTranslationRows(rows),
 *   onError: (msg) => message.error(msg),
 * })
 *
 * await start({ lines: parsedLines, target_languages: ['english'], translate_chinese_variants: true })
 * ```
 */
export function useSSEStream(options: UseSSEStreamOptions = {}) {
  const { onComplete, onProgress, onError } = options

  const [state, setState] = useState<SSEStreamState>({
    rows: [],
    progress: 0,
    total: 0,
    isStreaming: false,
    error: null,
  })

  const abortRef = useRef<AbortController | null>(null)

  /** 解析 SSE data 行 */
  const parseSSELine = useCallback((line: string, accumulatedRows: TranslationRow[]): TranslationRow[] => {
    if (!line.startsWith('data: ')) return accumulatedRows

    const data: SSEMessage = JSON.parse(line.slice(6))

    if (data.type === 'progress') {
      setState(prev => ({
        ...prev,
        progress: data.current,
        total: data.total,
      }))
      onProgress?.(data.current, data.total, data.row)

      if (data.row) {
        accumulatedRows.push(data.row)
      }
    } else if (data.type === 'complete') {
      const finalRows = data.rows ?? accumulatedRows
      setState(prev => ({
        ...prev,
        progress: data.total,
        total: data.total,
        rows: finalRows,
        isStreaming: false,
      }))
      onComplete?.(finalRows)
    }

    return accumulatedRows
  }, [onComplete, onProgress])

  /** 核心：读取 ReadableStream 并按 SSE 协议解析 */
  const readStream = useCallback(async (response: Response) => {
    const reader = response.body?.getReader()
    if (!reader) {
      throw new Error('无法读取响应流')
    }

    const decoder = new TextDecoder()
    let buffer = ''
    const allRows: TranslationRow[] = []

    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          parseSSELine(line, allRows)
        }
      }
    } finally {
      reader.releaseLock()
    }

    return allRows
  }, [parseSSELine])

  /** 启动 SSE 流式请求 */
  const start = useCallback(async (body: TranslateRequest) => {
    // 中止上一次请求
    abortRef.current?.abort()

    const controller = new AbortController()
    abortRef.current = controller

    setState(prev => ({
      ...prev,
      isStreaming: true,
      error: null,
      progress: 0,
      total: 0,
    }))

    try {
      const response = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      })

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }

      await readStream(response)
    } catch (err: unknown) {
      if (!isAbortError(err)) {
        const msg = getErrorMessage(err)
        setState(prev => ({ ...prev, isStreaming: false, error: msg }))
        onError?.(msg)
      } else {
        setState(prev => ({ ...prev, isStreaming: false }))
      }
    }
  }, [readStream, onError])

  /** 中止流式请求 */
  const abort = useCallback(() => {
    abortRef.current?.abort()
    setState(prev => ({ ...prev, isStreaming: false }))
  }, [])

  return {
    ...state,
    start,
    abort,
  }
}
