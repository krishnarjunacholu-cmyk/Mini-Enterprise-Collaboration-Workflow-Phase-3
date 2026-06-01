import { useState } from "react";

import { getApiError } from "../api/axios";
import { uploadDocument as uploadDocumentRequest } from "../api/documentApi";
import Alert from "./Alert";

const allowedExtensions = ["pdf", "doc", "docx", "xls", "xlsx", "png", "jpg", "jpeg", "txt"];

export default function DocumentUpload({ taskId, onUploaded }) {
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function chooseFile(event) {
    const selected = event.target.files?.[0] || null;
    setError("");
    setMessage("");

    if (!selected) {
      setFile(null);
      return;
    }

    const extension = selected.name.split(".").pop()?.toLowerCase();
    if (!allowedExtensions.includes(extension)) {
      setFile(null);
      setError("Unsupported file type");
      return;
    }

    if (selected.size > 10 * 1024 * 1024) {
      setFile(null);
      setError("File size exceeds 10 MB limit");
      return;
    }

    setFile(selected);
  }

  async function uploadDocument(event) {
    event.preventDefault();
    if (!file) {
      setError("Choose a document before uploading.");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);
    if (taskId) {
      formData.append("task_id", taskId);
    }

    setSaving(true);
    setError("");
    setMessage("");
    try {
      await uploadDocumentRequest(formData);
      setFile(null);
      setMessage("Document uploaded successfully.");
      onUploaded?.();
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" onSubmit={uploadDocument}>
      <h2 className="text-base font-semibold text-slate-950">Upload Document</h2>
      <p className="mt-1 text-sm text-slate-600">PDF, Office, image, and text files up to 10 MB.</p>
      {error && <Alert className="mt-3">{error}</Alert>}
      {message && <Alert className="mt-3" type="success">{message}</Alert>}
      <div className="mt-4 grid gap-3">
        <input className="input" type="file" onChange={chooseFile} />
        <button className="btn-primary" disabled={saving} type="submit">
          {saving ? "Uploading..." : "Upload"}
        </button>
      </div>
    </form>
  );
}
