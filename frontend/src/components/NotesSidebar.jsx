import { NavLink, useParams } from "react-router-dom";
import { useNotes } from "../context/NotesContext";

const statusStyles = {
  done: "bg-emerald-100 text-emerald-700",
  processing: "bg-amber-100 text-amber-700",
  error: "bg-rose-100 text-rose-700",
};
const statusLabels = {
  done: "Digitized",
  processing: "Processing",
  error: "Error",
};

const formatDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  return date.toLocaleDateString();
};

export default function NotesSidebar() {
  const { notes } = useNotes();
  const { id } = useParams();

  return (
    <aside className="fixed inset-y-0 left-0 w-[220px] border-r border-ink/20 bg-ink px-4 py-6 text-white">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">StudyLens</h1>
      </div>

      <NavLink
        to="/"
        className="mt-6 inline-flex w-full items-center justify-center rounded-full bg-accent px-3 py-2 text-xs font-semibold text-ink"
      >
        New Upload
      </NavLink>

      <div className="mt-6 space-y-3">
        <p className="text-xs font-semibold uppercase tracking-widest text-slate-300">
          Notes
        </p>
        <div className="space-y-3">
          {notes.map((note) => {
            const isActive = id === note.id;
            return (
              <NavLink
                key={note.id}
                to={`/doc/${note.id}`}
                className={`block rounded-xl px-3 py-2 text-xs transition ${
                  isActive
                    ? "bg-white/10 text-white"
                    : "text-slate-200 hover:bg-white/5"
                }`}
              >
                <div className="font-semibold text-sm">{note.title}</div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-slate-300">
                  <span>{formatDate(note.created_at)}</span>
                  <span>{note.page_count} pg</span>
                </div>
                <span
                  className={`mt-2 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    statusStyles[note.status] ?? "bg-slate-200 text-slate-700"
                  }`}
                >
                  {statusLabels[note.status] ?? note.status}
                </span>
              </NavLink>
            );
          })}
          {!notes.length ? (
            <p className="text-xs text-slate-300">
              No documents yet. Upload to get started.
            </p>
          ) : null}
        </div>
      </div>
    </aside>
  );
}
