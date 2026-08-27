/* ==============================================================
   api.js
   Thin wrapper around fetch() for talking to the backend API
   (backend/server.js). Change API_BASE if your API runs elsewhere.
   ============================================================== */

const API_BASE = "http://localhost:4000/api";

// Hardcoded for demo purposes — replace with the logged-in admin's
// real id once you have authentication in place.
const CURRENT_ADMIN_ID = 1;

async function handleResponse(res) {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.json();
}

const api = {
  getStats() {
    return fetch(`${API_BASE}/stats`).then(handleResponse);
  },

  getReports({ status, search } = {}) {
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (search) params.set("search", search);
    const query = params.toString() ? `?${params.toString()}` : "";
    return fetch(`${API_BASE}/reports${query}`).then(handleResponse);
  },

  getReportById(id) {
    return fetch(`${API_BASE}/reports/${id}`).then(handleResponse);
  },

  postAction(id, action, note) {
    return fetch(`${API_BASE}/reports/${id}/actions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, adminId: CURRENT_ADMIN_ID, note }),
    }).then(handleResponse);
  },

  exportReportsUrl() {
    return `${API_BASE}/reports/export`;
  },
};
