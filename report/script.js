/* ==============================================================
   script.js
   Renders the page using LIVE data from the API (js/api.js ->
   backend/server.js -> PostgreSQL). Replaces the old data.js mock.
   ============================================================== */

let selectedReportId = null;

document.addEventListener("DOMContentLoaded", () => {
  loadStats();
  loadReports();
  bindGlobalButtons();
});

/* ---------------- STAT CARDS ---------------- */
const STAT_META = {
  pending:   { label: "Pending Reports", icon: "⏱", iconClass: "icon-pending" },
  review:    { label: "Under Review",    icon: "🔍", iconClass: "icon-review" },
  suspended: { label: "Suspended",       icon: "🚫", iconClass: "icon-suspended" },
  resolved:  { label: "Resolved",        icon: "✔",  iconClass: "icon-resolved" },
};

async function loadStats() {
  const container = document.getElementById("statCards");
  try {
    const stats = await api.getStats();
    container.innerHTML = Object.keys(STAT_META).map(key => {
      const meta = STAT_META[key];
      return `
        <div class="stat-card">
          <div class="stat-card-top">
            <div class="stat-icon ${meta.iconClass}">${meta.icon}</div>
          </div>
          <div class="stat-value">${formatNumber(stats[key] ?? 0)}</div>
          <div class="stat-label">${meta.label}</div>
        </div>
      `;
    }).join("");
  } catch (err) {
    console.error(err);
    container.innerHTML = `<div class="stat-card">Could not load stats. Is the API running?</div>`;
  }
}

/* ---------------- REPORTS TABLE ---------------- */
async function loadReports(filters = {}) {
  const tbody = document.getElementById("reportsTableBody");
  tbody.innerHTML = `<tr><td colspan="7">Loading reports…</td></tr>`;

  try {
    const reports = await api.getReports(filters);

    if (reports.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7">No reports match this filter.</td></tr>`;
      return;
    }

    // Auto-select the first report if nothing is selected yet
    if (!selectedReportId) selectedReportId = reports[0].id;

    tbody.innerHTML = reports.map(r => `
      <tr class="${r.id === selectedReportId ? "selected" : ""}" data-id="${r.id}">
        <td>#${r.report_code}</td>
        <td>
          <div class="user-cell">
            <img src="${r.reported_avatar || fallbackAvatar()}" alt="${r.reported_username}">
            <span>${r.reported_username}</span>
          </div>
        </td>
        <td>${r.reporter_username}</td>
        <td><span class="tag ${tagClass(r.reason_tag)}">${r.reason_label}</span></td>
        <td>${formatDate(r.created_at)}</td>
        <td><span class="status ${r.status}">${statusLabel(r.status)}</span></td>
        <td><button class="btn btn-primary btn-sm">View</button></td>
      </tr>
    `).join("");

    tbody.querySelectorAll("tr[data-id]").forEach(row => {
      row.addEventListener("click", () => selectReport(row.dataset.id));
    });

    // Load detail for whichever report is currently selected
    loadDetail(selectedReportId);
  } catch (err) {
    console.error(err);
    tbody.innerHTML = `<tr><td colspan="7">Could not load reports. Is the API running on localhost:4000?</td></tr>`;
  }
}

function selectReport(id) {
  selectedReportId = id;
  document.querySelectorAll("#reportsTableBody tr").forEach(row => {
    row.classList.toggle("selected", row.dataset.id === String(id));
  });
  loadDetail(id);
}

/* ---------------- DETAIL PANEL ---------------- */
async function loadDetail(id) {
  const panel = document.getElementById("reportDetail");
  panel.innerHTML = `<p>Loading report details…</p>`;

  try {
    const r = await api.getReportById(id);
    panel.innerHTML = renderDetailHtml(r);

    panel.querySelectorAll("[data-action]").forEach(btn => {
      btn.addEventListener("click", () => handleAction(btn.dataset.action, r));
    });
  } catch (err) {
    console.error(err);
    panel.innerHTML = `<p>Could not load report detail.</p>`;
  }
}

