# 常见错误记录与排查 (Troubleshooting)

## Next.js 环境下 HNSWLib 原生模块绑定失败

**日期**: 2026-01-21
**错误信息**: 
```
Error: Could not import hnswlib-node. Please install hnswlib-node as a dependency with, e.g. `npm install -S hnswlib-node`.

Error: Could not locate the bindings file. Tried:
 → /Users/tal/works/edu-ai-agent/.next/dev/build/addon.node
 ...
```

### 问题描述
在 Next.js 的 API Route 中尝试加载 `HNSWLib` 向量库时，程序抛出无法定位二进制绑定文件 (`addon.node`) 的错误，导致向量检索功能失效。

### 原因分析
1. **原生模块限制**：`hnswlib-node` 是一个包含 C++ 代码的原生模块。
2. **构建环境冲突**：Next.js 在开发模式或特定的 Webpack 配置下，有时无法正确处理原生模块的路径映射，导致在运行时去 `.next/` 目录下查找并不存在的编译产物。
3. **环境差异**：原生模块对 Node.js 版本和操作系统架构有严格依赖，跨环境移植时极易出现绑定丢失。

### 解决方案
采用 **双策略检索方案**：优先加载 HNSWLib，失败后自动回退到纯 JavaScript 实现的向量库。

**代码实现逻辑**:
1. 捕获 `HNSWLib.load()` 的异常。
2. 读取 `local_index/docstore.json`（该文件是纯 JSON，不依赖原生模块）。
3. 使用 `MemoryVectorStore` (来自 `langchain/vectorstores/memory`) 重新构建内存向量库。

**修改后代码示例 (`app/api/generate/route.ts`)**:
```typescript
let vectorStore;
try {
  // 优先尝试加载高性能的原生 HNSWLib
  vectorStore = await HNSWLib.load(indexPath, embeddings);
} catch (error) {
  console.warn("HNSWLib 加载失败，切换到纯 JS 备用方案...");
  
  // 从 docstore.json 加载原始文档
  const docstoreData = JSON.parse(fs.readFileSync(docstorePath, "utf-8"));
  const documents = Object.values(docstoreData);

  // 使用在 Next.js 中更稳定的 MemoryVectorStore
  vectorStore = await MemoryVectorStore.fromDocuments(documents, embeddings);
}
```

### 涉及文件
- `app/api/generate/route.ts`

### 最佳实践
- 对于需要在 Web/Serverless 环境运行的 LangChain 项目，尽量提供一个基于纯 JS (如 `MemoryVectorStore`) 的回退方案。
- 在构建向量库脚本 (`scripts/ingest.ts`) 中，确保同时生成 `docstore.json`，以便在原生模块失效时仍有原始文档可用。
