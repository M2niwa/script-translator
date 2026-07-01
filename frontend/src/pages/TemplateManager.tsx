import { useEffect, useState } from 'react'
import { Card, Table, Button, Space, Modal, Input, Popconfirm, message, Tag } from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined, CheckOutlined } from '@ant-design/icons'
import { useAppStore } from '../stores/appStore'
import { getTemplates, createTemplate, updateTemplate, deleteTemplate } from '../api/client'
import { getErrorMessage } from '../types/api'
import type { Template, LanguageCode } from '../types/api'
import type { ColumnsType } from 'antd/es/table'

const LANG_LABEL_MAP: Record<string, string> = {
  english: '英文', japanese: '日文', french: '法文', russian: '俄文',
  spanish: '西班牙文', italian: '意大利文', tagalog: '他加禄语',
}

export default function TemplateManager() {
  const { templates, setTemplates, activeLanguages, setActiveLanguages } = useAppStore()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Template | null>(null)
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')

  const load = async () => {
    try {
      const data = await getTemplates()
      setTemplates(data)
    } catch (err: unknown) {
      message.error('加载模板列表失败: ' + getErrorMessage(err))
    }
  }

  useEffect(() => { load() }, [])

  const handleSave = async () => {
    if (!name.trim()) { message.warning('请输入模板名称'); return }
    try {
      const config = { activeLanguages, exportFormat: 'xlsx' as const }
      if (editing?.id) {
        await updateTemplate(editing.id, { name, description: desc, config })
      } else {
        await createTemplate({ name, description: desc, config })
      }
      message.success('保存成功')
      setOpen(false)
      load()
    } catch (err: unknown) {
      message.error('保存失败: ' + getErrorMessage(err))
    }
  }

  const handleDelete = async (id: number) => {
    try {
      await deleteTemplate(id)
      message.success('已删除')
      load()
    } catch (err: unknown) {
      message.error('删除失败: ' + getErrorMessage(err))
    }
  }

  const handleApply = (tmpl: Template) => {
    if (tmpl.config?.activeLanguages) {
      setActiveLanguages(tmpl.config.activeLanguages)
      message.success(`已应用模板: ${tmpl.name}`)
    }
  }

  const columns: ColumnsType<Template> = [
    { title: '名称', dataIndex: 'name', key: 'name', width: 160 },
    { title: '描述', dataIndex: 'description', key: 'description', ellipsis: true },
    {
      title: '包含语言', key: 'langs', width: 280,
      render: (_: unknown, record: Template) => {
        const langs = record.config?.activeLanguages || []
        return (
          <Space wrap>
            {langs.map((l: LanguageCode) => (
              <Tag key={l} color="blue">{LANG_LABEL_MAP[l] || l}</Tag>
            ))}
          </Space>
        )
      },
    },
    {
      title: '操作', key: 'action', width: 200,
      render: (_: unknown, record: Template) => (
        <Space>
          <Button icon={<CheckOutlined />} size="small" onClick={() => handleApply(record)}>
            应用
          </Button>
          <Button icon={<EditOutlined />} size="small" onClick={() => {
            setEditing(record)
            setName(record.name)
            setDesc(record.description)
            setOpen(true)
          }} />
          <Popconfirm title="确定删除?" onConfirm={() => handleDelete(record.id!)}>
            <Button icon={<DeleteOutlined />} size="small" danger />
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <Card
      title="模板管理"
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={() => {
          setEditing(null); setName(''); setDesc(''); setOpen(true)
        }}>
          新建模板
        </Button>
      }
    >
      <Table<Template> dataSource={templates} columns={columns} rowKey="id" pagination={false} />

      <Modal
        title={editing ? '编辑模板' : '新建模板'}
        open={open}
        onOk={handleSave}
        onCancel={() => setOpen(false)}
      >
        <div style={{ marginBottom: 12 }}>
          <label>模板名称</label>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="例如：东亚语言模板" />
        </div>
        <div>
          <label>描述</label>
          <Input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="可选描述" />
        </div>
      </Modal>
    </Card>
  )
}
