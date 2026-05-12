import { NavLink } from "react-router-dom";

export default function Topbar() {
  return (
    <div className="sticky top-0 z-40 flex items-center justify-between border-b border-slate-200 bg-parchment/90 px-8 py-4 backdrop-blur">
      <div>
        <h2 className="text-xl font-semibold text-ink">Smart Notes Workspace</h2>
        <p className="text-xs text-slate-500">
          Digitize, translate, summarize, and explore your handwritten notes.
        </p>
      </div>
      <div className="flex items-center gap-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
        <NavLink to="/" className="rounded-full border border-slate-200 px-3 py-2">
          Upload
        </NavLink>
        <NavLink
          to="/search"
          className="rounded-full border border-slate-200 px-3 py-2"
        >
          Search
        </NavLink>
      </div>
    </div>
  );
}
