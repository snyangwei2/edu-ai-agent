# 常见错误记录与排查 (Troubleshooting)

## LangChain 导入路径错误

**日期**: 2026-01-20
**错误信息**: 
```
Module not found: Can't resolve 'langchain/output_parsers'
```

### 问题描述
在 Next.js 项目中使用 LangChain 时，尝试导入 `StructuredOutputParser` 时构建失败。

### 原因分析
`langchain` 库在版本更新后进行了架构调整。许多核心组件（如 `OutputParsers`, `Prompts`, `Runnables` 等）已从主包 `langchain` 移动到了模块化的 `@langchain/core` 包中。旧的导入路径不再有效。

### 解决方案
将导入路径从 `langchain/output_parsers` 修改为 `@langchain/core/output_parsers`。

**修改前 (错误)**:
```typescript
import { StructuredOutputParser } from "langchain/output_parsers";
```

**修改后 (正确)**:
```typescript
import { StructuredOutputParser } from "@langchain/core/output_parsers";
```

### 涉及文件
- `app/api/generate/route.ts`

### 参考
- LangChain JS/TS 迁移指南
