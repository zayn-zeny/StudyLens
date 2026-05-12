import { useEffect, useMemo, useRef } from "react";

const escapeHtml = (value) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const buildHtml = (tokens, text) => {
  if (!tokens?.length) return escapeHtml(text ?? "");
  return tokens
    .map((token) => {
      if (token.text === "\n") {
        return "<br />";
      }
      const safeText = escapeHtml(token.text);
      if (token.confidence !== null && token.confidence < 80) {
        return `<span class="rounded bg-amber-200/70 px-1 text-amber-900">${safeText}</span>`;
      }
      return safeText;
    })
    .join("");
};

export default function RecognizedTextEditor({
  text,
  tokens,
  overallConfidence,
  onSave,
}) {
  const editorRef = useRef(null);
  const wordCount = useMemo(
    () => text?.trim().split(/\s+/).filter(Boolean).length ?? 0,
    [text]
  );
  const confidenceValue = Number.isFinite(overallConfidence)
    ? overallConfidence.toFixed(1)
    : "0.0";

  useEffect(() => {
    if (!editorRef.current) return;
    editorRef.current.innerHTML = buildHtml(tokens, text);
  }, [tokens, text]);

  const handleBlur = () => {
    if (!editorRef.current) return;
    const updated = editorRef.current.innerText;
    if (onSave) {
      onSave(updated);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-semibold text-ink">Recognized text</h3>
        <div className="flex items-center gap-4 text-xs text-slate-500">
          <span>{wordCount} words</span>
          <span>{confidenceValue}% confidence</span>
        </div>
      </div>
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        onBlur={handleBlur}
        className="mt-4 min-h-[240px] rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-7 text-slate-800 focus:outline-none"
      />
    </div>
  );
}
