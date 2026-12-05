-- Phase 1 direct candidate contact, in-app notifications and auditable impact reporting.
CREATE TABLE opportunity_contacts (
  id TEXT PRIMARY KEY,
  job_id TEXT REFERENCES jobs(id),
  candidate_id TEXT NOT NULL REFERENCES candidates(id),
  sender_id TEXT NOT NULL REFERENCES users(id),
  recipient_user_id TEXT NOT NULL REFERENCES users(id),
  source TEXT NOT NULL CHECK(source IN ('recruiter_invited','candidate_interest')),
  company TEXT NOT NULL DEFAULT '',
  role_title TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  contact_email TEXT NOT NULL,
  application_url TEXT,
  industry TEXT NOT NULL DEFAULT 'general',
  location TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'sent' CHECK(status IN ('sent','interested','declined','applied','interview','offered','hired','not_selected','withdrawn','closed')),
  outcome_source TEXT CHECK(outcome_source IS NULL OR outcome_source IN ('candidate_reported','recruiter_reported','independently_verified')),
  outcome_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  viewed_at TEXT,
  responded_at TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX opportunity_contacts_candidate_idx ON opportunity_contacts(recipient_user_id,status,created_at);
CREATE INDEX opportunity_contacts_sender_idx ON opportunity_contacts(sender_id,status,created_at);
CREATE INDEX opportunity_contacts_job_idx ON opportunity_contacts(job_id,status,created_at);
CREATE UNIQUE INDEX opportunity_contacts_active_unique ON opportunity_contacts(candidate_id,job_id,sender_id,source)
 WHERE status NOT IN ('declined','withdrawn','not_selected','closed');
DROP INDEX opportunity_contacts_active_unique;
CREATE UNIQUE INDEX opportunity_contacts_active_unique ON opportunity_contacts(candidate_id,COALESCE(job_id,''),sender_id,source,company,role_title)
 WHERE status NOT IN ('declined','withdrawn','not_selected','closed');
CREATE TABLE opportunity_events (
  id TEXT PRIMARY KEY,
  opportunity_id TEXT NOT NULL REFERENCES opportunity_contacts(id),
  actor_id TEXT NOT NULL REFERENCES users(id),
  from_status TEXT,
  to_status TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  outcome_source TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX opportunity_events_history_idx ON opportunity_events(opportunity_id,created_at);
CREATE TABLE in_app_notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  opportunity_id TEXT REFERENCES opportunity_contacts(id),
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  read_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX in_app_notifications_user_idx ON in_app_notifications(user_id,read_at,created_at);

ALTER TABLE jobs ADD COLUMN contact_email TEXT NOT NULL DEFAULT '';
ALTER TABLE jobs ADD COLUMN application_url TEXT;

-- Append-only opportunity history.
CREATE TRIGGER opportunity_events_no_update BEFORE UPDATE ON opportunity_events
BEGIN SELECT RAISE(ABORT,'opportunity event history is immutable'); END;
CREATE TRIGGER opportunity_events_no_delete BEFORE DELETE ON opportunity_events
BEGIN SELECT RAISE(ABORT,'opportunity event history is immutable'); END;
CREATE TABLE opportunity_blocks (
  candidate_id TEXT NOT NULL REFERENCES candidates(id),
  blocker_user_id TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(candidate_id,blocker_user_id)
);
CREATE TABLE opportunity_reports (
  id TEXT PRIMARY KEY,
  opportunity_id TEXT NOT NULL REFERENCES opportunity_contacts(id),
  reporter_id TEXT NOT NULL REFERENCES users(id),
  reported_user_id TEXT NOT NULL REFERENCES users(id),
  reason TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','reviewed','dismissed')),
  reviewed_by TEXT REFERENCES users(id),
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX opportunity_reports_status_idx ON opportunity_reports(status,created_at);

ALTER TABLE opportunity_contacts ADD COLUMN candidate_contact_email TEXT;
ALTER TABLE opportunity_contacts ADD COLUMN candidate_contact_mobile TEXT;
