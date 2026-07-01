# script-translator React 18 质量重构

> **目标:** 将 script-translator 前端从「能跑」提升到「面试亮眼」级别，解决 P0/P1/P2 三类问题。

**架构:** 保持 FastAPI 后端不变，仅重构前端。拆巨石组件 → 抽自定义 hook → 消除 any → 引入 Error Boundary → 统一 Ant Design Table。

**技术栈:** React 18 + TypeScript + Vite + Ant Design 5 + Zustand

---

## P0 问题（面试最致命）

### P0-1: TranslationWorkspace.tsx 396 行巨石组件 → 拆成 5 个子组件
- `TranslationToolbar` — 语言选择、开始/停止按钮、进度条
- `TranslationActions` — 局部重做、完全重做、保存模板、导出按钮
- `TranslationTable` — 翻译结果表格（Ant Design Table 替代原生 table）
- `TemplateSaveModal` — 保存模板弹窗
- `TranslationWorkspace` — 仅做编排，~60 行

### P0-2: 抽取 useSSEStream 自定义 hook
- 50 行重复的 ReadableStream SSE 解析逻辑抽为一个 hook
- 入参: url, body, enabled
- 出参: { progress, rows, isStreaming, error, abort }
- TranslationWorkspace 和局部重做共用此 hook

## P1 问题（类型安全 + 容错）

### P1-1: 定义完整 API 响应类型，消除所有 `any`
- 新增 `frontend/src/types/api.ts` 统一定义所有请求/响应类型
- 所有 `catch (err: any)` → `catch (err: unknown)` + 类型守卫
- API client 函数全部加上泛型返回类型

### P1-2: 创建 ErrorBoundary 组件
- 新增 `frontend/src/components/ErrorBoundary.tsx`
- 捕获子组件渲染崩溃，显示友好降级 UI
- 包裹在 App 顶层

## P2 问题（性能 + 风格统一）

### P2-1: 翻译表格改用 Ant Design Table
- 替代原生 `<table>` → `<Table>` 组件
- 保留蓝色表头、交替行色、单元格点击编辑
- 行选择 checkbox 用 Ant Table 的 rowSelection
- 添加虚拟滚动支持（大剧本场景）

---

## 文件变更清单

```
d:/script-translator-v2/
├── backend/                    # 不变，直接复制
├── launcher.py                 # 不变
├── launch.py                   # 不变
├── frontend/
│   ├── package.json            # 不变
│   ├── vite.config.ts          # 不变
│   └── src/
│       ├── main.tsx            # 包裹 ErrorBoundary
│       ├── App.tsx             # 不变
│       ├── types/
│       │   └── api.ts          # 【新增】全部 API 类型定义
│       ├── components/
│       │   └── ErrorBoundary.tsx  # 【新增】错误边界
│       ├── hooks/
│       │   └── useSSEStream.ts # 【新增】SSE 流 hook
│       ├── stores/
│       │   └── appStore.ts     # 小幅修改：类型引用调整
│       ├── api/
│       │   └── client.ts       # 修改：加上返回类型
│       └── pages/
│           ├── ScriptInput.tsx       # 微调：消除 any
│           ├── ApiConfig.tsx         # 微调：消除 any
│           ├── RAGManager.tsx        # 微调：消除 any
│           ├── TemplateManager.tsx   # 微调：消除 any
│           ├── TranslationWorkspace.tsx  # 【大重构】60 行编排
│           ├── TranslationToolbar.tsx    # 【新增】
│           ├── TranslationActions.tsx    # 【新增】
│           ├── TranslationTable.tsx      # 【新增】Ant Table
│           └── TemplateSaveModal.tsx     # 【新增】
```

---

## 任务列表

### Task 1: 搭建新项目骨架
复制后端 + package.json + vite.config + index.html 到 d:/script-translator-v2/

### Task 2: 定义完整 TypeScript 类型 (types/api.ts)
所有 API 请求/响应、ScriptLine、TranslationRow、Character 等统一定义在此

### Task 3: 创建 ErrorBoundary 组件
React 18 风格的 class component ErrorBoundary

### Task 4: 修改 API client，加上泛型返回类型
消除 `any`，用 Task 2 定义的类型

### Task 5: 创建 useSSEStream 自定义 hook
消除 TranslationWorkspace 中 50 行重复的 ReadableStream 解析逻辑

### Task 6: 拆分 TranslationToolbar 子组件
语言选择器 + 开始/停止按钮 + 进度条

### Task 7: 拆分 TranslationActions 子组件
局部重做/完全重做/保存模板/导出按钮行

### Task 8: 拆分 TranslationTable 子组件（Ant Design Table）
替代原生 table，行选择 + 单元格编辑 + 虚拟滚动 + 蓝色表头

### Task 9: 拆分 TemplateSaveModal 子组件
保存模板弹窗

### Task 10: 重构 TranslationWorkspace 为编排组件
组合上述 4 个子组件，使用 useSSEStream hook

### Task 11: 重构 main.tsx 包裹 ErrorBoundary

### Task 12: 消除其他页面中的 any
ScriptInput、ApiConfig、RAGManager、TemplateManager

### Task 13: npm install + build 验证
