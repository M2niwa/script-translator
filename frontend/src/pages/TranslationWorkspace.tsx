import { useState, useRef, useCallback } from 'react'
import { Card, Button, Space, Progress, message, Select, Tag, Input, Popconfirm, Modal } from 'antd'
import { SendOutlined, DownloadOutlined, RedoOutlined, UndoOutlined, SaveOutlined } from '@ant-design/icons'
import { useAppStore, TranslationRow } from '../stores/appStore'
import { translateScript, redoTranslation, exportData, createTemplate } from '../api/client'

const LANG_OPTIONS = [
  { value: 'english', label: '英文' },
  { value: 'japanese', label: '日文' },
  { value: 'french', label: '法文' },
  { value: 'russian', label: '俄文' },
  { value: 'spanish', label: '西班牙文' },
  { value: 'italian', label: '意大利文' },
  { value: 'tagalog', label: '他加禄语' },
]

const COLUMN_HEADERS: Record<string, string> = {
  character_name_en: '人物名称',
  simplified_chinese: '简体中文',
  traditional_chinese: '繁体中文',
  english: '英文',
  japanese: '日文',
  french: '法文',
  russian: '俄文',
  spanish: '西班牙文',
  italian: '意大利文',
  tagalog: '他加禄语',
}

export default function TranslationWorkspace() {
  const {
    parsedLines, translationRows, setTranslationRows, updateTranslationRow,
    isTranslating, setIsTranslating, translateProgress, translateTotal, setTranslateProgress,
    apiConfig, activeLanguages, setActiveLanguages,
  } = useAppStore()

  const [selectedRowKeys, setSelectedRowKeys] = useState<number[]>([])
  const [selectedLang, setSelectedLang] = useState<string>('english')
  const [editingCell, setEditingCell] = useState<{ row: number; lang: string } | null>(null)
  const [templateModalOpen, setTemplateModalOpen] = useState(false)
  const [templateName, setTemplateName] = useState('')
  const abortRef = useRef<AbortController | null>(null)

  const displayedLangs = ['character_name_en', 'simplified_chinese', 'traditional_chinese', ...activeLanguages]

  const handleStartTranslate = useCallback(async () => {
    if (parsedLines.length === 0) {
      message.warning('请先在"剧本输入"页面解析剧本')
      return
    }
    setIsTranslating(true)
    setTranslateProgress(0, 0)

    const controller = new AbortController()
    abortRef.current = controller

    try {
      const response = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lines: parsedLines,
          target_languages: activeLanguages,
          translate_chinese_variants: true,
        }),
        signal: controller.signal,
      })

      const reader = response.body?.getReader()
      if (!reader) return

      const decoder = new TextDecoder()
      let buffer = ''
      const allRows: TranslationRow[] = []

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = JSON.parse(line.slice(6))
            if (data.type === 'progress') {
              setTranslateProgress(data.current, data.total)
              if (data.row) {
                allRows.push(data.row)
                setTranslationRows([...allRows])
              }
            } else if (data.type === 'complete') {
              setTranslateProgress(data.total, data.total)
              setTranslationRows(data.rows || allRows)
              message.success(`翻译完成，共 ${data.total} 项`)
            }
          }
        }
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        message.error('翻译出错: ' + (err.message || '未知错误'))
      }
    } finally {
      setIsTranslating(false)
      abortRef.current = null
    }
  }, [parsedLines, activeLanguages])

  const handleStop = () => {
    abortRef.current?.abort()
    setIsTranslating(false)
    message.info('已停止翻译')
  }

  const handleLocalRedo = async () => {
    if (selectedRowKeys.length === 0) {
      message.warning('请先选择要重做的行')
      return
    }
    try {
      await redoTranslation({ row_indices: selectedRowKeys, target_languages: [selectedLang], full_redo: false })
      message.success('已清除指定缓存，请重新翻译')

      const remainingLines = parsedLines.filter(l => selectedRowKeys.includes(l.index))
      const remainingRows = translationRows.filter(r => !selectedRowKeys.includes(r.index))
      setTranslationRows(remainingRows)

      // 重新翻译选中的行
      setIsTranslating(true)
      const controller = new AbortController()
      abortRef.current = controller
      const response = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lines: remainingLines,
          target_languages: [selectedLang],
          translate_chinese_variants: false,
        }),
        signal: controller.signal,
      })
      const reader = response.body?.getReader()
      if (!reader) return
      const decoder = new TextDecoder()
      let buffer = ''
      const newRows: TranslationRow[] = []
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = JSON.parse(line.slice(6))
            if (data.type === 'progress' && data.row) {
              newRows.push(data.row)
            } else if (data.type === 'complete') {
              // 合并结果
              const merged = [...remainingRows]
              for (const nr of (data.rows || newRows)) {
                const existing = merged.find(r => r.index === nr.index)
                if (existing) {
                  existing.translations = { ...existing.translations, ...nr.translations }
                } else {
                  merged.push(nr)
                }
              }
              setTranslationRows(merged)
            }
          }
        }
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        message.error('重做失败: ' + (err.message || ''))
      }
    } finally {
      setIsTranslating(false)
      abortRef.current = null
    }
  }

  const handleFullRedo = async () => {
    try {
      await redoTranslation({ full_redo: true })
      setTranslationRows([])
      message.success('缓存已清空，将重新翻译')
      handleStartTranslate()
    } catch {
      message.error('重做失败')
    }
  }

  const handleExport = async (format: string) => {
    if (translationRows.length === 0) {
      message.warning('没有翻译结果可导出')
      return
    }
    try {
      const res = await exportData({ rows: translationRows, format })
      const blob = res.data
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
  }

  const handleSaveTemplate = async () => {
    if (!templateName.trim()) {
      message.warning('请输入模板名称')
      return
    }
    try {
      await createTemplate({
        name: templateName,
        description: '',
        config: {
          activeLanguages,
          exportFormat: 'xlsx',
        },
      })
      message.success('模板已保存')
      setTemplateModalOpen(false)
      setTemplateName('')
    } catch {
      message.error('保存失败')
    }
  }

  const handleCellEdit = (row: TranslationRow, lang: string, value: string) => {
    updateTranslationRow(row.index, { [lang]: value })
    setEditingCell(null)
  }

  const getCellValue = (row: TranslationRow, lang: string) => {
    if (lang === 'character_name_en') return row.translations['character_name_en'] || row.character_name
    if (lang === 'simplified_chinese') return row.source_text
    return row.translations[lang] || ''
  }

  return (
    <div>
      <Card
        title="翻译工作区"
        extra={
          <Space wrap>
            <Select
              mode="multiple"
              style={{ minWidth: 260 }}
              value={activeLanguages}
              onChange={setActiveLanguages}
              options={LANG_OPTIONS}
              placeholder="选择目标语言"
              disabled={isTranslating}
            />
            {!isTranslating ? (
              <Button type="primary" icon={<SendOutlined />} onClick={handleStartTranslate}>
                开始翻译
              </Button>
            ) : (
              <Button danger onClick={handleStop}>停止</Button>
            )}
          </Space>
        }
      >
        {isTranslating && (
          <Progress
            percent={translateTotal > 0 ? Math.round((translateProgress / translateTotal) * 100) : 0}
            format={() => `${translateProgress} / ${translateTotal}`}
            style={{ marginBottom: 16 }}
          />
        )}

        <div style={{ marginBottom: 12, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: 13, color: '#666' }}>局部重做:</span>
          <Select size="small" value={selectedLang} onChange={setSelectedLang} options={LANG_OPTIONS} style={{ width: 120 }} disabled={isTranslating} />
          <Button size="small" icon={<RedoOutlined />} onClick={handleLocalRedo} disabled={isTranslating || selectedRowKeys.length === 0}>
            重做选中行
          </Button>
          <Popconfirm title="确定要完全重做吗？将清空所有缓存并重新翻译。" onConfirm={handleFullRedo}>
            <Button size="small" icon={<UndoOutlined />} danger disabled={isTranslating}>
              完全重做
            </Button>
          </Popconfirm>
          <div style={{ flex: 1 }} />
          <Button size="small" icon={<SaveOutlined />} onClick={() => setTemplateModalOpen(true)}>
            保存模板
          </Button>
          <Button size="small" icon={<DownloadOutlined />} onClick={() => handleExport('xlsx')} disabled={translationRows.length === 0}>
            导出 Excel
          </Button>
          <Button size="small" onClick={() => handleExport('csv')} disabled={translationRows.length === 0}>
            导出 CSV
          </Button>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: '#1677ff', color: '#fff' }}>
                <th style={{ padding: '8px 6px', border: '1px solid #ddd', width: 40, textAlign: 'center' }}>
                  <input
                    type="checkbox"
                    onChange={(e) => {
                      if (e.target.checked) setSelectedRowKeys(translationRows.map(r => r.index))
                      else setSelectedRowKeys([])
                    }}
                  />
                </th>
                <th style={{ padding: '8px 6px', border: '1px solid #ddd', width: 40 }}>#</th>
                {displayedLangs.map(lang => (
                  <th key={lang} style={{ padding: '8px 6px', border: '1px solid #ddd', minWidth: 120 }}>
                    {COLUMN_HEADERS[lang] || lang}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {translationRows.length === 0 && !isTranslating && (
                <tr>
                  <td colSpan={displayedLangs.length + 2} style={{ textAlign: 'center', padding: 40, color: '#999' }}>
                    {parsedLines.length > 0 ? '点击"开始翻译"按钮开始翻译' : '请先在"剧本输入"页面解析剧本'}
                  </td>
                </tr>
              )}
              {translationRows.map((row, i) => (
                <tr key={row.index} style={{ background: i % 2 === 0 ? '#fafafa' : '#fff' }}>
                  <td style={{ padding: '4px 6px', border: '1px solid #eee', textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      checked={selectedRowKeys.includes(row.index)}
                      onChange={(e) => {
                        if (e.target.checked) setSelectedRowKeys([...selectedRowKeys, row.index])
                        else setSelectedRowKeys(selectedRowKeys.filter(k => k !== row.index))
                      }}
                    />
                  </td>
                  <td style={{ padding: '4px 6px', border: '1px solid #eee', textAlign: 'center', fontSize: 12 }}>
                    {row.index}
                    <Tag style={{ marginLeft: 4, fontSize: 10 }} color={row.line_type === 'dialogue' ? 'blue' : 'default'}>
                      {row.line_type}
                    </Tag>
                  </td>
                  {displayedLangs.map(lang => (
                    <td
                      key={lang}
                      style={{ padding: '4px 6px', border: '1px solid #eee', cursor: 'pointer', minWidth: 120 }}
                      onClick={() => setEditingCell({ row: row.index, lang })}
                    >
                      {editingCell?.row === row.index && editingCell?.lang === lang ? (
                        <Input
                          size="small"
                          defaultValue={getCellValue(row, lang)}
                          autoFocus
                          onBlur={(e) => handleCellEdit(row, lang, e.target.value)}
                          onPressEnter={(e: any) => handleCellEdit(row, lang, e.target.value)}
                          style={{ width: '100%' }}
                        />
                      ) : (
                        <span style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                          {getCellValue(row, lang) || <span style={{ color: '#ccc' }}>-</span>}
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        title="保存模板"
        open={templateModalOpen}
        onOk={handleSaveTemplate}
        onCancel={() => setTemplateModalOpen(false)}
      >
        <Input
          value={templateName}
          onChange={(e) => setTemplateName(e.target.value)}
          placeholder="输入模板名称"
        />
      </Modal>
    </div>
  )
}
