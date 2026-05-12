import { useCallback, useEffect, useState } from "react";
import { getDocStatus, retryDocument } from "../services/api";
import { useNotes } from "../context/NotesContext";
import { useToast } from "./useToast";

export default function useDocumentProcessor(docId) {
  const [status, setStatus] = useState("idle");
  const [progress, setProgress] = useState(0);
  const [step, setStep] = useState(0);
  const [error, setError] = useState(null);
  const { setProcessing, setProcessingStep } = useNotes();
  const { addToast } = useToast();

  const fetchStatus = useCallback(async () => {
    if (!docId) return;
    try {
      const data = await getDocStatus(docId);
      setStatus(data.status);
      setProgress(data.progress ?? 0);
      setStep(data.step ?? 0);
      setProcessing(data.status === "processing");
      setProcessingStep(data.step ?? 0);
      if (data.status === "error") {
        setError("Processing failed.");
      }
      return data;
    } catch (err) {
      setError(err.message);
      return null;
    }
  }, [docId, setProcessing, setProcessingStep]);

  useEffect(() => {
    if (!docId) return;
    let timer;

    const poll = async () => {
      const data = await fetchStatus();
      if (!data || data.status === "done" || data.status === "error") return;
      timer = setTimeout(poll, 2000);
    };

    poll();
    return () => clearTimeout(timer);
  }, [docId, fetchStatus]);

  const retry = useCallback(async () => {
    if (!docId) return;
    try {
      await retryDocument(docId);
      setError(null);
      setStatus("processing");
      addToast("Retry started.", "info");
    } catch (err) {
      addToast(err.message, "error");
    }
  }, [addToast, docId]);

  return { status, progress, step, error, retry };
}
