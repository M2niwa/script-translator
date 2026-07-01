import { Button, Select, Space, Progress, type SelectProps } from 'antd'
import { SendOutlined } from '@ant-design/icons'
import type { LanguageCode } from '../types/api'

const LANG_OPTIONS: SelectProps['options'] = [
  { value: 'english', label: '英文' },
  { value: 'japanese', label: '日文' },
  { value: 'french', label: '法文' },
  { value: 'russian', label: '俄文' },
  { value: 'spanish', label: '西班牙文' },
  { value: 'italian', label: '意大利文' },
  { value: 'tagalog', label: '他加禄语' },
]

interface TranslationToolbarProps {
  activeLanguages: LanguageCode[]
  onLanguagesChange: (langs: LanguageCode[]) => void
  isTranslating: boolean
  progress: number
  total: number
  onStart: () => void
  onStop: () => void
}

/**
 * 翻译工具栏：语言选择 + 开始/停止按钮 + 进度条
 */
export default function TranslationToolbar({
  activeLanguages,
  onLanguagesChange,
  isTranslating,
  progress,
  total,
  onStart,
  onStop,
}: TranslationToolbarProps) {
  return (
    <>
      <Space wrap>
        <Select
          mode="multiple"
          style={{ minWidth: 260 }}
          value={activeLanguages}
          onChange={onLanguagesChange}
          options={LANG_OPTIONS}
          placeholder="选择目标语言"
          disabled={isTranslating}
        />
        {!isTranslating ? (
          <Button type="primary" icon={<SendOutlined />} onClick={onStart}>
            开始翻译
          </Button>
        ) : (
          <Button danger onClick={onStop}>停止</Button>
        )}
      </Space>

      {isTranslating && (
        <Progress
          percent={total > 0 ? Math.round((progress / total) * 100) : 0}
          format={() => `${progress} / ${total}`}
          style={{ marginTop: 12 }}
        />
      )}
    </>
  )
}
