import { useState } from "react";
import { searchDocuments } from "../services/api";
import { useToast } from "../hooks/useToast";
import QAChat from "../components/QAChat";
import { Link } from "react-router-dom";

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const { addToast } = useToast();
  const statusLabels = {
    done: "Digitized",
    processing: "Processing",
    error: "Error",
  };

  const handleSearch = async (event) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setLoading(true);
    try {
      const data = await searchDocuments(trimmed);
      setResults(data.results ?? []);
    } catch (error) {
      addToast(error.message, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
        <h2 className="text-2xl font-semibold text-ink">Search all notes</h2>
        <form onSubmit={handleSearch} className="mt-4 flex gap-3">
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search across all documents..."
            className="flex-1 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white"
          >
            {loading ? "Searching..." : "Search"}
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
        <h3 className="text-lg font-semibold text-ink">Results</h3>
        <div className="mt-4 space-y-3">
          {results.length ? (
            results.map((result) => (
              <Link
                key={result.id}
                to={`/doc/${result.id}`}
                className="block rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 transition hover:border-accent"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-ink">{result.title}</span>
                  <span className="text-xs uppercase text-slate-500">
                    {statusLabels[result.status] ?? result.status}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {result.snippet}
                </p>
              </Link>
            ))
          ) : (
            <p className="text-sm text-slate-500">
              Run a search to see matching documents.
            </p>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
        <h3 className="text-lg font-semibold text-ink">Ask across all notes</h3>
        <p className="mt-2 text-sm text-slate-600">
          Use the assistant to answer questions using every uploaded document.
        </p>
        <div className="mt-4 h-[360px]">
          <QAChat docId="all" />
        </div>
      </div>
    </div>
  );
}
