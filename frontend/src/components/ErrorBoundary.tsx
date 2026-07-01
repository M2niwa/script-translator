import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Alert, Button } from 'antd'

interface Props {
  children: ReactNode
  fallback?: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
}

/**
 * React 18 Error Boundary — 捕获子组件树渲染崩溃，展示友好降级 UI
 * 注意：Error Boundary 只能捕获渲染期间的错误，不能捕获：
 * - 事件处理器中的错误（需 try-catch）
 * - 异步代码（需 .catch / try-catch）
 * - SSR 错误
 * - 自身错误
 */
export default class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[ErrorBoundary] 捕获到渲染错误:', error.message)
    console.error('[ErrorBoundary] 组件栈:', info.componentStack)
  }

  handleReset = (): void => {
    this.setState({ hasError: false, error: null })
  }

  render(): ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback

      return (
        <div style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          minHeight: '60vh',
          padding: 24,
        }}>
          <Alert
            type="error"
            showIcon
            message="页面渲染出现错误"
            description={
              <div>
                <p style={{ marginBottom: 8, fontFamily: 'monospace', fontSize: 13 }}>
                  {this.state.error?.message || '未知错误'}
                </p>
                <Button type="primary" size="small" onClick={this.handleReset}>
                  尝试恢复
                </Button>
              </div>
            }
            style={{ maxWidth: 520 }}
          />
        </div>
      )
    }

    return this.props.children
  }
}
