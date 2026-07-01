# 多语言剧本翻译工具 - 版本更替文档

---

## v2.0.0 (当前版本) — React 18 架构重构 + 自动端口检测

**变更类型**: 重大重构

### 问题
v1.x 前端存在以下质量问题：
- `TranslationWorkspace.tsx` 396 行巨石组件，难以维护
- 50 行 SSE 流解析代码直接复制粘贴两份
- `any` 类型泛滥（catch、API 响应、事件处理器）
- 无 Error Boundary，运行时异常直接白屏
- 翻译表格用原生 `<table>`，与其他页面 Ant Design 风格不统一
- 后端硬编码端口 8765，与其他本地服务冲突

### 解决方案

#### P0 — 组件拆分 & 逻辑复用
- **拆碎巨石组件**: `TranslationWorkspace` 396 行 → 4 子组件 + 1 编排组件 (`TranslationToolbar` / `TranslationActions` / `TranslationTable` / `TemplateSaveModal`)
- **抽取 `useSSEStream` 自定义 hook**: 消除 ReadableStream SSE 解析的 50 行重复代码，统一复用

#### P1 — 类型安全 & 容错
- **消除全部 `any`**: 新增 `types/api.ts` 统一定义 10+ 接口、联合类型、类型守卫函数。所有 API 函数加泛型返回类型。`catch(err: any)` → `catch(err: unknown)` + `getErrorMessage()` 类型守卫
- **新增 `ErrorBoundary`**: React 18 class component 错误边界，包裹 App 顶层，崩溃时显示友好降级 UI + "尝试恢复"按钮
- **axios 响应拦截器**: 自动 unwrap `response.data`，消除 `.then(res => res.data)` 二次访问

#### P2 — 统一 UI & 性能
- **翻译表格改用 Ant Design Table**: 原生 `<table>` → `<Table>`，统一风格、虚拟滚动、行选择 checkbox、蓝色表头 CSS
- **交替行色**: CSS 类 + `rowClassName` 实现 zebra striping

#### 后端 — 自动端口检测
- **`backend/main.py`**: 新增 `_find_free_port()` 函数 + `--port 0` 自动检测
- **`launch.py` / `launcher.py`**: 启动后端后读取端口号，写入 `frontend/.env`，Vite 通过 `loadEnv()` 读取并配置代理
- **端口冲突自动规避**: 8765 被占用→8766→8767... 最多尝试 50 个端口

### 文件变更

| 操作 | 文件 | 说明 |
|------|------|------|
| 新增 | `frontend/src/types/api.ts` | 全局类型定义（10+ 接口） |
| 新增 | `frontend/src/components/ErrorBoundary.tsx` | 错误边界 |
| 新增 | `frontend/src/hooks/useSSEStream.ts` | SSE 流解析 hook |
| 新增 | `frontend/src/pages/TranslationToolbar.tsx` | 工具栏子组件 |
| 新增 | `frontend/src/pages/TranslationActions.tsx` | 操作栏子组件 |
| 新增 | `frontend/src/pages/TranslationTable.tsx` | Ant Table 替代原生 table |
| 新增 | `frontend/src/pages/TemplateSaveModal.tsx` | 模板保存弹窗 |
| 新增 | `frontend/src/index.css` | 表格交替行色 CSS |
| 重写 | `frontend/src/pages/TranslationWorkspace.tsx` | 396→215 行编排组件 |
| 重写 | `frontend/src/api/client.ts` | 泛型返回类型 + 响应拦截器 |
| 重写 | `frontend/src/stores/appStore.ts` | 导入 types/api.ts |
| 修改 | `frontend/src/main.tsx` | 包裹 ErrorBoundary |
| 修改 | `frontend/src/pages/ApiConfig.tsx` | 消除 any |
| 修改 | `frontend/src/pages/ScriptInput.tsx` | 消除 any |
| 修改 | `frontend/src/pages/RAGManager.tsx` | 消除 any |
| 修改 | `frontend/src/pages/TemplateManager.tsx` | 消除 any |
| 修改 | `frontend/vite.config.ts` | loadEnv 读取端口 |
| 修改 | `backend/main.py` | 自动端口检测 |
| 修改 | `launch.py` | 端口检测 + .env 写入 |
| 修改 | `launcher.py` | 端口检测 + 环境变量传递 |

