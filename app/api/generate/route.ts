// ============ 原 OpenAI 导入（已注释） ============
// import { ChatOpenAI, OpenAIEmbeddings } from "@langchain/openai";

// ============ 新增 GLM-4.7-Flash 导入 ============
import { ChatOpenAI } from "@langchain/openai"; // 使用 OpenAI 兼容接口
import { HNSWLib } from "@langchain/community/vectorstores/hnswlib";
import { MemoryVectorStore } from "langchain/vectorstores/memory";
import { createReactAgent } from "@langchain/langgraph/prebuilt";
import { DynamicTool } from "@langchain/core/tools";
import { Embeddings } from "@langchain/core/embeddings";
import * as path from "path";
import * as fs from "fs";

// 智谱 AI Embeddings 实现（使用 embedding-3 模型）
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
      throw new Error(`Zhipu Embeddings API error: ${response.statusText}`);
    }

    const data = await response.json() as { data: Array<{ embedding: number[] }> };
    return data.data.map((item) => item.embedding);
  }

  async embedQuery(text: string): Promise<number[]> {
    const result = await this.embedDocuments([text]);
    return result[0];
  }
}

// 手动实现 createRetrieverTool 以避免版本兼容问题
interface Document {
  pageContent: string;
  metadata?: Record<string, unknown>;
}

interface Retriever {
  invoke?: (input: string) => Promise<Document[]>;
  getRelevantDocuments?: (input: string) => Promise<Document[]>;
}

function createRetrieverTool(retriever: Retriever, options: { name: string; description: string }) {
  return new DynamicTool({
    name: options.name,
    description: options.description,
    func: async (input: string) => {
      // 兼容不同版本的 retriever 调用方式
      const docs = await (retriever.invoke 
        ? retriever.invoke(input) 
        : retriever.getRelevantDocuments!(input));
      return docs.map((doc) => doc.pageContent).join("\n\n");
    },
  });
}

// 定义输出结构（用于教研题目生成）
// const parser = StructuredOutputParser.fromZodSchema(
//   z.array(
//     z.object({
//       question: z.string().describe("题目内容"),
//       options: z.array(z.string()).describe("四个选项，如 ['A.xxx', 'B.xxx'...]"),
//       answer: z.string().describe("正确选项的字母，如 'A'"),
//       analysis: z.string().describe("详细的解题思路和知识点解析"),
//     })
//   )
// );

