# 常见错误记录与排查 (Troubleshooting)

## LangChain OpenAI API Key 参数名称变更

**日期**: 2026-01-20
**错误信息**: 
```
Missing credentials. Please pass an `apiKey`, or set the `OPENAI_API_KEY` environment variable.
```

### 问题描述
在使用 `@langchain/openai` 初始化 `ChatOpenAI` 或 `OpenAI` 实例时，即使传入了 API Key，仍然报错提示凭证丢失。

### 原因分析
`@langchain/openai` 库在更新后，标准化的参数名称已变更为 `apiKey`。虽然旧版本可能支持 `openAIApiKey`，但新版本（特别是与其他 LangChain 核心库配合使用时）强制要求使用 `apiKey` 或设置标准环境变量。

此外，该错误也可能是因为环境变量（如 `.env.local`）未正确加载（例如修改后未重启服务器），导致传入的值为 `undefined`。

### 解决方案
1.  **代码修改**：在实例化时使用 `apiKey` 字段替代 `openAIApiKey`。
2.  **环境变量检查**：确保 `.env` 文件变更后已重启 Next.js 开发服务器。

**修改前 (可能失效)**:
```typescript
const model = new ChatOpenAI({
  openAIApiKey: process.env.MY_API_KEY, // 旧参数名
  // ...
});
```

**修改后 (推荐)**:
```typescript
const model = new ChatOpenAI({
  apiKey: process.env.MY_API_KEY, // 新标准参数名
  // ...
});
```

### 涉及文件
- `app/api/generate/route.ts`

### 最佳实践
建议在初始化前显式检查 API Key 是否存在，避免传入 `undefined` 导致难以排查的错误：

```typescript
const apiKey = process.env.TAL_MLOPS_APP_ID && process.env.TAL_MLOPS_APP_KEY 
  ? `${process.env.TAL_MLOPS_APP_ID}:${process.env.TAL_MLOPS_APP_KEY}`
  : undefined;

if (!apiKey) {
  console.error("Missing API Key credentials");
}

const model = new ChatOpenAI({
  apiKey: apiKey,
  // ...
});
```