### 破坏性变更
无。API 接口、后端逻辑、数据库 schema 完全不变。前端功能 1:1 兼容。

---

## v1.3.0 — EXE 交互菜单 + 环境配置

**变更类型**: 功能增强

### 问题
v1.2.0 的 exe 只能启动已配置好的环境，如果 `.venv` 不存在或依赖缺失，exe 直接报错退出，用户仍需手动运行 `launch.py` 进行初始化。exe 本身不具备环境检查和自动配置能力。

### 解决方案
将 `launcher.py` 从"一键启动脚本"升级为"交互式菜单程序"，双击后提供三个选项：

```
  1. 启动服务   → 自检后启动后端 + 前端 + 打开浏览器
  2. 检查环境   → 检查 Conda / 虚拟环境 / Python依赖 / Node.js / npm依赖 / 端口
  3. 配置环境   → 自动创建 venv → 安装 pip 依赖 → 安装 npm 依赖
  0. 退出
```

### 关键设计
- **环境检查**：6 项检查（Conda 可用性、虚拟环境存在、Python 依赖完整性、Node.js、npm 依赖、端口占用），逐项输出 [OK]/[!] 状态和详情
- **环境配置**：按顺序自动完成——创建 conda 环境 (Python 3.11) → pip install -r requirements.txt → npm install。每步有进度输出，失败明确提示
- **启动保护**：选择"启动服务"时自动快速自检，环境不完整则提示先执行配置
- **懒加载 conda**：`get_conda()` 首次调用才检测，避免菜单卡顿

### 变更文件
| 文件 | 操作 |
|------|------|
| `launcher.py` | 完整重写：从单一启动脚本改为交互式菜单程序（183→310行） |
| `剧本翻译工具.exe` | 重新编译，8.1 MB |


## v1.2.0 — EXE 一键启动器

**变更类型**: 新增功能 / 构建配置

### 新增文件
| 文件 | 说明 |
|------|------|
| `launcher.py` | 独立 Python 启动脚本，自动查找 conda、启动后端+前端、打开浏览器，关闭窗口即停服 |
| `剧本翻译工具.exe` | PyInstaller 编译的单文件可执行程序 (8.1 MB)，双击打开 CMD 窗口启动全部服务 |

### 关键设计
- `launcher.py` 通过 `sys.frozen` 检测 PyInstaller 打包环境，自动定位 exe 所在目录为项目根目录
- 启动前自动检测并释放 8765/5173 端口残留
- `atexit` 注册退出清理，关闭窗口时终止所有子进程
- PyInstaller 编译命令：
  ```powershell
  pyinstaller --onefile --console --name "剧本翻译工具" --distpath . launcher.py
  ```

### 变更文件
| 文件 | 操作 |
|------|------|
| `.gitignore` | 新增 `build_temp/` `*.spec` `*.exe` 排除规则 |


## v1.2.1 — 角色多别名支持

**变更类型**: 功能增强

### 问题
每个角色只能配置一个别名，但剧本中同一角色经常以多个不同称呼出现（如"鲁侍萍"也叫"侍萍""鲁妈""萍"），单别名无法覆盖。

### 解决方案
- **数据库**：`alias` 字段语义从单个别名改为逗号分隔的多个别名（如 `侍萍,鲁妈,萍`）
- **查询逻辑**：`WHERE name=? OR alias=?` → 两步查找：
  1. 先精确匹配角色名
  2. 未命中 → `',' || alias || ',' LIKE '%,{name},%'` 包裹后精确匹配（避免"萍"误匹配"萍儿"）
- **前端**：别名输入框新增 `extra` 提示"多个用英文逗号分隔，如：侍萍,鲁妈"