export async function POST(req: Request) {
  try {
    const { content } = await req.json();

    // ============ 原公司网关配置（已注释） ============
    // const openAIApiKey = process.env.TAL_MLOPS_APP_ID && process.env.TAL_MLOPS_APP_KEY 
    //   ? `${process.env.TAL_MLOPS_APP_ID}:${process.env.TAL_MLOPS_APP_KEY}`
    //   : undefined;
    // if (!openAIApiKey) {
    //   console.error("Missing TAL_MLOPS_APP_ID or TAL_MLOPS_APP_KEY in environment variables");
    // }

    // ============ 新配置：智谱 AI ============
    const zhipuApiKey = process.env.ZHIPU_API_KEY || "934ce47d8d6b4a898f7768c21b2ec399.3DMmUrH8yYUC3mjU";
    
    if (!zhipuApiKey) {
      console.error("Missing ZHIPU_API_KEY in environment variables");
    }

    // 1. 加载之前保存的本地索引（使用智谱 Embeddings）
    // 使用绝对路径避免在 Next.js API 路由中路径解析错误
    const indexPath = path.join(process.cwd(), "local_index");
    const embeddings = new ZhipuEmbeddings(zhipuApiKey);
    
     let vectorStore;
     try {
       // 尝试加载 HNSWLib（在某些环境中可能因为原生模块绑定失败）
       vectorStore = await HNSWLib.load(indexPath, embeddings);
       console.log("成功加载 HNSWLib 向量存储");
     } catch (error) {
       console.warn("HNSWLib 加载失败，正在切换到 MemoryVectorStore 纯 JS 备用方案...");
       
       const docstorePath = path.join(indexPath, "docstore.json");
       if (!fs.existsSync(docstorePath)) {
         throw new Error("无法加载向量存储：HNSWLib 不可用且未找到 docstore.json");
       }
       
       // 从 docstore.json 加载原始文档
       const docstoreData = JSON.parse(fs.readFileSync(docstorePath, "utf-8")) as Record<string, {
         pageContent: string;
         metadata?: Record<string, any>;
       }>;
       
       const documents = Object.values(docstoreData).map(d => ({
         pageContent: d.pageContent,
         metadata: d.metadata || {}
       }));

       // 使用纯 JS 的 MemoryVectorStore，这在 Next.js 环境中更稳定
       vectorStore = await MemoryVectorStore.fromDocuments(documents, embeddings);
       console.log(`已成功通过 MemoryVectorStore 加载 ${documents.length} 个备用文档`);
     }

  // 2. 创建检索器：只寻找最相关的 3 条教研规范或往年题目 [cite: 2, 6, 12]
  const retriever = vectorStore.asRetriever(3);
  console.log("------ retriever start----- ");
  console.log("retriever-----", retriever);
  console.log("------ retriever end----- ");

  // 3. 定义工具：让 Agent 具备“查阅往年真题”的能力
  const retrievalTool = createRetrieverTool(retriever, {
    name: "search_exam_history",
    description: "当需要根据往年真题风格出题，或需要参考教研规范时使用此工具。",
  });

  // 4. 初始化 AI Agent（切换到 GLM-4.7-Flash）
    // ============ 原 GPT-5 配置（已注释） ============
    // const model = new ChatOpenAI({
    //   apiKey: openAIApiKey,
    //   configuration: {
    //     baseURL: "http://ai-service.tal.com/openai-compatible/v1",
    //   },
    //   modelName: "gpt-5",
    //   temperature: 1,
    // });

    // ============ 新配置：GLM-4.7-Flash ============
    const model = new ChatOpenAI({
      apiKey: zhipuApiKey,
      configuration: {
        baseURL: "https://open.bigmodel.cn/api/paas/v4",
      },
      modelName: "glm-4.7-flash",
      temperature: 1.0,
      maxTokens: 65536,
    });

    // 5. 创建带工具的 Agent
  const agent = createReactAgent({
    llm: model,
    tools: [retrievalTool],
  });

   // 执行 Agent：它会先去检索 PDF 内容，再生成题目
   const systemPrompt = `你是一位专业的教研专家。你的任务是根据教材内容生成配套练习题。

工作流程：
1. **必须首先**使用 search_exam_history 工具搜索相关的教研规范、往年真题风格或教材背景。
2. 即使工具返回的内容较少或没有直接匹配，也不要道歉，不要解释。请结合你自身的教育知识和工具返回的任何相关信息进行创作。
3. 严格按照教材内容出题，确保难度适中。

输出要求：
- **严禁**输出任何开场白、解释性文字、道歉信或结尾。
- **只允许**输出一个有效的 JSON 数组，格式如下：
[
  {
    "question": "题目内容",
    "options": ["A. xxx", "B. xxx", "C. xxx", "D. xxx"],
    "answer": "A",
    "analysis": "详细解析"
  }
]
- 确保 JSON 格式正确，不要包含 markdown 代码块外包装（如果输出代码块，请确保内容纯净）。`;

  const result = await agent.invoke({
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: content }
    ]
  });

  // 获取 Agent 的最终响应
  const aiResponse = result.messages[result.messages.length - 1].content;
  console.log("AI 原始响应:", aiResponse);

  // 尝试解析 JSON（处理可能的 markdown 代码块包裹）
  let questions;
  try {
    let jsonText: string;
    
    if (typeof aiResponse === 'string') {
      // 如果响应被包裹在代码块中，提取出来
      const jsonMatch = aiResponse.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
      jsonText = jsonMatch ? jsonMatch[1] : aiResponse;
    } else {
      jsonText = JSON.stringify(aiResponse);
    }
    
    questions = JSON.parse(jsonText.trim());
    
    // 确保返回的是数组
    if (!Array.isArray(questions)) {
      questions = [questions];
    }
  } catch (error) {
    console.error("JSON 解析失败:", error);
    console.error("原始响应:", aiResponse);
    
    // 如果解析失败，返回一个包含错误信息的默认题目
    questions = [{
      question: "解析AI响应失败，请重试",
      options: ["A. 选项1", "B. 选项2", "C. 选项3", "D. 选项4"],
      answer: "A",
      analysis: `AI响应内容：${typeof aiResponse === 'string' ? aiResponse.substring(0, 200) : JSON.stringify(aiResponse)}`
    }];
  }

  return Response.json(questions);

    // 2. 模拟 RAG 检索（这一步后续可以替换为真正的向量库查询）
    // const mockRetrievedPoints = "【核心教研规范】：题目需符合初中物理教学大纲，解析需包含公式推导。";

    // // 3. 构建 LCEL 链
    // const prompt = PromptTemplate.fromTemplate(
    //   "你是一位精通教育心理学和学科知识的教研专家。\n" +
    //   "参考背景规范：{context}\n" +
    //   "请基于以下教材内容，为学生生成3道具有代表性的选择题。\n" +
    //   "{format_instructions}\n" +
    //   "教材内容：{input}"
    // );

    // const chain = RunnableSequence.from([
    //   {
    //     context: () => mockRetrievedPoints,
    //     format_instructions: () => parser.getFormatInstructions(),
    //     input: (uInput: string) => uInput,
    //   },
    //   prompt,
    //   model,
    //   parser,
    // ]);

    // // 4. 执行并返回结果
    // const response = await chain.invoke(content);
    // return Response.json(response);

  } catch (error: unknown) {
    console.error("AI 代理服务错误:", error);
    const errorMessage = error instanceof Error ? error.message : "生成失败";
    return Response.json({ error: errorMessage }, { status: 500 });
  }
}