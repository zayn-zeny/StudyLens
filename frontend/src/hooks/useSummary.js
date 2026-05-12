import { useState } from "react";
import { summarizeDocument } from "../services/api";
import { useToast } from "./useToast";

export default function useSummary() {
  const [summary, setSummary] = useState([]);
  const [loading, setLoading] = useState(false);
  const { addToast } = useToast();

  const generate = async (docId) => {
    if (!docId) return;
    setLoading(true);
    try {
      const data = await summarizeDocument(docId);
      setSummary(data.summary ?? []);
      addToast("Summary generated.", "success");
    } catch (error) {
      addToast(error.message, "error");
    } finally {
      setLoading(false);
    }
  };

  return { summary, loading, generate };
}
