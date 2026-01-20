import { ChatOpenAI } from "@langchain/openai";
import { PromptTemplate } from "@langchain/core/prompts";
import { StructuredOutputParser } from "@langchain/core/output_parsers";
import { RunnableSequence } from "@langchain/core/runnables";
import { z } from "zod";

// 定义输出结构（用于教研题目生成）
const parser = StructuredOutputParser.fromZodSchema(
  z.array(
    z.object({
      question: z.string().describe("题目内容"),
      options: z.array(z.string()).describe("四个选项，如 ['A.xxx', 'B.xxx'...]"),
      answer: z.string().describe("正确选项的字母，如 'A'"),
      analysis: z.string().describe("详细的解题思路和知识点解析"),
    })
  )
);

export async function POST(req: Request) {
  try {
    const { content } = await req.json();

    // 1. 适配公司私有网关的 LangChain 初始化
    const openAIApiKey = process.env.TAL_MLOPS_APP_ID && process.env.TAL_MLOPS_APP_KEY 
      ? `${process.env.TAL_MLOPS_APP_ID}:${process.env.TAL_MLOPS_APP_KEY}`
      : undefined;

    if (!openAIApiKey) {
      console.error("Missing TAL_MLOPS_APP_ID or TAL_MLOPS_APP_KEY in environment variables");
    }

    const model = new ChatOpenAI({
      // 关键点：将 ID 和 KEY 按照公司要求的格式拼接
      apiKey: openAIApiKey,
      configuration: {
        baseURL: "http://ai-service.tal.com/openai-compatible/v1",
      },
      modelName: "gpt-5", // 公司平台指定的模型名称
      // 如果平台支持 reasoning_effort，可以通过 modelKwargs 传入
      // modelKwargs: {
      //   reasoning_effort: "high" 
      // },
      temperature: 1,
    });

    // 2. 模拟 RAG 检索（这一步后续可以替换为真正的向量库查询）
    const mockRetrievedPoints = "【核心教研规范】：题目需符合初中物理教学大纲，解析需包含公式推导。";

    // 3. 构建 LCEL 链
    const prompt = PromptTemplate.fromTemplate(
      "你是一位精通教育心理学和学科知识的教研专家。\n" +
      "参考背景规范：{context}\n" +
      "请基于以下教材内容，为学生生成3道具有代表性的选择题。\n" +
      "{format_instructions}\n" +
      "教材内容：{input}"
    );

    const chain = RunnableSequence.from([
      {
        context: () => mockRetrievedPoints,
        format_instructions: () => parser.getFormatInstructions(),
        input: (uInput: string) => uInput,
      },
      prompt,
      model,
      parser,
    ]);

    // 4. 执行并返回结果
    const response = await chain.invoke(content);
    return Response.json(response);

  } catch (error: any) {
    console.error("AI 代理服务错误:", error);
    return Response.json({ error: error.message || "生成失败" }, { status: 500 });
  }
}