import api from "./axios";

export async function getAuditLogs() {
  const response = await api.get("/audit-logs/");
  return response.data;
}
