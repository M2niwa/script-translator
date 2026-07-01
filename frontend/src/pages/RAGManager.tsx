import { useState, useEffect } from 'react'
import { Card, Table, Button, Modal, Form, Input, Space, Popconfirm, message, Upload } from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined, UploadOutlined, DownloadOutlined } from '@ant-design/icons'
import { useAppStore } from '../stores/appStore'
import { getCharacters, createCharacter, updateCharacter, deleteCharacter } from '../api/client'
import { getErrorMessage } from '../types/api'
import type { Character } from '../types/api'
import type { ColumnsType } from 'antd/es/table'

export default function RAGManager() {
  const { characters, setCharacters } = useAppStore()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Character | null>(null)
  const [form] = Form.useForm()

  const load = async () => {
    try {
      const data = await getCharacters()
      setCharacters(data)
    } catch (err: unknown) {
      message.error('加载角色列表失败: ' + getErrorMessage(err))
    }
  }

  useEffect(() => { load() }, [])

  const handleSave = async () => {
    const values = await form.validateFields()
    try {
      if (editing?.id) {
        await updateCharacter(editing.id, values)
      } else {
        await createCharacter(values)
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
      await deleteCharacter(id)
      message.success('已删除')
      load()
    } catch (err: unknown) {
      message.error('删除失败: ' + getErrorMessage(err))
    }
  }

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(characters, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = 'characters.json'; a.click()
    URL.revokeObjectURL(url)
  }

  const handleImport = (file: File): false => {
    const reader = new FileReader()
    reader.onload = async (e) => {
      try {
        const data: Character[] = JSON.parse(e.target?.result as string)
        for (const char of data) {
          await createCharacter(char)
        }
        message.success('导入成功')
        load()
      } catch (err: unknown) {
        message.error('导入失败: ' + getErrorMessage(err))
      }
    }
    reader.readAsText(file)
    return false
  }

  const columns: ColumnsType<Character> = [
    { title: '角色名', dataIndex: 'name', key: 'name', width: 120 },
    { title: '别名', dataIndex: 'alias', key: 'alias', width: 100 },
    { title: '角色简介', dataIndex: 'profile', key: 'profile', ellipsis: true },
    { title: '背景故事', dataIndex: 'background', key: 'background', ellipsis: true },
    { title: '说话风格', dataIndex: 'speech_style', key: 'speech_style', ellipsis: true },
    {
      title: '操作', key: 'action', width: 120,
      render: (_: unknown, record: Character) => (
        <Space>
          <Button icon={<EditOutlined />} size="small" onClick={() => {
            setEditing(record)
            form.setFieldsValue(record)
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
      title="角色管理 (RAG)"
      extra={
        <Space>
          <Upload beforeUpload={handleImport} showUploadList={false} accept=".json">
            <Button icon={<UploadOutlined />}>导入</Button>
          </Upload>
          <Button icon={<DownloadOutlined />} onClick={handleExport}>导出</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => {
            setEditing(null); form.resetFields(); setOpen(true)
          }}>添加角色</Button>
        </Space>
      }
    >
      <Table<Character> dataSource={characters} columns={columns} rowKey="id" pagination={false} />

      <Modal
        title={editing ? '编辑角色' : '添加角色'}
        open={open}
        onOk={handleSave}
        onCancel={() => setOpen(false)}
        width={560}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="角色名（匹配剧本中名称）" rules={[{ required: true }]}>
            <Input placeholder="例如：鲁侍萍" />
          </Form.Item>
          <Form.Item name="alias" label="别名" extra="多个用英文逗号分隔，如：侍萍,鲁妈">
            <Input placeholder="角色的其他称呼，多个用,分隔" />
          </Form.Item>
          <Form.Item name="profile" label="角色简介">
            <Input.TextArea rows={2} placeholder="简要介绍角色身份和定位" />
          </Form.Item>
          <Form.Item name="background" label="背景故事">
            <Input.TextArea rows={4} placeholder="详细的角色背景故事，用于改善翻译质量" />
          </Form.Item>
          <Form.Item name="speech_style" label="说话风格">
            <Input.TextArea rows={2} placeholder="例如：文雅含蓄、直率冲动、老成持重" />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  )
}
