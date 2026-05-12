import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import ProcessingPipeline from "../components/ProcessingPipeline";
import RecognizedTextEditor from "../components/RecognizedTextEditor";
import ConfidenceChart from "../components/ConfidenceChart";
import TranslatePanel from "../components/TranslatePanel";
import SummaryPanel from "../components/SummaryPanel";
import QAChat from "../components/QAChat";
import FloatingToolbar from "../components/FloatingToolbar";
import { getDocument, updateDocText } from "../services/api";
import { useNotes } from "../context/NotesContext";
import { useToast } from "../hooks/useToast";

const tabs = [
  { id: "translate", label: "Translate" },
  { id: "summary", label: "Summary" },
  { id: "ask", label: "Ask" },
];

export default function DocumentViewerPage() {
  const { id } = useParams();
  const [doc, setDoc] = useState(null);
  const [activeTab, setActiveTab] = useState("translate");
  const [loading, setLoading] = useState(true);
  const { setActiveNote, updateNote, refreshNotes } = useNotes();
  const { addToast } = useToast();

  useEffect(() => {
    const fetchDoc = async () => {
      if (!id) return;
      setLoading(true);
      try {
        const data = await getDocument(id);
        setDoc(data);
        setActiveNote(data);
        updateNote(data);
        await refreshNotes();
      } catch (error) {
        addToast(error.message, "error");
      } finally {
        setLoading(false);
      }
    };
    fetchDoc();
  }, [addToast, id, refreshNotes, setActiveNote, updateNote]);

  const handleSave = async (text) => {
    if (!id) return;
    try {
      await updateDocText(id, text);
      const updated = await getDocument(id);
      setDoc(updated);
      updateNote(updated);
      addToast("Edits saved.", "success");
    } catch (error) {
      addToast(error.message, "error");
    }
  };

  if (loading && !doc) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500 shadow-soft">
        Loading document...
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700 shadow-soft">
        Document not found.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ProcessingPipeline docId={id} />

      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <div className="space-y-6">
          <RecognizedTextEditor
            text={doc.text}
            tokens={doc.tokens}
            overallConfidence={doc.overall_confidence}
            onSave={handleSave}
          />
          <ConfidenceChart regions={doc.confidence_by_region} />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
          <div className="flex flex-wrap gap-2">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-full px-4 py-2 text-xs font-semibold ${
                  activeTab === tab.id
                    ? "bg-ink text-white"
                    : "border border-slate-200 text-slate-600"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="mt-6">
            <div className={activeTab === "translate" ? "block" : "hidden"}>
              <TranslatePanel docId={id} title={doc.title} />
            </div>
            <div className={activeTab === "summary" ? "block" : "hidden"}>
              <SummaryPanel docId={id} />
            </div>
            <div className={activeTab === "ask" ? "block" : "hidden"}>
              <QAChat docId={id} />
            </div>
          </div>
        </div>
      </div>

      <FloatingToolbar title={doc.title} text={doc.text} />
    </div>
  );
}