### 变更文件
| 文件 | 操作 |
|------|------|
| `backend/rag.py` | `get_character_context` 查询逻辑改写为两步匹配 |
| `backend/database.py` | `alias` 字段注释补充"逗号分隔多个别名" |
| `frontend/src/pages/RAGManager.tsx` | 别名输入框增加 `extra` 提示


## v1.1.1 — 模型名自由输入

**变更类型**: 功能增强

### 问题
DeepSeek、OpenAI 等 API 的模型名称频繁变更（如 deepseek 新增 v4-pro/v4-flash），
前端 `Select mode="tags"` 下拉框的预设列表跟不上更新节奏，用户无法输入自定义模型名。

### 解决方案
- **前端模型名字段**: `Select mode="tags" maxCount={1}` → `AutoComplete`
  - 保留下拉建议（预设模型列表）
  - **允许自由输入任意文本**，不受列表限制
  - 支持输入时模糊匹配筛选
- **后端模型列表更新**:
  - OpenAI: `gpt-4.1`, gpt-4o, gpt-4o-mini, gpt-4-turbo
  - DeepSeek: `deepseek-chat`, deepseek-reasoner, `deepseek-v4-pro`, `deepseek-v4-flash`
  - 智谱: `glm-4-plus`, glm-4-flash, `glm-4-air`
  - 通义千问: `qwen3-235b-a22b`, qwen-plus, qwen-max, qwen-turbo

### 变更文件
| 文件 | 操作 |
|------|------|
| `backend/providers.py` | 更新各供应商 `models` 列表 |
| `frontend/src/pages/ApiConfig.tsx` | `Select` → `AutoComplete`，placeholder 改为"选择或输入任意模型名" |


## v1.1.0 — 多供应商 API 支持

**变更类型**: 重大功能

### 问题
v1.0.0 仅通过 `openai` 库直连 OpenAI API，无法使用 DeepSeek、智谱、通义千问等国内 API。

### 解决方案
创建供应商抽象层 `backend/providers.py`，支持 10 个供应商统一接入：

#### 支持供应商
| 供应商 | 类型 | base_url |
|--------|------|----------|
| OpenAI | openai_compatible | `https://api.openai.com/v1` |
| DeepSeek | openai_compatible | `https://api.deepseek.com/v1` |
| 智谱 GLM | openai_compatible | `https://open.bigmodel.cn/api/paas/v4` |
| 通义千问 | openai_compatible | `https://dashscope.aliyuncs.com/compatible-mode/v1` |
| Moonshot (Kimi) | openai_compatible | `https://api.moonshot.cn/v1` |
| 硅基流动 | openai_compatible | `https://api.siliconflow.cn/v1` |
| Ollama (本地) | openai_compatible | `http://localhost:11434/v1` |
| Anthropic Claude | anthropic SDK | 官方 SDK |
| Google Gemini | gemini SDK | 官方 SDK |
| 自定义 | openai_compatible | 自由输入 |

#### 新增文件
| 文件 | 说明 |
|------|------|
| `backend/providers.py` | 供应商预设 + `LLMClient` 统一客户端，封装 OpenAI/Anthropic/Gemini 三套 SDK 差异 |

#### 关键设计
- `LLMClient` 根据 `provider_type` 自动选择调用方式：`openai_compatible` / `anthropic` / `gemini`
- `translate()` 统一接口：`system_prompt` + `user_prompt` → 翻译结果
- `test_connection()` 通用连接测试
- 新增 `GET /api/providers` 接口，前端加载预设下拉列表

#### 后端变更
| 文件 | 操作 | 说明 |
|------|------|------|
| `backend/main.py` | 重写 | 移除 `AsyncOpenAI` 直接调用，全部改为 `_make_client(config)` + `LLMClient` |
| `backend/models.py` | 修改 | `ApiConfigModel` 新增 `provider: str = "openai"` 字段 |
| `backend/database.py` | 修改 | `api_config` 表新增 `provider TEXT` 列，`save_config` 白名单增加 provider |
| `backend/requirements.txt` | 修改 | 新增 `anthropic>=0.39.0` `google-generativeai>=0.8.0` |

