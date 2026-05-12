import { useState } from "react";
import useQA from "../hooks/useQA";

export default function QAChat({ docId }) {
  const [question, setQuestion] = useState("");
  const { messages, loading, ask } = useQA(docId);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const trimmed = question.trim();
    if (!trimmed) return;
    setQuestion("");
    await ask(trimmed);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-3 overflow-auto pr-2">
        {messages.length ? (
          messages.map((msg, index) => (
            <div
              key={`${msg.role}-${index}`}
              className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm shadow-sm ${
                msg.role === "user"
                  ? "ml-auto bg-ink text-white"
                  : "bg-white text-slate-700"
              }`}
            >
              {msg.content}
            </div>
          ))
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-sm text-slate-500">
            Ask a question about this document.
          </div>
        )}

        {loading ? (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400" />
            <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:120ms]" />
            <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:240ms]" />
            <span>Thinking...</span>
          </div>
        ) : null}
      </div>

      <form onSubmit={handleSubmit} className="mt-4 flex gap-2">
        <input
          type="text"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Ask a question..."
          className="flex-1 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm"
        />
        <button
          type="submit"
          className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white"
          disabled={loading}
        >
          Ask
        </button>
      </form>
    </div>
  );
}
