# 教育 AI 代理 (Edu AI Agent)

基于 Next.js + LangChain + GLM-4.7-Flash 的智能教研助手，支持根据教材内容自动生成配套练习题。

## 特性

- 🤖 使用智谱 AI GLM-4.7-Flash 模型（免费且强大）
- 📚 RAG（检索增强生成）：基于历史试卷和教研规范出题
- 🎯 Agent 模式：智能调用工具完成复杂任务
- 📄 PDF 导出：一键导出生成的讲义和练习题
- 🔍 向量检索：使用 HNSWLib 本地向量库

## 环境配置

创建 `.env.local` 文件：

```bash
# 智谱 AI API Key
ZHIPU_API_KEY=your_api_key_here
```

## 快速开始

### 1. 安装依赖

```bash
npm install --legacy-peer-deps
```

### 2. 数据摄取

将 PDF 教材放入 `data/handouts/` 目录，然后运行：

```bash
npx tsx scripts/ingest.ts
```

### 3. 启动开发服务器

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

访问 [http://localhost:3000](http://localhost:3000) 开始使用。

## 使用方法

1. 在输入框中输入教材内容
2. 点击「生成配套练习题」
3. AI 会自动检索相关历史试卷，然后生成符合教研规范的练习题
4. 点击「导出 PDF 讲义」下载

## 技术栈

- **前端框架**: Next.js 16 + React 19
- **AI 模型**: 智谱 AI GLM-4.7-Flash (200K 上下文)
- **向量模型**: 智谱 AI embedding-3
- **Agent 框架**: LangChain + LangGraph
- **向量数据库**: HNSWLib (本地)
- **样式**: Tailwind CSS v4

## 项目结构

```
edu-ai-agent/
├── app/
│   ├── api/generate/route.ts   # AI 生成 API
│   └── page.tsx                 # 主页面
├── scripts/
│   └── ingest.ts               # 数据摄取脚本
├── data/handouts/              # PDF 教材目录
├── local_index/                # 向量库存储
└── docs/                       # 文档
    ├── 配置说明.md
    ├── 模型切换记录.md
    └── errors/                 # 错误排查文档
```

## 文档

- [配置说明](docs/配置说明.md) - 环境变量和模型配置
- [模型切换记录](docs/模型切换记录.md) - GPT-5 → GLM-4.7-Flash 迁移记录
- [错误排查](docs/errors/) - 常见问题解决方案

## 常见问题

### Q: 如何获取智谱 AI API Key？
A: 访问 [智谱 AI 开放平台](https://open.bigmodel.cn/) 注册并获取免费 API Key。

### Q: 向量库需要重建吗？
A: 首次运行或添加新 PDF 时需要运行 `npx tsx scripts/ingest.ts` 重建。

### Q: 支持哪些文件格式？
A: 目前仅支持 PDF 格式的教材文件。

## License

MIT