#### 前端变更
| 文件 | 操作 | 说明 |
|------|------|------|
| `frontend/src/pages/ApiConfig.tsx` | 重写 | 新增供应商下拉选择器，切换时自动填充 base_url 和模型列表，带类型标签和帮助信息 |
| `frontend/src/stores/appStore.ts` | 修改 | `apiConfig` 增加 `provider` 字段 |


## v1.0.0 — 初始版本

**变更类型**: 初始发布

### 技术栈
- **后端**: Python 3.11 / FastAPI / openpyxl / SQLite / OpenAI SDK
- **前端**: React 18 + Vite + Ant Design + Zustand + React Router
- **环境**: Conda 虚拟环境 (`.venv/`)

### 项目结构
```
d:/tool-lilith/
├── launch.py              # 命令行一键启动
├── backend/
│   ├── main.py            # FastAPI 入口 (全部 API 路由)
│   ├── config.py          # 语言配置 + 翻译提示词模板
│   ├── database.py        # SQLite 初始化与操作
│   ├── models.py          # Pydantic 数据模型
│   ├── parser.py          # 剧本解析器 (正则)
│   ├── rag.py             # RAG 角色背景系统
│   ├── excel_generator.py # Excel/CSV 导出生成器
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── App.tsx                    # 主布局 (侧边导航 + 路由)
    │   ├── api/client.ts             # API 请求封装
    │   ├── stores/appStore.ts        # Zustand 全局状态
    │   └── pages/
    │       ├── ScriptInput.tsx        # 剧本输入 & 解析预览
    │       ├── TranslationWorkspace.tsx # 翻译工作区 + 重做 + 导出
    │       ├── ApiConfig.tsx          # API 配置 & 测试连接
    │       ├── RAGManager.tsx         # 角色管理 CRUD
    │       └── TemplateManager.tsx    # 模板保存/加载/删除
    ├── package.json
    └── vite.config.ts
```

### 功能清单

#### 剧本解析 (`POST /api/parse`)
- 正则识别：场景切换 `（背景切换：xxx）`、角色台词 `角色名：台词`、角色动作 `角色名：（动作）台词`、舞台指示 `（...）`、环境音 `【...】`
- 输出结构化数据：序号、场景、角色名、台词语、类型

#### 多语言翻译 (`POST /api/translate`)
- 目标语言：英文、日文、法文、俄文、西班牙文、意大利文、他加禄语
- 简繁中文转换
- 角色名英文音译
- SSE 流式推送翻译进度
- SQLite 翻译缓存（相同原文+语言+角色背景 命中缓存）

#### RAG 角色背景系统 (`/api/characters`)
- CRUD 管理角色档案：角色名、别名、简介、背景故事、说话风格
- 翻译时将角色背景注入 system prompt 提升一致性
- 支持 JSON 批量导入/导出

#### Excel 导出 (`POST /api/export`)
- 10 列表头：人物名称 / 简体中文 / 繁体中文 / 英文 / 日文 / 法文 / 俄文 / 西班牙文 / 意大利文 / 他加禄语
- 样式：蓝色表头白字、交替行色、单元格边框、自适应列宽、冻结首行
- 支持 CSV 格式导出

#### 模板管理 (`/api/templates`)
- 保存/加载语言配置（选择哪些目标语言列）
- 模板删除

#### 重做功能 (`POST /api/redo`)
- **局部重做**: 选中行 + 指定语言 → 清除缓存重新翻译
- **完全重做**: 清空全部缓存重新翻译
- **单元格编辑**: 翻译完成后可直接点击单元格手动修正

#### API 配置 (`/api/config`)
- 配置项：base_url、api_key、model_name、temperature、max_concurrency
- 测试连接按钮
- API Key base64 编码存储
