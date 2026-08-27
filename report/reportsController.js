/* ==============================================================
   reportsController.js
   All database logic for the Report Review Center.
   ============================================================== */

const pool = require("../db/pool");

// ---------------------------------------------------------------
// GET /api/stats
// Returns the 4 numbers shown in the top stat cards.
// ---------------------------------------------------------------
async function getStats(req, res) {
  try {
    const { rows } = await pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE status = 'pending')  AS pending,
        COUNT(*) FILTER (WHERE status = 'review')   AS review,
        COUNT(*) FILTER (WHERE status = 'resolved') AS resolved
      FROM reports
    `);

    const { rows: userRows } = await pool.query(`
      SELECT COUNT(*) AS suspended
      FROM users
      WHERE account_status = 'suspended'
    `);

    res.json({
      pending: Number(rows[0].pending),
      review: Number(rows[0].review),
      suspended: Number(userRows[0].suspended),
      resolved: Number(rows[0].resolved),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load stats" });
  }
}

// ---------------------------------------------------------------
// GET /api/reports
// Supports optional query params: ?status=pending&search=REP-88
// Returns the list used to populate the "Active Reports Queue" table.
// ---------------------------------------------------------------
async function getReports(req, res) {
  const { status, search } = req.query;
  const conditions = [];
  const values = [];

  if (status) {
    values.push(status);
    conditions.push(`r.status = $${values.length}`);
  }
  if (search) {
    values.push(`%${search}%`);
    conditions.push(`(r.report_code ILIKE $${values.length} OR reported.username ILIKE $${values.length} OR reporter.username ILIKE $${values.length})`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  try {
    const { rows } = await pool.query(
      `
      SELECT
        r.id,
        r.report_code,
        r.reason_label,
        r.reason_tag,
        r.status,
        r.created_at,
        reporter.username   AS reporter_username,
        reporter.avatar_url AS reporter_avatar,
        reported.id         AS reported_user_id,
        reported.username   AS reported_username,
        reported.avatar_url AS reported_avatar,
        reported.trust_score AS reported_trust_score,
        (SELECT COUNT(*) FROM report_evidence e WHERE e.report_id = r.id) AS evidence_count
      FROM reports r
      JOIN users reporter  ON reporter.id  = r.reporter_id
      JOIN users reported  ON reported.id  = r.reported_user_id
      ${whereClause}
      ORDER BY r.created_at DESC
      LIMIT 100
      `,
      values
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load reports" });
  }
}

// ---------------------------------------------------------------
// GET /api/reports/:id
// Full detail for the right-hand panel: people, evidence, timeline, AI insight.
// :id can be either the numeric id or the report_code (e.g. REP-8829).
// ---------------------------------------------------------------
async function getReportById(req, res) {
  const { id } = req.params;
  const isNumeric = /^\d+$/.test(id);

  try {
    const { rows } = await pool.query(
      `
      SELECT
        r.id, r.report_code, r.reason_label, r.reason_tag, r.status,
        r.issue_description, r.created_at,
        reporter.id AS reporter_id, reporter.username AS reporter_username,
        reporter.avatar_url AS reporter_avatar, reporter.trust_score AS reporter_trust_score,
        reported.id AS reported_user_id, reported.username AS reported_username,
        reported.avatar_url AS reported_avatar, reported.trust_score AS reported_trust_score,
        reported.account_status AS reported_account_status
      FROM reports r
      JOIN users reporter ON reporter.id = r.reporter_id
      JOIN users reported ON reported.id = r.reported_user_id
      WHERE ${isNumeric ? "r.id = $1" : "r.report_code = $1"}
      `,
      [isNumeric ? Number(id) : id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Report not found" });
    }

    const report = rows[0];

    const [evidence, timeline, insight] = await Promise.all([
      pool.query(
        `SELECT id, file_url, file_type FROM report_evidence WHERE report_id = $1 ORDER BY uploaded_at`,
        [report.id]
      ),
      pool.query(
        `SELECT id, title, description, state, event_time FROM report_timeline WHERE report_id = $1 ORDER BY event_time`,
        [report.id]
      ),
      pool.query(
        `SELECT insight_text FROM ai_insights WHERE report_id = $1 ORDER BY created_at DESC LIMIT 1`,
        [report.id]
      ),
    ]);

    res.json({
      ...report,
      evidence: evidence.rows,
      timeline: timeline.rows,
      aiInsight: insight.rows[0]?.insight_text || null,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load report" });
  }
}

// ---------------------------------------------------------------
// POST /api/reports/:id/actions
// body: { action: 'dismiss' | 'warning' | 'suspend' | 'ban', adminId, note }
// Applies a moderation action, logs it, updates report + user status,
// and appends a timeline entry.
// ---------------------------------------------------------------
const ACTION_CONFIG = {
  dismiss: { newStatus: "resolved", timelineTitle: "Report Dismissed" },
  warning: { newStatus: "review", timelineTitle: "Warning Issued" },
  suspend: { newStatus: "resolved", timelineTitle: "Account Suspended", userStatus: "suspended", suspendDays: 3 },
  ban: { newStatus: "resolved", timelineTitle: "Account Banned", userStatus: "banned" },
};

async function postAction(req, res) {
  const { id } = req.params;
  const { action, adminId, note } = req.body;

  const config = ACTION_CONFIG[action];
  if (!config) {
    return res.status(400).json({ error: "Unknown action type" });
  }
  if (!adminId) {
    return res.status(400).json({ error: "adminId is required" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const isNumeric = /^\d+$/.test(id);
    const { rows: reportRows } = await client.query(
      `SELECT id, reported_user_id FROM reports WHERE ${isNumeric ? "id = $1" : "report_code = $1"}`,
      [isNumeric ? Number(id) : id]
    );
    if (reportRows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Report not found" });
    }
    const report = reportRows[0];

    // 1. Update report status
    await client.query(`UPDATE reports SET status = $1 WHERE id = $2`, [config.newStatus, report.id]);

    // 2. Update the reported user's account status, if applicable
    if (config.userStatus) {
      const suspendedUntil = config.suspendDays
        ? `now() + interval '${config.suspendDays} days'`
        : "NULL";
      await client.query(
        `UPDATE users SET account_status = $1, suspended_until = ${suspendedUntil} WHERE id = $2`,
        [config.userStatus, report.reported_user_id]
      );
    }

    // 3. Log the moderation action (audit trail)
    await client.query(
      `INSERT INTO report_actions (report_id, action_type, performed_by, note) VALUES ($1, $2, $3, $4)`,
      [report.id, action, adminId, note || null]
    );

    // 4. Append a timeline entry
    await client.query(
      `INSERT INTO report_timeline (report_id, title, description, state) VALUES ($1, $2, $3, 'done')`,
      [report.id, config.timelineTitle, `Just now by admin #${adminId}`]
    );

    await client.query("COMMIT");

    res.json({ success: true, reportId: report.id, newStatus: config.newStatus });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    res.status(500).json({ error: "Failed to apply action" });
  } finally {
    client.release();
  }
}

// ---------------------------------------------------------------
// GET /api/reports/export
// Simple CSV export of the current reports queue.
// ---------------------------------------------------------------
async function exportReports(req, res) {
  try {
    const { rows } = await pool.query(`
      SELECT r.report_code, reported.username AS reported_user, reporter.username AS reporter,
             r.reason_label, r.status, r.created_at
      FROM reports r
      JOIN users reporter ON reporter.id = r.reporter_id
      JOIN users reported ON reported.id = r.reported_user_id
      ORDER BY r.created_at DESC
    `);

    const header = "Report ID,Reported User,Reporter,Reason,Status,Date\n";
    const csvBody = rows
      .map(r =>
        [r.report_code, r.reported_user, r.reporter, r.reason_label, r.status, r.created_at.toISOString()]
          .map(v => `"${String(v).replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=reports_export.csv");
    res.send(header + csvBody);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to export reports" });
  }
}

module.exports = {
  getStats,
  getReports,
  getReportById,
  postAction,
  exportReports,
};
