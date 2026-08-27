-- ==============================================================
-- seed.sql
-- Sample data matching the original dashboard mockup.
-- Run after schema.sql: psql -d your_db -f schema.sql -f seed.sql
-- ==============================================================

-- ---------- USERS ----------
INSERT INTO users (username, display_name, avatar_url, role, trust_score, account_status) VALUES
  ('kasem_admin',  'Dr. Kasem Admin', 'https://i.pravatar.cc/40?img=12', 'superadmin', 100, 'active'),
  ('nattapol_l',   'Nattapol_L',      'https://i.pravatar.cc/40?img=15', 'user',        98,  'active'),
  ('somchai_kub2', 'Somchai_KUB2',    'https://i.pravatar.cc/40?img=33', 'user',        41,  'active'),
  ('anong_ku',     'Anong_KU',        'https://i.pravatar.cc/40?img=45', 'user',        90,  'active'),
  ('wichai_66',    'Wichai_66',       'https://i.pravatar.cc/40?img=51', 'user',        72,  'active'),
  ('kevin_the_kid','Kevin_The_Kid',   'https://i.pravatar.cc/40?img=8',  'user',        88,  'active'),
  ('praewa_sky',   'Praewa_Sky',      'https://i.pravatar.cc/40?img=47', 'user',        91,  'active');

-- ---------- REPORTS ----------
-- REP-8829 : Somchai_KUB2 reported by Nattapol_L (fake item)
INSERT INTO reports (report_code, reporter_id, reported_user_id, reason_label, reason_tag, issue_description, status, created_at)
VALUES (
  'REP-8829',
  (SELECT id FROM users WHERE username = 'nattapol_l'),
  (SELECT id FROM users WHERE username = 'somchai_kub2'),
  'FAKE ITEM', 'fake',
  'User posted a fake iPhone 15 Pro Max found at the library to scam people for "shipping fees." When I messaged, they insisted on private transfer before meeting.',
  'review',
  '2023-10-24 09:12:00+07'
);

-- REP-8828 : Wichai_66 reported by Anong_KU (scam/fraud)
INSERT INTO reports (report_code, reporter_id, reported_user_id, reason_label, reason_tag, issue_description, status, created_at)
VALUES (
  'REP-8828',
  (SELECT id FROM users WHERE username = 'anong_ku'),
  (SELECT id FROM users WHERE username = 'wichai_66'),
  'SCAM / FRAUD', 'scam',
  'Reporter claims the found-item listing was used to lure a meetup for an unrelated sale, and no item was ever produced.',
  'pending',
  '2023-10-23 14:05:00+07'
);

-- REP-8825 : Praewa_Sky reported by Kevin_The_Kid (harassment) - resolved
INSERT INTO reports (report_code, reporter_id, reported_user_id, reason_label, reason_tag, issue_description, status, created_at)
VALUES (
  'REP-8825',
  (SELECT id FROM users WHERE username = 'kevin_the_kid'),
  (SELECT id FROM users WHERE username = 'praewa_sky'),
  'HARASSMENT', 'harassment',
  'Reporter said messages exchanged about a lost wallet turned inappropriate. Case reviewed and closed after warning issued.',
  'resolved',
  '2023-10-22 09:00:00+07'
);

-- ---------- EVIDENCE ----------
INSERT INTO report_evidence (report_id, file_url, file_type) VALUES
  ((SELECT id FROM reports WHERE report_code = 'REP-8829'), 'https://placehold.co/120x120/dfe7f3/333?text=Chat',   'screenshot'),
  ((SELECT id FROM reports WHERE report_code = 'REP-8829'), 'https://placehold.co/120x120/c9d6ec/333?text=Item',   'image'),
  ((SELECT id FROM reports WHERE report_code = 'REP-8829'), 'https://placehold.co/120x120/dfe7f3/333?text=Transfer','screenshot'),
  ((SELECT id FROM reports WHERE report_code = 'REP-8828'), 'https://placehold.co/120x120/dfe7f3/333?text=Listing', 'image'),
  ((SELECT id FROM reports WHERE report_code = 'REP-8825'), 'https://placehold.co/120x120/dfe7f3/333?text=Chat1',  'screenshot'),
  ((SELECT id FROM reports WHERE report_code = 'REP-8825'), 'https://placehold.co/120x120/c9d6ec/333?text=Chat2',  'screenshot');

-- ---------- TIMELINE ----------
INSERT INTO report_timeline (report_id, title, description, state, event_time) VALUES
  ((SELECT id FROM reports WHERE report_code = 'REP-8829'), 'Report Created',        'Oct 24, 09:12 AM by Nattapol_L',     'done',    '2023-10-24 09:12:00+07'),
  ((SELECT id FROM reports WHERE report_code = 'REP-8829'), 'Assigned to Review',    'Oct 24, 10:45 AM (System Auto)',     'done',    '2023-10-24 10:45:00+07'),
  ((SELECT id FROM reports WHERE report_code = 'REP-8829'), 'Under Review',          'Oct 24, 11:20 AM by Dr. Kasem',      'pending', '2023-10-24 11:20:00+07'),

  ((SELECT id FROM reports WHERE report_code = 'REP-8828'), 'Report Created',        'Oct 23, 02:05 PM by Anong_KU',       'done',    '2023-10-23 14:05:00+07'),
  ((SELECT id FROM reports WHERE report_code = 'REP-8828'), 'Awaiting Assignment',   'Oct 23, 02:06 PM (System Auto)',     'pending', '2023-10-23 14:06:00+07'),

  ((SELECT id FROM reports WHERE report_code = 'REP-8825'), 'Report Created',        'Oct 22, 09:00 AM by Kevin_The_Kid',  'done', '2023-10-22 09:00:00+07'),
  ((SELECT id FROM reports WHERE report_code = 'REP-8825'), 'Assigned to Review',    'Oct 22, 09:40 AM (System Auto)',     'done', '2023-10-22 09:40:00+07'),
  ((SELECT id FROM reports WHERE report_code = 'REP-8825'), 'Warning Issued',        'Oct 22, 03:15 PM by Dr. Kasem',      'done', '2023-10-22 15:15:00+07'),
  ((SELECT id FROM reports WHERE report_code = 'REP-8825'), 'Resolved',              'Oct 22, 03:16 PM by Dr. Kasem',      'done', '2023-10-22 15:16:00+07');

-- ---------- AI INSIGHTS ----------
INSERT INTO ai_insights (report_id, insight_text) VALUES
  ((SELECT id FROM reports WHERE report_code = 'REP-8829'), 'Found 3 similar reports for this user ID in the last 48 hours. High probability of serial fraud activity.'),
  ((SELECT id FROM reports WHERE report_code = 'REP-8828'), 'No prior reports on this user. Recommend requesting additional evidence before action.'),
  ((SELECT id FROM reports WHERE report_code = 'REP-8825'), 'User has no other flags on record. Issue appears isolated.');

-- ---------- Some already-resolved / pending reports so stat counts look real ----------
-- (Optional bulk filler — safe to remove)
INSERT INTO reports (report_code, reporter_id, reported_user_id, reason_label, reason_tag, issue_description, status, created_at)
SELECT
  'REP-' || (9000 + g),
  (SELECT id FROM users WHERE username = 'nattapol_l'),
  (SELECT id FROM users WHERE username = 'wichai_66'),
  'OTHER', 'other',
  'Auto-generated filler report for stat counts.',
  (ARRAY['pending','review','resolved'])[1 + (g % 3)],
  now() - (g || ' days')::interval
FROM generate_series(1, 30) AS g;
