import { useState } from "react";
import { translateDocument } from "../services/api";
import { useToast } from "./useToast";

export default function useTranslation() {
  const [translatedText, setTranslatedText] = useState("");
  const [language, setLanguage] = useState("");
  const [loading, setLoading] = useState(false);
  const { addToast } = useToast();

  const translate = async (docId, targetLanguage) => {
    if (!docId) return;
    setLoading(true);
    try {
      const data = await translateDocument(docId, targetLanguage);
      setTranslatedText(data.text);
      setLanguage(data.language ?? targetLanguage);
      addToast("Translation complete.", "success");
    } catch (error) {
      addToast(error.message, "error");
    } finally {
      setLoading(false);
    }
  };

  return {
    translatedText,
    language,
    loading,
    translate,
  };
}
