-- Default every new and legacy resume to quarantine until an authorized review is recorded.
ALTER TABLE candidate_resumes ADD COLUMN scan_status TEXT NOT NULL DEFAULT 'pending' CHECK(scan_status IN ('pending','approved','rejected'));
ALTER TABLE candidate_resumes ADD COLUMN scan_reviewed_by TEXT REFERENCES users(id);
ALTER TABLE candidate_resumes ADD COLUMN scan_reviewed_at TEXT;
ALTER TABLE candidate_resumes ADD COLUMN scan_review_note TEXT NOT NULL DEFAULT '';
CREATE INDEX candidate_resumes_scan_status_idx ON candidate_resumes(scan_status,uploaded_at);
