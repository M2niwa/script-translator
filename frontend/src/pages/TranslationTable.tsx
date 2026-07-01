import React, { useState, useCallback } from 'react'
import { Table, Input, Tag } from 'antd'
import type { TranslationRow, LanguageCode } from '../types/api'

// ─── 内部类型 ──────────────────────────────────────────────

/** Ant Design Table 行选择配置（兼容 antd 5.22+） */
interface RowSelectionConfig {
  selectedRowKeys: React.Key[]
  onChange: (selectedRowKeys: React.Key[]) => void
}

// ─── 列头标签映射 ──────────────────────────────────────────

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

// ─── 类型颜色映射 ──────────────────────────────────────────

const LINE_TYPE_COLORS: Record<string, string> = {
  dialogue: 'blue',
  action: 'purple',
  stage_direction: 'orange',
  scene_transition: 'green',
  sound: 'cyan',
}

// ─── Props ─────────────────────────────────────────────────

interface TranslationTableProps {
  rows: TranslationRow[]
  displayedLangs: string[]
  selectedRowKeys: number[]
  onSelectionChange: (keys: number[]) => void
  onCellEdit: (rowIndex: number, lang: string, value: string) => void
  isTranslating: boolean
  hasParsedScript: boolean
}

/**
 * 翻译结果表格 — 使用 Ant Design Table 替代原生 <table>
 */
export default function TranslationTable({
  rows,
  displayedLangs,
  selectedRowKeys,
  onSelectionChange,
  onCellEdit,
  isTranslating,
  hasParsedScript,
}: TranslationTableProps) {
  const [editingCell, setEditingCell] = useState<{ row: number; lang: string } | null>(null)

  // ─── 获取单元格值 ──────────────────────────────────────

  const getCellValue = useCallback((row: TranslationRow, lang: string): string => {
    if (lang === 'character_name_en') return row.translations['character_name_en'] || row.character_name
    if (lang === 'simplified_chinese') return row.source_text
    return row.translations[lang as LanguageCode] || ''
  }, [])

  // ─── 行选择 ────────────────────────────────────────────

  const rowSelection: RowSelectionConfig = {
    selectedRowKeys,
    onChange: (keys: React.Key[]) => onSelectionChange(keys as number[]),
  }

  // ─── 列定义 ────────────────────────────────────────────

  const columns = [
    {
      title: '#',
      dataIndex: 'index',
      key: 'index',
      width: 80,
      align: 'center' as const,
      render: (index: number, row: TranslationRow) => (
        <span>
          {index}
          <Tag
            style={{ marginLeft: 4, fontSize: 10 }}
            color={LINE_TYPE_COLORS[row.line_type] || 'default'}
          >
            {row.line_type}
          </Tag>
        </span>
      ),
    },
    ...displayedLangs.map((lang) => ({
      title: (
        <span style={{ color: '#fff' }}>{COLUMN_HEADERS[lang] || lang}</span>
      ),
      dataIndex: lang,
      key: lang,
      width: lang === 'character_name_en' ? 120 : 160,
      render: (_value: unknown, row: TranslationRow) => {
        const isEditing = editingCell?.row === row.index && editingCell?.lang === lang

        if (isEditing) {
          return (
            <Input
              size="small"
              defaultValue={getCellValue(row, lang)}
              autoFocus
              onBlur={(e) => {
                onCellEdit(row.index, lang, e.target.value)
                setEditingCell(null)
              }}
              onPressEnter={(e) => {
                onCellEdit(row.index, lang, (e.target as HTMLInputElement).value)
                setEditingCell(null)
              }}
            />
          )
        }

        return (
          <div
            style={{
              cursor: 'pointer',
              minHeight: 24,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
            onClick={() => setEditingCell({ row: row.index, lang })}
          >
            {getCellValue(row, lang) || <span style={{ color: '#ccc' }}>-</span>}
          </div>
        )
      },
    })),
  ]

  // ─── 空状态文案 ────────────────────────────────────────

  const emptyText = hasParsedScript
    ? '点击"开始翻译"按钮开始翻译'
    : '请先在"剧本输入"页面解析剧本'

  return (
    <Table<TranslationRow>
      rootClassName="translation-table"
      rowKey="index"
      dataSource={rows}
      columns={columns}
      rowSelection={rowSelection}
      size="small"
      scroll={{ x: 'max-content', y: 500 }}
      pagination={rows.length > 50 ? { pageSize: 50, showSizeChanger: true, showTotal: (t) => `共 ${t} 行` } : false}
      locale={{ emptyText: isTranslating ? '翻译中...' : emptyText }}
      rowClassName={(_record: TranslationRow, index: number) => index % 2 === 0 ? 'table-row-even' : 'table-row-odd'}
    />
  )
}
