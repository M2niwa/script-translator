import { useState, useCallback } from 'react'
import { Card, message } from 'antd'
import { useAppStore } from '../stores/appStore'
import { useSSEStream } from '../hooks/useSSEStream'
import { redoTranslation, exportData, createTemplate } from '../api/client'
import { getErrorMessage } from '../types/api'
import type { LanguageCode, TranslationRow, ExportFormat, TranslateRequest } from '../types/api'

import TranslationToolbar from './TranslationToolbar'
import TranslationActions from './TranslationActions'
import TranslationTable from './TranslationTable'
import TemplateSaveModal from './TemplateSaveModal'

/**
 * 翻译工作区 — 编排组件（重构后 ~100 行，原 396 行）
 *
 * 职责：组合子组件 + 管理页面级状态 + 编排业务流程
 * SSE 流解析 → useSSEStream hook
 * 工具栏 → TranslationToolbar
 * 操作栏 → TranslationActions
 * 表格 → TranslationTable
 * 模板弹窗 → TemplateSaveModal
 */
export default function TranslationWorkspace() {
  const {
    parsedLines, translationRows, setTranslationRows, updateTranslationRow,
    activeLanguages, setActiveLanguages, apiConfig,
  } = useAppStore()

  // ─── 页面级本地状态 ────────────────────────────────────

  const [selectedRowKeys, setSelectedRowKeys] = useState<number[]>([])
  const [selectedLang, setSelectedLang] = useState<string>('english')
  const [templateModalOpen, setTemplateModalOpen] = useState(false)

  // ─── SSE 流式翻译 hook ──────────────────────────────────

  const {
    rows: streamRows,
    progress,
    total,
    isStreaming,
    start: startStream,
    abort: abortStream,
  } = useSSEStream({
    onComplete: (rows) => {
      setTranslationRows(rows)
      message.success(`翻译完成，共 ${rows.length} 项`)
    },
    onError: (msg) => {
      message.error('翻译出错: ' + msg)
    },
  })

  // 同步流式行到 store
  // useSSEStream 内部维护 rows，这里每次 progress 时同步给 store 用于实时渲染
  // 注意：此 effect 在父组件里通过 onProgress 触发 setTranslationRows
  const handleProgress = useCallback((_current: number, _total: number, row?: TranslationRow) => {
    if (row) {
      setTranslationRows([...streamRows, row])
    }
  }, [streamRows, setTranslationRows])

  // ─── 业务操作 ──────────────────────────────────────────

  const handleStartTranslate = useCallback(() => {
    if (parsedLines.length === 0) {
      message.warning('请先在"剧本输入"页面解析剧本')
      return
    }

    startStream({
      lines: parsedLines,
      target_languages: activeLanguages,
      translate_chinese_variants: true,
    })
  }, [parsedLines, activeLanguages, startStream])

  const handleLocalRedo = useCallback(async () => {
    if (selectedRowKeys.length === 0) {
      message.warning('请先选择要重做的行')
      return
    }
    try {
      await redoTranslation({
        row_indices: selectedRowKeys,
        target_languages: [selectedLang as LanguageCode],
        full_redo: false,
      })
      message.success('已清除指定缓存，将重新翻译选中行')

      // 重新翻译选中的行
      const remainingLines = parsedLines.filter(l => selectedRowKeys.includes(l.index))
      const translateBody: TranslateRequest = {
        lines: remainingLines,
        target_languages: [selectedLang as LanguageCode],
        translate_chinese_variants: false,
      }

      await startStream(translateBody)

      // 合并结果：保留未选中的 + 新翻译的
      const remainingRows = translationRows.filter(r => !selectedRowKeys.includes(r.index))
      const finalRows = [...remainingRows]
      for (const nr of streamRows) {
        const existing = finalRows.find(r => r.index === nr.index)
        if (existing) {
          existing.translations = { ...existing.translations, ...nr.translations }
        } else {
          finalRows.push(nr)
        }
      }
      setTranslationRows(finalRows)
    } catch (err: unknown) {
      if ((err as Error).name !== 'AbortError') {
        message.error('重做失败: ' + getErrorMessage(err))
      }
    }
  }, [selectedRowKeys, selectedLang, parsedLines, translationRows, startStream, streamRows, setTranslationRows])

  const handleFullRedo = useCallback(async () => {
    try {
      await redoTranslation({ full_redo: true })
      setTranslationRows([])
      message.success('缓存已清空，将重新翻译')
      handleStartTranslate()
    } catch {
      message.error('重做失败')
    }
  }, [handleStartTranslate, setTranslationRows])

  const handleExport = useCallback(async (format: ExportFormat) => {
    if (translationRows.length === 0) {
      message.warning('没有翻译结果可导出')
      return
    }
    try {
      const blob = await exportData({ rows: translationRows, format })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `script_translation.${format}`
      a.click()
      URL.revokeObjectURL(url)
      message.success('导出成功')
    } catch {
      message.error('导出失败')
    }
  }, [translationRows])

  const handleSaveTemplate = useCallback(async (name: string) => {
    try {
      await createTemplate({
        name,
        description: '',
        config: {
          activeLanguages,
          exportFormat: 'xlsx',
        },
      })
      message.success('模板已保存')
      setTemplateModalOpen(false)
    } catch {
      message.error('保存失败')
    }
  }, [activeLanguages])

  // ─── 表格单元格编辑 ────────────────────────────────────

  const handleCellEdit = useCallback((rowIndex: number, lang: string, value: string) => {
    updateTranslationRow(rowIndex, { [lang]: value })
  }, [updateTranslationRow])

  // ─── 展示列 ────────────────────────────────────────────

  const displayedLangs = ['character_name_en', 'simplified_chinese', 'traditional_chinese', ...activeLanguages]

  // ─── 渲染 ──────────────────────────────────────────────

  return (
    <div>
      <Card
        title="翻译工作区"
        extra={
          <TranslationToolbar
            activeLanguages={activeLanguages}
            onLanguagesChange={setActiveLanguages}
            isTranslating={isStreaming}
            progress={progress}
            total={total}
            onStart={handleStartTranslate}
            onStop={abortStream}
          />
        }
      >
        <TranslationActions
          selectedLang={selectedLang}
          onLangChange={setSelectedLang}
          selectedCount={selectedRowKeys.length}
          hasTranslationResult={translationRows.length > 0}
          isTranslating={isStreaming}
          onLocalRedo={handleLocalRedo}
          onFullRedo={handleFullRedo}
          onSaveTemplate={() => setTemplateModalOpen(true)}
          onExport={handleExport}
        />

        <TranslationTable
          rows={translationRows}
          displayedLangs={displayedLangs}
          selectedRowKeys={selectedRowKeys}
          onSelectionChange={setSelectedRowKeys}
          onCellEdit={handleCellEdit}
          isTranslating={isStreaming}
          hasParsedScript={parsedLines.length > 0}
        />
      </Card>

      <TemplateSaveModal
        open={templateModalOpen}
        onCancel={() => setTemplateModalOpen(false)}
        onSave={handleSaveTemplate}
      />
    </div>
  )
}
