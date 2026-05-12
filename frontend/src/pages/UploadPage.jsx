import UploadZone from "../components/UploadZone";

export default function UploadPage() {
  return (
    <div className="space-y-6">
      <UploadZone />
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600 shadow-soft">
        <h3 className="text-lg font-semibold text-ink">How it works</h3>
        <ol className="mt-3 list-decimal space-y-2 pl-4">
          <li>Upload a handwritten page or PDF.</li>
          <li>StudyLens performs layout analysis and OCR.</li>
          <li>Review and edit the recognized text.</li>
          <li>Translate, summarize, or ask questions.</li>
        </ol>
      </div>
    </div>
  );
}
