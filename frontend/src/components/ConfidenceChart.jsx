const getColor = (value) => {
  if (value >= 90) return "bg-emerald-400";
  if (value >= 70) return "bg-amber-400";
  return "bg-rose-400";
};

export default function ConfidenceChart({ regions }) {
  if (!regions?.length) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500 shadow-soft">
        Confidence data will appear after processing.
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
      <h3 className="text-lg font-semibold text-ink">Confidence by region</h3>
      <div className="mt-4 space-y-3">
        {regions.map((region) => (
          <div key={region.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>{region.label}</span>
              <span>{region.confidence}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-200">
              <div
                className={`h-2 rounded-full ${getColor(region.confidence)}`}
                style={{ width: `${region.confidence}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
