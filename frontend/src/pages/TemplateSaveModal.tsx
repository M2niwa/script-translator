import { useState } from 'react'
import { Modal, Input } from 'antd'

interface TemplateSaveModalProps {
  open: boolean
  onCancel: () => void
  onSave: (name: string) => void
}

/**
 * 保存模板弹窗
 */
export default function TemplateSaveModal({ open, onCancel, onSave }: TemplateSaveModalProps) {
  const [templateName, setTemplateName] = useState('')

  const handleOk = () => {
    if (!templateName.trim()) return
    onSave(templateName.trim())
    setTemplateName('')
  }

  const handleCancel = () => {
    setTemplateName('')
    onCancel()
  }

  return (
    <Modal
      title="保存模板"
      open={open}
      onOk={handleOk}
      onCancel={handleCancel}
      okButtonProps={{ disabled: !templateName.trim() }}
    >
      <Input
        value={templateName}
        onChange={(e) => setTemplateName(e.target.value)}
        placeholder="输入模板名称（例如：东亚语言模板）"
      />
    </Modal>
  )
}
