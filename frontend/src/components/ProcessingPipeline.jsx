import useDocumentProcessor from "../hooks/useDocumentProcessor";

const steps = [
  { label: "Upload", icon: "⬆️" },
  { label: "Layout Analysis", icon: "📐" },
  { label: "HTR", icon: "✍️" },
  { label: "Translate", icon: "🌍" },
  { label: "Summarize", icon: "🧠" },
];

export default function ProcessingPipeline({ docId }) {
  const { status, progress, step, error, retry } = useDocumentProcessor(docId);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-ink">Processing pipeline</h3>
        <span className="text-xs font-semibold uppercase text-slate-500">
          {status}
        </span>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-5">
        {steps.map((item, index) => {
          const isDone = status === "done" || index < step;
          const isActive = status === "processing" && index === step;
          const isError = status === "error" && index === step;

          return (
            <div key={item.label} className="flex flex-col items-center gap-2">
              <div
                className={`relative flex h-12 w-12 items-center justify-center rounded-full border text-sm font-semibold ${
                  isError
                    ? "border-rose-200 bg-rose-50 text-rose-600"
                    : isDone
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-slate-200 bg-slate-50 text-slate-500"
                }`}
              >
                <span>{item.icon}</span>
                {isActive ? (
                  <span className="absolute -inset-1 animate-pulse rounded-full border-2 border-accent/60" />
                ) : null}
              </div>
              <span className="text-xs font-semibold text-slate-600">
                {item.label}
              </span>
            </div>
          );
        })}
      </div>

      <div className="mt-6 h-2 w-full rounded-full bg-slate-200">
        <div
          className="h-2 rounded-full bg-accent transition-all"
          style={{ width: `${progress}%` }}
        />
      </div>

      {error ? (
        <div className="mt-4 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span>{error}</span>
          <button
            type="button"
            className="text-xs font-semibold uppercase text-rose-700"
            onClick={retry}
          >
            Retry
          </button>
        </div>
      ) : null}
    </div>
  );
}
