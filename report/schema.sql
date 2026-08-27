-- ==============================================================
-- schema.sql
-- PostgreSQL schema for KU Lost&Found — Report Review Center
-- ==============================================================

-- ---------- USERS ----------
-- Covers reporters, reported users, and admins (role = 'admin').
CREATE TABLE users (
  id               SERIAL PRIMARY KEY,
  username         VARCHAR(60) UNIQUE NOT NULL,
  display_name     VARCHAR(100),
  avatar_url       TEXT,
  role             VARCHAR(20)  NOT NULL DEFAULT 'user',       -- user | admin | superadmin
  trust_score      INTEGER      NOT NULL DEFAULT 100,           -- 0-100 %
  account_status   VARCHAR(20)  NOT NULL DEFAULT 'active',      -- active | suspended | banned
  suspended_until  TIMESTAMPTZ,
  created_at       TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- ---------- REPORTS ----------
CREATE TABLE reports (
  id                  SERIAL PRIMARY KEY,
  report_code         VARCHAR(20) UNIQUE NOT NULL,              -- e.g. 'REP-8829'
  reporter_id         INTEGER NOT NULL REFERENCES users(id),
  reported_user_id    INTEGER NOT NULL REFERENCES users(id),
  reason_label        VARCHAR(100) NOT NULL,                    -- e.g. 'FAKE ITEM'
  reason_tag          VARCHAR(30)  NOT NULL DEFAULT 'other',     -- fake | scam | harassment | other (drives badge color)
  issue_description   TEXT NOT NULL,
  status              VARCHAR(20)  NOT NULL DEFAULT 'pending',   -- pending | review | resolved
  created_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX idx_reports_status ON reports(status);
CREATE INDEX idx_reports_reported_user ON reports(reported_user_id);

-- ---------- EVIDENCE FILES ----------
CREATE TABLE report_evidence (
  id            SERIAL PRIMARY KEY,
  report_id     INTEGER NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  file_url      TEXT NOT NULL,
  file_type     VARCHAR(30) DEFAULT 'image',                    -- image | screenshot | document
  uploaded_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- SYSTEM TIMELINE ----------
CREATE TABLE report_timeline (
  id            SERIAL PRIMARY KEY,
  report_id     INTEGER NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  title         VARCHAR(120) NOT NULL,                          -- e.g. 'Report Created'
  description   VARCHAR(200),                                   -- e.g. 'Oct 24, 09:12 AM by Nattapol_L'
  state         VARCHAR(20)  NOT NULL DEFAULT 'done',            -- done | pending
  event_time    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- ---------- MODERATION ACTIONS (audit log) ----------
CREATE TABLE report_actions (
  id             SERIAL PRIMARY KEY,
  report_id      INTEGER NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  action_type    VARCHAR(20) NOT NULL,                          -- dismiss | warning | suspend | ban
  performed_by   INTEGER NOT NULL REFERENCES users(id),          -- admin's user id
  note           TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- AI SHIELD INSIGHTS ----------
CREATE TABLE ai_insights (
  id            SERIAL PRIMARY KEY,
  report_id     INTEGER NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  insight_text  TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Helper: auto-update reports.updated_at ----------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_reports_updated_at
BEFORE UPDATE ON reports
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
