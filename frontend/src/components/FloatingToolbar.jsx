import { exportTextAsDocx } from "../utils/exportDocx";
import { useToast } from "../hooks/useToast";

export default function FloatingToolbar({ title, text }) {
  const { addToast } = useToast();

  const handleExport = async () => {
    if (!text) {
      addToast("No text to export.", "error");
      return;
    }
    await exportTextAsDocx({
      title: title ?? "StudyLens Export",
      text,
      filename: `${title ?? "studylens"}.docx`,
    });
    addToast("Export complete.", "success");
  };

  return (
    <div className="sticky bottom-0 z-30 mt-6 rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 shadow-lg backdrop-blur">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="rounded-full border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700"
        >
          Edit
        </button>
        <button
          type="button"
          className="rounded-full border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700"
        >
          Add Tags
        </button>
        <button
          type="button"
          className="rounded-full border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700"
        >
          Move to Folder
        </button>
        <button
          type="button"
          className="rounded-full bg-ink px-4 py-2 text-xs font-semibold text-white"
          onClick={handleExport}
        >
          Export as .docx
        </button>
      </div>
    </div>
  );
}
