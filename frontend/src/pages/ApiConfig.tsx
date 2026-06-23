import { useState, useEffect } from 'react'
import { Card, Form, Input, Button, Slider, InputNumber, message, Spin, Select, Alert, Tag, AutoComplete } from 'antd'
import { useAppStore } from '../stores/appStore'
import { getConfig, saveConfig, testConfig } from '../api/client'
import axios from 'axios'

interface ProviderPreset {
  key: string
  label: string
  base_url: string
  models: string[]
  provider_type: string
  help_text: string
}

export default function ApiConfig() {
  const { apiConfig, setApiConfig } = useAppStore()
  const [form] = Form.useForm()
  const [testing, setTesting] = useState(false)
  const [loading, setLoading] = useState(true)
  const [providers, setProviders] = useState<ProviderPreset[]>([])
  const [selectedProvider, setSelectedProvider] = useState<string>('openai')

  useEffect(() => {
    // 加载预设列表
    axios.get('/api/providers').then(res => setProviders(res.data)).catch(() => {})

    getConfig()
      .then((res) => {
        setApiConfig(res.data)
        setSelectedProvider(res.data.provider || 'openai')
        form.setFieldsValue(res.data)
      })
      .catch(() => message.error('加载配置失败'))
      .finally(() => setLoading(false))
  }, [])

  const handleProviderChange = (key: string) => {
    setSelectedProvider(key)
    const preset = providers.find(p => p.key === key)
    if (preset) {
      form.setFieldsValue({
        provider: key,
        base_url: preset.base_url,
        model_name: preset.models[0] || '',
      })
    } else {
      form.setFieldsValue({ provider: key })
    }
  }

  const handleSave = async () => {
    const values = form.getFieldsValue()
    try {
      await saveConfig(values)
      setApiConfig(values)
      message.success('配置已保存')
    } catch {
      message.error('保存失败')
    }
  }

  const handleTest = async () => {
    setTesting(true)
    try {
      const values = form.getFieldsValue()
      const res = await testConfig(values)
      if (res.data.status === 'ok') {
        message.success(`连接成功，模型: ${res.data.model}`)
      } else {
        message.error(res.data.message || '连接失败')
      }
    } catch {
      message.error('测试请求失败')
    } finally {
      setTesting(false)
    }
  }

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />

  const preset = providers.find(p => p.key === selectedProvider)
  const modelOptions = (preset?.models || []).map(m => ({ label: m, value: m }))

  return (
    <Card title="API 配置" style={{ maxWidth: 640 }}>
      <Form form={form} layout="vertical" initialValues={apiConfig}>
        <Form.Item label="供应商" name="provider" rules={[{ required: true }]}>
          <Select
            onChange={handleProviderChange}
            options={providers.map(p => ({
              label: (
                <span>
                  {p.label}
                  <Tag color={p.provider_type === 'openai_compatible' ? 'blue' : p.provider_type === 'anthropic' ? 'purple' : 'green'} style={{ marginLeft: 8, fontSize: 10 }}>
                    {p.provider_type === 'openai_compatible' ? 'OpenAI兼容' : p.provider_type === 'anthropic' ? 'Claude' : 'Gemini'}
                  </Tag>
                </span>
              ),
              value: p.key,
            }))}
          />
        </Form.Item>

        {preset?.help_text && (
          <Alert message={preset.help_text} type="info" showIcon style={{ marginBottom: 16 }} />
        )}

        <Form.Item label="API 地址 (Base URL)" name="base_url" rules={[{ required: true }]}>
          <Input placeholder="https://api.openai.com/v1" />
        </Form.Item>
        <Form.Item label="API Key" name="api_key" rules={[{ required: true }]}>
          <Input.Password placeholder={selectedProvider === 'deepseek' ? 'sk-...' : '输入 API Key'} />
        </Form.Item>
        <Form.Item label="模型名称" name="model_name" rules={[{ required: true }]}>
          <AutoComplete
            placeholder="选择或输入任意模型名（如 deepseek-chat / gpt-4o）"
            options={modelOptions}
            filterOption={(inputValue, option) =>
              option!.value.toUpperCase().indexOf(inputValue.toUpperCase()) !== -1
            }
            style={{ width: '100%' }}
          />
        </Form.Item>
        <Form.Item label="Temperature" name="temperature">
          <Slider min={0} max={1} step={0.05} marks={{ 0: '0', 0.3: '0.3', 0.7: '0.7', 1: '1' }} />
        </Form.Item>
        <Form.Item label="最大并发数" name="max_concurrency">
          <InputNumber min={1} max={20} />
        </Form.Item>
        <Form.Item>
          <Button type="primary" onClick={handleSave} style={{ marginRight: 12 }}>
            保存配置
          </Button>
          <Button onClick={handleTest} loading={testing}>
            测试连接
          </Button>
        </Form.Item>
      </Form>
    </Card>
  )
}