import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, Input, Button, Space, message, Table, Tag, Upload } from 'antd'
import { SendOutlined, UploadOutlined, ClearOutlined } from '@ant-design/icons'
import { useAppStore } from '../stores/appStore'
import { parseScript } from '../api/client'
import { getErrorMessage } from '../types/api'
import type { ScriptLine, LineType } from '../types/api'
import type { ColumnsType } from 'antd/es/table'

const LINE_TYPE_MAP: Record<LineType, { label: string; color: string }> = {
  dialogue: { label: '台词', color: 'blue' },
  action: { label: '动作', color: 'purple' },
  stage_direction: { label: '舞台指示', color: 'orange' },
  scene_transition: { label: '场景切换', color: 'green' },
  sound: { label: '环境音', color: 'cyan' },
}

export default function ScriptInput() {
  const navigate = useNavigate()
  const { rawScript, setRawScript, parsedLines, setParsedLines, setTranslationRows } = useAppStore()
  const [parsing, setParsing] = useState(false)
  const [parsed, setParsed] = useState(false)

  const handleParse = async () => {
    if (!rawScript.trim()) {
      message.warning('请输入剧本内容')
      return
    }
    setParsing(true)
    try {
      const data = await parseScript(rawScript)
      setParsedLines(data.lines)
      setParsed(true)
      message.success(`解析完成，共 ${data.total_lines} 行`)
    } catch (err: unknown) {
      message.error('解析失败: ' + getErrorMessage(err))
    } finally {
      setParsing(false)
    }
  }

  const handleGoTranslate = () => {
    setTranslationRows([])
    navigate('/workspace')
  }

  const handleFileRead = (file: File): false => {
    const reader = new FileReader()
    reader.onload = (e) => {
      setRawScript(e.target?.result as string)
    }
    reader.readAsText(file)
    return false
  }

  const columns: ColumnsType<ScriptLine> = [
    { title: '#', dataIndex: 'index', key: 'index', width: 50 },
    {
      title: '类型', dataIndex: 'line_type', key: 'line_type', width: 100,
      render: (t: LineType) => {
        const info = LINE_TYPE_MAP[t] || { label: t, color: 'default' }
        return <Tag color={info.color}>{info.label}</Tag>
      },
    },
    { title: '场景', dataIndex: 'scene', key: 'scene', width: 100 },
    { title: '角色', dataIndex: 'character', key: 'character', width: 100 },
    { title: '内容', dataIndex: 'original_text', key: 'original_text' },
  ]

  return (
    <div>
      <Card title="剧本输入" style={{ marginBottom: 16 }}>
        <Input.TextArea
          value={rawScript}
          onChange={(e) => setRawScript(e.target.value)}
          placeholder={`请在此粘贴剧本内容...\n\n示例：\n（背景切换：大院内）\n鲁侍萍：（深吸一口气）我这次来，一是想看看你，二是想把我的女儿四凤带走。\n鲁侍萍：她在这里当丫鬟，我放心不下。`}
          rows={14}
          style={{ fontFamily: 'monospace', fontSize: 14 }}
        />
        <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
          <Button type="primary" icon={<SendOutlined />} onClick={handleParse} loading={parsing}>
            解析剧本
          </Button>
          <Upload beforeUpload={handleFileRead} showUploadList={false} accept=".txt">
            <Button icon={<UploadOutlined />}>上传 .txt 文件</Button>
          </Upload>
          <Button icon={<ClearOutlined />} onClick={() => { setRawScript(''); setParsedLines([]); setParsed(false) }}>
            清空
          </Button>
        </div>
      </Card>

      {parsed && (
        <Card
          title={`解析结果 (${parsedLines.length} 行)`}
          extra={
            <Button type="primary" onClick={handleGoTranslate}>
              确认并进入翻译
            </Button>
          }
        >
          <Table<ScriptLine>
            dataSource={parsedLines}
            columns={columns}
            rowKey="index"
            size="small"
            pagination={parsedLines.length > 50 ? { pageSize: 50 } : false}
            scroll={{ y: 500 }}
          />
        </Card>
      )}
    </div>
  )
}