function renderDetailHtml(r) {
  return `
    <div class="detail-header">
      <div>
        <h2>Report Details</h2>
        <div class="detail-meta">ID #${r.report_code} · ${formatDate(r.created_at)}</div>
      </div>
      <span class="badge">${statusLabel(r.status).toUpperCase()}</span>
    </div>

    <div class="detail-section">
      <div class="people-grid">
        <div class="person-card">
          <div class="person-role">REPORTER</div>
          <div class="person-name-row">
            <img src="${r.reporter_avatar || fallbackAvatar()}" alt="${r.reporter_username}">
            <div>
              <div class="person-name">${r.reporter_username}</div>
              <div class="person-sub">Trust: ${r.reporter_trust_score}%</div>
            </div>
          </div>
        </div>
        <div class="person-card">
          <div class="person-role reported">REPORTED USER</div>
          <div class="person-name-row">
            <img src="${r.reported_avatar || fallbackAvatar()}" alt="${r.reported_username}">
            <div>
              <div class="person-name">${r.reported_username}</div>
              <div class="person-sub">ID: ${String(r.reported_user_id).padStart(6, "0")}xxxxxx</div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="detail-section">
      <div class="detail-section-title">Issue Description</div>
      <div class="issue-box">"${r.issue_description}"</div>
    </div>

    <div class="detail-section">
      <div class="detail-section-title">Evidence Files (${r.evidence.length})</div>
      <div class="evidence-grid">
        ${r.evidence.map(e => `<img class="evidence-thumb" src="${e.file_url}" alt="${e.file_type}">`).join("")}
      </div>
    </div>

    <div class="detail-section">
      <div class="detail-section-title">System Timeline</div>
      <ul class="timeline">
        ${r.timeline.map(t => `
          <li class="${t.state === "pending" ? "pending-dot" : ""}">
            <div class="timeline-title ${t.state === "pending" ? "link" : ""}">${t.title}</div>
            <div class="timeline-sub">${t.description || formatDateTime(t.event_time)}</div>
          </li>
        `).join("")}
      </ul>
    </div>

    ${r.aiInsight ? `
      <div class="detail-section">
        <div class="insight-box">
          <span class="insight-icon">🛡</span>
          <div>
            <strong>AI Shield Insights</strong><br>
            ${r.aiInsight}
          </div>
        </div>
      </div>
    ` : ""}

    <div class="action-grid">
      <button class="btn btn-success-outline btn-block" data-action="dismiss">Dismiss Report</button>
      <button class="btn btn-warning-outline btn-block" data-action="warning">Issue Warning</button>
      <button class="btn btn-danger btn-block" data-action="suspend">Suspend Account</button>
      <button class="btn btn-danger btn-block" data-action="ban">Ban Permanently</button>
    </div>
  `;
}

/* ---------------- MODERATION ACTIONS ---------------- */
const ACTION_MESSAGES = {
  dismiss: { title: "Report dismissed.", sub: "Case closed with no action taken." },
  warning: { title: "Warning issued.", sub: "The reported user has been notified." },
  suspend: { title: "Action applied successfully.", sub: "User has been suspended for 3 days" },
  ban:     { title: "User banned permanently.", sub: "The account can no longer access the platform." },
};

async function handleAction(action, report) {
  try {
    await api.postAction(report.id, action);
    const msg = ACTION_MESSAGES[action] || { title: "Action applied.", sub: "" };
    showToast(msg.title, msg.sub);

    // Refresh everything so table + stats + detail reflect the new state
    await loadStats();
    await loadReports();
  } catch (err) {
    console.error(err);
    showToast("Something went wrong.", err.message || "Please try again.");
  }
}

/* ---------------- FILTER / EXPORT ---------------- */
function bindGlobalButtons() {
  document.getElementById("filterBtn").addEventListener("click", () => {
    // Simple example: cycle through statuses. Swap for a real dropdown/modal as needed.
    const current = document.getElementById("filterBtn").dataset.status || "";
    const next = { "": "pending", pending: "review", review: "resolved", resolved: "" }[current];
    document.getElementById("filterBtn").dataset.status = next;
    document.getElementById("filterBtn").textContent = next ? `▾ Filter: ${statusLabel(next)}` : "▾ Filter";
    selectedReportId = null;
    loadReports(next ? { status: next } : {});
  });

  document.getElementById("exportBtn").addEventListener("click", () => {
    window.location.href = api.exportReportsUrl();
  });

  document.getElementById("toastClose").addEventListener("click", hideToast);
}

/* ---------------- TOAST ---------------- */
let toastTimer = null;
function showToast(title, sub) {
  const toast = document.getElementById("toast");
  document.getElementById("toastTitle").textContent = title;
  document.getElementById("toastSub").textContent = sub;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 4000);
}
function hideToast() {
  document.getElementById("toast").classList.remove("show");
}

/* ---------------- HELPERS ---------------- */
function formatNumber(n) {
  return Number(n).toLocaleString("en-US");
}
function formatDate(iso) {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
function formatDateTime(iso) {
  return new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}
function statusLabel(status) {
  return { pending: "Pending", review: "Under Review", resolved: "Resolved" }[status] || status;
}
function tagClass(tag) {
  return { fake: "tag-fake", scam: "tag-scam", harassment: "tag-harassment" }[tag] || "tag-harassment";
}
function fallbackAvatar() {
  return "https://i.pravatar.cc/40?img=1";
}
