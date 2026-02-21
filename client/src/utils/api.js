const API_BASE = "/api";

function getToken() {
  return localStorage.getItem("studypulse_token");
}

function setToken(token) {
  localStorage.setItem("studypulse_token", token);
}

function clearToken() {
  localStorage.removeItem("studypulse_token");
  localStorage.removeItem("studypulse_user");
}

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("studypulse_user"));
  } catch {
    return null;
  }
}

function setStoredUser(user) {
  localStorage.setItem("studypulse_user", JSON.stringify(user));
}

async function apiCall(endpoint, options = {}) {
  const token = getToken();
  const headers = { "Content-Type": "application/json", ...options.headers };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });

  if (res.status === 401) {
    clearToken();
    window.location.reload();
    throw new Error("Session expired");
  }

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

async function apiUpload(endpoint, file) {
  const token = getToken();
  const formData = new FormData();
  formData.append("file", file);

  const res = await fetch(`${API_BASE}${endpoint}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Upload failed");
  return data;
}

// Auth
export async function register(email, password, fullName, university, course) {
  const data = await apiCall("/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password, fullName, university, course }),
  });
  setToken(data.token);
  setStoredUser(data.user);
  return data;
}

export async function login(email, password) {
  const data = await apiCall("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  setToken(data.token);
  setStoredUser(data.user);
  return data;
}

export function logout() {
  clearToken();
}

export function isAuthenticated() {
  return !!getToken();
}

export { getStoredUser };

// Dashboard
export async function getDashboard() {
  return apiCall("/dashboard");
}

// Modules
export async function getModules() {
  return apiCall("/modules");
}

export async function createModule(name, code, credits, semester) {
  return apiCall("/modules", {
    method: "POST",
    body: JSON.stringify({ name, code, credits, semester }),
  });
}

export async function deleteModule(id) {
  return apiCall(`/modules/${id}`, { method: "DELETE" });
}

// Deadlines
export async function getDeadlines() {
  return apiCall("/deadlines");
}

export async function createDeadline(moduleId, title, dueDate, weight, description) {
  return apiCall("/deadlines", {
    method: "POST",
    body: JSON.stringify({ moduleId, title, dueDate, weight, description }),
  });
}

export async function updateDeadline(id, updates) {
  return apiCall(`/deadlines/${id}`, {
    method: "PATCH",
    body: JSON.stringify(updates),
  });
}

export async function deleteDeadline(id) {
  return apiCall(`/deadlines/${id}`, { method: "DELETE" });
}

// Self-reports
export async function getSelfReports() {
  return apiCall("/self-reports");
}

export async function submitSelfReport(stressLevel, sleepHours, studyHours, mood, notes) {
  return apiCall("/self-reports", {
    method: "POST",
    body: JSON.stringify({ stressLevel, sleepHours, studyHours, mood, notes }),
  });
}

// Moodle
export async function uploadMoodle(file) {
  return apiUpload("/moodle/upload", file);
}

// AI Insights
export async function generateAIInsights() {
  return apiCall("/insights/generate", { method: "POST" });
}

export async function getCachedInsights() {
  return apiCall("/insights/cached");
}

export async function getModuleAnalysis(moduleId) {
  return apiCall("/insights/module", {
    method: "POST",
    body: JSON.stringify({ moduleId }),
  });
}
