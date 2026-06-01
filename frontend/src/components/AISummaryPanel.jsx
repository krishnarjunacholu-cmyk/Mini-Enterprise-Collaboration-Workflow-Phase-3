import { useEffect, useState } from "react";

import { getApiError } from "../api/axios";
import { getAISummary } from "../api/dashboardApi";
import Alert from "./Alert";
import LoadingSpinner from "./LoadingSpinner";

const insightStyles = {
  success: "border-emerald-100 bg-emerald-50 text-emerald-700",
  warning: "border-amber-100 bg-amber-50 text-amber-700",
  danger: "border-red-100 bg-red-50 text-red-700",
  info: "border-indigo-100 bg-indigo-50 text-indigo-700",
  neutral: "border-slate-200 bg-slate-50 text-slate-700",
};

export default function AISummaryPanel() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadSummary() {
      setLoading(true);
      setError("");
      try {
        const data = await getAISummary();
        setSummary(data);
      } catch (err) {
        setError(getApiError(err));
      } finally {
        setLoading(false);
      }
    }

    void loadSummary();
  }, []);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-indigo-700">AI-style insights</p>
          <h2 className="mt-2 text-lg font-semibold text-slate-950">Workflow Intelligence</h2>
        </div>
        <span className="rounded-full bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
          Rule based
        </span>
      </div>

      {error && <Alert className="mt-4">Could not load AI summary. {error}</Alert>}

      {loading ? (
        <div className="mt-5">
          <LoadingSpinner label="Loading AI summary..." />
        </div>
      ) : summary ? (
        <div className="mt-5 space-y-5">
          <p className="rounded-xl border border-indigo-100 bg-indigo-50 p-4 text-sm leading-6 text-indigo-800">
            {summary.summary}
          </p>

          {summary.insights.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500">
              No insights available right now.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {summary.insights.map((insight) => (
                <article
                  className={`rounded-xl border p-4 ${insightStyles[insight.type] || insightStyles.neutral}`}
                  key={`${insight.title}-${insight.type}`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-sm font-semibold">{insight.title}</h3>
                    {insight.count !== null && insight.count !== undefined && (
                      <span className="rounded-full bg-white/70 px-2 py-0.5 text-xs font-bold">
                        {insight.count}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm leading-5">{insight.message}</p>
                </article>
              ))}
            </div>
          )}

          <div>
            <h3 className="text-sm font-semibold text-slate-950">Recommended Next Actions</h3>
            <ul className="mt-3 space-y-2">
              {summary.recommendations.map((recommendation) => (
                <li className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700" key={recommendation}>
                  {recommendation}
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
    </section>
  );
}
