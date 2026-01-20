"use client";
import { useState } from 'react';
import { Loader2, FileDown } from 'lucide-react';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

export default function EduAgent() {
  const [text, setText] = useState("");
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(false);

  const generateQuestions = async () => {
    setLoading(true);
    const res = await fetch('/api/generate', {
      method: 'POST',
      body: JSON.stringify({ content: text }),
    });
    const data = await res.json();
    setQuestions(data);
    setLoading(false);
  };

  const exportPDF = async () => {
    try {
      const element = document.getElementById('quiz-content');
      if (!element) {
        alert("未找到练习题内容，无法导出");
        return;
      }
      const canvas = await html2canvas(element);
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF();
      
      // 自动调整图片宽度适配 PDF A4 纸张
      const imgProps = pdf.getImageProperties(imgData);
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
      
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save("讲义练习.pdf");
    } catch (error) {
      console.error("导出 PDF 失败:", error);
      alert("导出 PDF 失败，请查看控制台报错");
    }
  };

  return (
    <main className="p-8 max-w-4xl mx-auto space-y-6">
      <h1 className="text-3xl font-bold">教育 AI 智能出题助手</h1>
      
      <textarea 
        className="w-full h-40 p-4 border rounded-xl text-black"
        placeholder="请粘贴教材内容（如：摩擦力的定义...）"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />

      <button 
        onClick={generateQuestions}
        disabled={loading}
        className="bg-blue-600 text-white px-6 py-2 rounded-lg flex items-center gap-2 hover:bg-blue-700 disabled:bg-gray-400"
      >
        {loading && <Loader2 className="animate-spin" />}
        生成练习题 (LangChain Agent)
      </button>

      {questions.length > 0 && (
        <div className="space-y-6 border-t pt-6">
          <div id="quiz-content" className="p-6 rounded-lg shadow" style={{ backgroundColor: '#ffffff', color: '#000000' }}>
            <h2 className="text-xl font-bold mb-4">配套练习题</h2>
            {questions.map((q: any, i: number) => (
              <div key={i} className="mb-6 border-b pb-4" style={{ borderBottomColor: '#e5e7eb' }}>
                <p className="font-semibold">{i+1}. {q.question}</p>
                <div className="grid grid-cols-2 gap-2 my-2">
                  {q.options.map((opt: string) => <div key={opt} className="text-sm">· {opt}</div>)}
                </div>
                <p className="text-sm" style={{ color: '#16a34a' }}>答案：{q.answer}</p>
                <p className="text-xs mt-1" style={{ color: '#6b7280' }}>解析：{q.analysis}</p>
              </div>
            ))}
          </div>
          <button onClick={exportPDF} className="flex items-center gap-2 text-blue-600 border border-blue-600 px-4 py-2 rounded">
            <FileDown size={18} /> 导出 PDF 讲义
          </button>
        </div>
      )}
    </main>
  );
}