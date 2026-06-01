import { useEffect, useState } from "react";

import { getApiError } from "../api/axios";
import { getActivityFeed } from "../api/dashboardApi";
import Alert from "./Alert";
import LoadingSpinner from "./LoadingSpinner";

function formatDate(value) {
  return value ? new Date(value).toLocaleString() : "None";
}

export default function ActivityFeed() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadActivityFeed() {
      setLoading(true);
      setError("");
      try {
        const data = await getActivityFeed();
        setItems(data);
      } catch (err) {
        setError(getApiError(err));
      } finally {
        setLoading(false);
      }
    }

    void loadActivityFeed();
  }, []);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-base font-semibold text-slate-950">Activity Feed</h2>
      <p className="mt-1 text-sm text-slate-600">Recent workflow, document, audit, and notification activity.</p>

      {error && <Alert className="mt-4">Could not load activity feed. {error}</Alert>}

      <div className="mt-5 space-y-4">
        {loading ? (
          <LoadingSpinner label="Loading activity feed..." />
        ) : items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500">
            No activity yet.
          </p>
        ) : (
          items.map((item, index) => (
            <article className="border-l-2 border-indigo-200 pl-4" key={`${item.type}-${item.entity_id}-${item.created_at}-${index}`}>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-slate-950">{item.title}</h3>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold capitalize text-slate-600">
                  {item.type.replaceAll("_", " ")}
                </span>
              </div>
              <p className="mt-1 text-sm leading-5 text-slate-600">{item.message}</p>
              <p className="mt-1 text-xs text-slate-500">
                {item.entity} #{item.entity_id ?? "none"} | User #{item.user_id ?? "system"} | {formatDate(item.created_at)}
              </p>
            </article>
          ))
        )}
      </div>
    </section>
  );
}
