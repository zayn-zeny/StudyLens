import useSummary from "../hooks/useSummary";
import { useToast } from "../hooks/useToast";

export default function SummaryPanel({ docId }) {
  const { summary, loading, generate } = useSummary();
  const { addToast } = useToast();

  const handleCopy = async () => {
    if (!summary.length) return;
    await navigator.clipboard.writeText(summary.join("\n"));
    addToast("Summary copied.", "success");
  };

  return (
    <div className="space-y-4">
      <button
        type="button"
        className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white"
        onClick={() => generate(docId)}
        disabled={loading}
      >
        {loading ? "Generating..." : "Generate Summary"}
      </button>

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className="h-3 w-full animate-pulse rounded-full bg-slate-200"
            />
          ))}
        </div>
      ) : summary.length ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <ul className="list-disc space-y-2 pl-4 text-sm text-slate-700">
            {summary.map((item, index) => (
              <li key={`${item}-${index}`}>{item}</li>
            ))}
          </ul>
          <button
            type="button"
            className="mt-4 rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600"
            onClick={handleCopy}
          >
            Copy to clipboard
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-sm text-slate-500">
          Summary will appear here.
        </div>
      )}
    </div>
  );
}
