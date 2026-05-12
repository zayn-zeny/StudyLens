import { useState } from "react";
import { askQuestion } from "../services/api";
import { useToast } from "./useToast";

export default function useQA(docId) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const { addToast } = useToast();

  const ask = async (question) => {
    if (!question.trim()) return;
    if (!docId) {
      addToast("Select a document first.", "error");
      return;
    }
    const userMessage = { role: "user", content: question.trim() };
    const nextHistory = [...messages, userMessage];
    setMessages((prev) => [...prev, userMessage]);
    setLoading(true);

    try {
      const history = nextHistory
        .filter((msg) => msg.role === "user" || msg.role === "assistant")
        .map((msg) =>
          msg.role === "user"
            ? { question: msg.content }
            : { answer: msg.content }
        );

      const data = await askQuestion(docId, question, history);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.answer },
      ]);
    } catch (error) {
      addToast(error.message, "error");
    } finally {
      setLoading(false);
    }
  };

  return { messages, loading, ask };
}
