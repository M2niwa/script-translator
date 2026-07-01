import { Routes, Route, useNavigate, useLocation } from 'react-router-dom'
import { Layout, Menu } from 'antd'
import {
  FileTextOutlined,
  TranslationOutlined,
  SettingOutlined,
  UserOutlined,
  AppstoreOutlined,
} from '@ant-design/icons'
import ScriptInput from './pages/ScriptInput'
import TranslationWorkspace from './pages/TranslationWorkspace'
import ApiConfig from './pages/ApiConfig'
import RAGManager from './pages/RAGManager'
import TemplateManager from './pages/TemplateManager'

const { Sider, Content } = Layout

const menuItems = [
  { key: '/', icon: <FileTextOutlined />, label: '剧本输入' },
  { key: '/workspace', icon: <TranslationOutlined />, label: '翻译工作区' },
  { key: '/config', icon: <SettingOutlined />, label: 'API 配置' },
  { key: '/rag', icon: <UserOutlined />, label: '角色管理' },
  { key: '/templates', icon: <AppstoreOutlined />, label: '模板管理' },
]

export default function App() {
  const navigate = useNavigate()
  const location = useLocation()

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        width={180}
        style={{ background: '#fff', borderRight: '1px solid #f0f0f0' }}
      >
        <div style={{ height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 15, borderBottom: '1px solid #f0f0f0' }}>
          剧本翻译工具
        </div>
        <Menu
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
          style={{ borderRight: 0 }}
        />
      </Sider>
      <Content style={{ padding: 24, background: '#f5f5f5', overflow: 'auto' }}>
        <Routes>
          <Route path="/" element={<ScriptInput />} />
          <Route path="/workspace" element={<TranslationWorkspace />} />
          <Route path="/config" element={<ApiConfig />} />
          <Route path="/rag" element={<RAGManager />} />
          <Route path="/templates" element={<TemplateManager />} />
        </Routes>
      </Content>
    </Layout>
  )
}
