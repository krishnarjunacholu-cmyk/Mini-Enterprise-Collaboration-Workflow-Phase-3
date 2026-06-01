import api from "./axios";

export async function getDashboardSummary() {
  const response = await api.get("/dashboard/summary");
  return response.data;
}

export async function getTaskDistribution() {
  const response = await api.get("/dashboard/task-distribution");
  return response.data;
}

export async function getPriorityDistribution() {
  const response = await api.get("/dashboard/priority-distribution");
  return response.data;
}

export async function getApprovalSummary() {
  const response = await api.get("/dashboard/approval-summary");
  return response.data;
}

export async function getRecentActivity() {
  const response = await api.get("/dashboard/recent-activity");
  return response.data;
}

export async function getAISummary() {
  const response = await api.get("/dashboard/ai-summary");
  return response.data;
}

export async function getActivityFeed() {
  const response = await api.get("/dashboard/activity-feed");
  return response.data;
}
