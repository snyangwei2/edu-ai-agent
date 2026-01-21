import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { HNSWLib } from "@langchain/community/vectorstores/hnswlib";
// ============ 原 OpenAI Embeddings（已注释） ============
// import { OpenAIEmbeddings } from "@langchain/openai";
import { Embeddings } from "@langchain/core/embeddings";
import * as fs from "fs";
import * as path from "path";

// ============ 智谱 AI Embeddings 实现 ============
class ZhipuEmbeddings extends Embeddings {
  private apiKey: string;
  private baseURL: string = "https://open.bigmodel.cn/api/paas/v4";

  constructor(apiKey: string) {
    super({});
    this.apiKey = apiKey;
  }

  async embedDocuments(texts: string[]): Promise<number[][]> {
    const response = await fetch(`${this.baseURL}/embeddings`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: "embedding-3",
        input: texts,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Zhipu Embeddings API error: ${response.status} ${errorText}`);
    }

    const data = await response.json() as { data: Array<{ embedding: number[] }> };
    return data.data.map((item) => item.embedding);
  }

  async embedQuery(text: string): Promise<number[]> {
    const result = await this.embedDocuments([text]);
    return result[0];
  }
}

export const ingestData = async () => {
  console.log("开始加载数据...");
  
  // 1. 手动遍历文件夹加载所有 PDF（替代已废弃的 DirectoryLoader）
  const handoutsDir = "./data/handouts";
  const files = fs.readdirSync(handoutsDir);
  const pdfFiles = files.filter(file => file.toLowerCase().endsWith('.pdf'));
  
  console.log(`找到 ${pdfFiles.length} 个 PDF 文件`);
  
  interface Document {
    pageContent: string;
    metadata: Record<string, unknown>;
  }
  
  let rawDocs: Document[] = [];
  for (const file of pdfFiles) {
    const filePath = path.join(handoutsDir, file);
    console.log(`正在加载: ${file}`);
    const loader = new PDFLoader(filePath);
    const docs = await loader.load();
    rawDocs = rawDocs.concat(docs);
  }
  
  console.log(`加载了 ${rawDocs.length} 个文档`);

  // 2. 切分文档：为了让检索更精准，教育内容建议按 500 字切分
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 500,
    chunkOverlap: 50,
  });

  const docs = await splitter.splitDocuments(rawDocs);
  console.log(`切分为 ${docs.length} 个片段`);

  // ============ 原公司网关配置（已注释） ============
  // const apiKey = process.env.TAL_MLOPS_APP_ID && process.env.TAL_MLOPS_APP_KEY 
  //     ? `${process.env.TAL_MLOPS_APP_ID}:${process.env.TAL_MLOPS_APP_KEY}`
  //     : undefined;
  // if (!apiKey) {
  //   throw new Error("Missing TAL_MLOPS_APP_ID or TAL_MLOPS_APP_KEY");
  // }

  // ============ 新配置：智谱 AI ============
  const zhipuApiKey = process.env.ZHIPU_API_KEY || "934ce47d8d6b4a898f7768c21b2ec399.3DMmUrH8yYUC3mjU";
  
  if (!zhipuApiKey) {
    throw new Error("Missing ZHIPU_API_KEY");
  }

  // 3. 存储到本地向量库（使用智谱 AI 的 Embedding 接口）
  console.log("正在生成向量并存储（使用智谱 AI embedding-3 模型）...");
  const vectorStore = await HNSWLib.fromDocuments(
    docs,
    new ZhipuEmbeddings(zhipuApiKey)
  );

  // 保存到本地文件夹，供 API 随时调用
  await vectorStore.save("local_index");
  console.log("向量库构建完成，已保存到 local_index");
};

// 允许直接执行脚本
if (require.main === module) {
  ingestData().catch(console.error);
}
