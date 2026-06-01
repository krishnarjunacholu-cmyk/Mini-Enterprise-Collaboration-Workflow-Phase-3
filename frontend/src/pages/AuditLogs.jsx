import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import api, { getApiError } from "../api/axios";
import { getAuditLogs } from "../api/auditApi";
import Alert from "../components/Alert";
import AppLayout from "../components/AppLayout";
import LoadingSpinner from "../components/LoadingSpinner";
import { canViewAuditLogs, getStoredUser, saveUser } from "../utils/auth";

function formatDate(value) {
  return value ? new Date(value).toLocaleString() : "None";
}

export default function AuditLogs() {
  const navigate = useNavigate();
  const [user, setUser] = useState(getStoredUser());
  const [auditLogs, setAuditLogs] = useState([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const loadAuditLogs = useCallback(async () => {
    setError("");
    setLoading(true);

    try {
      const meResponse = await api.get("/auth/me");
      saveUser(meResponse.data);
      setUser(meResponse.data);

      if (!canViewAuditLogs(meResponse.data)) {
        setAuditLogs([]);
        return;
      }

      const auditData = await getAuditLogs();
      setAuditLogs(auditData);
    } catch (err) {
      setError(getApiError(err));
      if (err.response?.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login");
      }
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadAuditLogs();
  }, [loadAuditLogs]);

  const filteredLogs = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return auditLogs;

    return auditLogs.filter((log) => {
      return [log.action, log.entity, log.entity_id, log.user_id]
        .filter((value) => value !== null && value !== undefined)
        .some((value) => String(value).toLowerCase().includes(query));
    });
  }, [auditLogs, search]);

  const isAdmin = canViewAuditLogs(user);

  return (
    <AppLayout user={user}>
      <section className="dashboard-header">
        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-indigo-700">System audit</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Audit Logs</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Review immutable records for document access and important workflow actions.
          </p>
        </div>
      </section>

      {error && <Alert className="mt-4">{error}</Alert>}

      {!loading && !isAdmin ? (
        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-950">Access Denied</h2>
          <p className="mt-2 text-sm text-slate-600">Only admins can view audit logs.</p>
        </section>
      ) : (
        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <div>
              <label className="field-label" htmlFor="audit-search">Search audit logs</label>
              <input
                className="input"
                id="audit-search"
                placeholder="Search by action, entity, user id, or entity id"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <button className="btn-secondary" type="button" onClick={loadAuditLogs}>Refresh</button>
          </div>

          <div className="mt-5 overflow-hidden rounded-xl border border-slate-200">
            {loading ? (
              <div className="p-6">
                <LoadingSpinner label="Loading audit logs..." />
              </div>
            ) : filteredLogs.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">No audit logs found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Action</th>
                      <th className="px-4 py-3 font-semibold">Entity</th>
                      <th className="px-4 py-3 font-semibold">Entity ID</th>
                      <th className="px-4 py-3 font-semibold">User ID</th>
                      <th className="px-4 py-3 font-semibold">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="px-4 py-3 font-medium text-slate-950">{log.action}</td>
                        <td className="px-4 py-3 text-slate-700">{log.entity}</td>
                        <td className="px-4 py-3 text-slate-700">{log.entity_id ?? "None"}</td>
                        <td className="px-4 py-3 text-slate-700">{log.user_id ?? "System"}</td>
                        <td className="px-4 py-3 text-slate-600">{formatDate(log.timestamp)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}
    </AppLayout>
  );
}
