import { useEffect, useState } from "react";

import { getApiError } from "../api/axios";
import { getDocument, getTaskDocuments } from "../api/documentApi";
import Alert from "./Alert";
import DocumentUpload from "./DocumentUpload";
import LoadingSpinner from "./LoadingSpinner";

export default function TaskDocuments({ taskId }) {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState(null);
  const [error, setError] = useState("");

  async function loadDocuments() {
    setError("");
    setLoading(true);
    try {
      const data = await getTaskDocuments(taskId);
      setDocuments(data);
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadDocuments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId]);

  async function downloadDocument(document) {
    setDownloadingId(document.id);
    setError("");
    try {
      const data = await getDocument(document.id);
      const url = window.URL.createObjectURL(new Blob([data]));
      const link = window.document.createElement("a");
      link.href = url;
      link.download = document.file_name;
      window.document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setDownloadingId(null);
    }
  }

  return (
    <section className="space-y-4">
      <DocumentUpload taskId={taskId} onUploaded={loadDocuments} />
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="text-base font-semibold text-slate-950">Documents</h2>
        {error && <Alert className="mt-3">{error}</Alert>}
        <div className="mt-5 space-y-3">
          {loading ? (
            <LoadingSpinner label="Loading documents..." />
          ) : documents.length === 0 ? (
            <p className="rounded-md border border-dashed border-slate-300 p-4 text-sm text-slate-500">
              No documents uploaded yet.
            </p>
          ) : (
            documents.map((document) => (
              <article className="rounded-xl border border-slate-200 bg-slate-50 p-3" key={document.id}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-950">{document.file_name}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Version {document.version} | Uploaded by User #{document.uploaded_by_id} |{" "}
                      {new Date(document.created_at).toLocaleString()}
                    </p>
                  </div>
                  <button
                    className="btn-secondary"
                    disabled={downloadingId === document.id}
                    type="button"
                    onClick={() => downloadDocument(document)}
                  >
                    {downloadingId === document.id ? "Opening..." : "Download"}
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      </section>
    </section>
  );
}
