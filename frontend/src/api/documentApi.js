import api from "./axios";

export async function uploadDocument(formData) {
  const response = await api.post("/documents/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data;
}

export async function getDocument(documentId) {
  const response = await api.get(`/documents/${documentId}`, {
    responseType: "blob",
  });
  return response.data;
}

export async function getTaskDocuments(taskId) {
  const response = await api.get(`/documents/task/${taskId}`);
  return response.data;
}
