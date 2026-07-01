import { Button, Select, Popconfirm, Space } from 'antd'
import { RedoOutlined, UndoOutlined, SaveOutlined, DownloadOutlined } from '@ant-design/icons'
import type { LanguageCode, ExportFormat } from '../types/api'

const LANG_OPTIONS = [
  { value: 'english', label: '英文' },
  { value: 'japanese', label: '日文' },
  { value: 'french', label: '法文' },
  { value: 'russian', label: '俄文' },
  { value: 'spanish', label: '西班牙文' },
  { value: 'italian', label: '意大利文' },
  { value: 'tagalog', label: '他加禄语' },
]

interface TranslationActionsProps {
  selectedLang: LanguageCode | string
  onLangChange: (lang: string) => void
  selectedCount: number
  hasTranslationResult: boolean
  isTranslating: boolean
  onLocalRedo: () => void
  onFullRedo: () => void
  onSaveTemplate: () => void
  onExport: (format: ExportFormat) => void
}

/**
 * 翻译操作栏：局部重做 / 完全重做 / 保存模板 / 导出按钮
 */
export default function TranslationActions({
  selectedLang,
  onLangChange,
  selectedCount,
  hasTranslationResult,
  isTranslating,
  onLocalRedo,
  onFullRedo,
  onSaveTemplate,
  onExport,
}: TranslationActionsProps) {
  return (
    <div style={{
      marginBottom: 12,
      display: 'flex',
      gap: 8,
      flexWrap: 'wrap',
      alignItems: 'center',
    }}>
      <span style={{ fontSize: 13, color: '#666' }}>局部重做:</span>

      <Select
        size="small"
        value={selectedLang}
        onChange={onLangChange}
        options={LANG_OPTIONS}
        style={{ width: 120 }}
        disabled={isTranslating}
      />

      <Button
        size="small"
        icon={<RedoOutlined />}
        onClick={onLocalRedo}
        disabled={isTranslating || selectedCount === 0}
      >
        重做选中行
      </Button>

      <Popconfirm
        title="确定要完全重做吗？将清空所有缓存并重新翻译。"
        onConfirm={onFullRedo}
      >
        <Button size="small" icon={<UndoOutlined />} danger disabled={isTranslating}>
          完全重做
        </Button>
      </Popconfirm>

      <div style={{ flex: 1 }} />

      <Button size="small" icon={<SaveOutlined />} onClick={onSaveTemplate}>
        保存模板
      </Button>

      <Button
        size="small"
        icon={<DownloadOutlined />}
        onClick={() => onExport('xlsx')}
        disabled={!hasTranslationResult}
      >
        导出 Excel
      </Button>

      <Button
        size="small"
        onClick={() => onExport('csv')}
        disabled={!hasTranslationResult}
      >
        导出 CSV
      </Button>
    </div>
  )
}
