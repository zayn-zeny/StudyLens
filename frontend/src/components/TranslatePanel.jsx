import { useState } from "react";
import useTranslation from "../hooks/useTranslation";
import { exportTextAsDocx } from "../utils/exportDocx";
import { useToast } from "../hooks/useToast";

const languages = [
  "Urdu",
  "Arabic",
  "French",
  "Spanish",
  "German",
  "Chinese",
  "Hindi",
];

export default function TranslatePanel({ docId, title }) {
  const [targetLang, setTargetLang] = useState(languages[0]);
  const { translatedText, language, loading, translate } = useTranslation();
  const { addToast } = useToast();

  const handleCopy = async () => {
    if (!translatedText) return;
    await navigator.clipboard.writeText(translatedText);
    addToast("Translation copied.", "success");
  };

  const handleExport = async () => {
    if (!translatedText) return;
    await exportTextAsDocx({
      title: `${title ?? "StudyLens"} (${language ?? targetLang})`,
      text: translatedText,
      filename: `${title ?? "translation"}.docx`,
    });
    addToast("Export complete.", "success");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={targetLang}
          onChange={(event) => setTargetLang(event.target.value)}
          className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700"
        >
          {languages.map((lang) => (
            <option key={lang} value={lang}>
              {lang}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white"
          onClick={() => translate(docId, targetLang)}
          disabled={loading}
        >
          {loading ? "Translating..." : "Translate"}
        </button>
      </div>

      {translatedText ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
            {language ?? targetLang}
          </span>
          <p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">
            {translatedText}
          </p>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              className="rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600"
              onClick={handleCopy}
            >
              Copy
            </button>
            <button
              type="button"
              className="rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600"
              onClick={handleExport}
            >
              Export
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-sm text-slate-500">
          Translation will appear here.
        </div>
      )}
    </div>
  );
}
