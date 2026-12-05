-- Versioned, purpose-scoped acknowledgement before third-party resume disclosure.
CREATE TABLE resume_access_acceptances(
  id TEXT PRIMARY KEY,
  requester_id TEXT NOT NULL REFERENCES users(id),
  candidate_id TEXT NOT NULL REFERENCES candidates(id),
  purpose TEXT NOT NULL,
  terms_version TEXT NOT NULL,
  terms_snapshot TEXT NOT NULL,
  accepted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(requester_id,candidate_id,purpose,terms_version)
);
CREATE INDEX resume_access_candidate_idx ON resume_access_acceptances(candidate_id,accepted_at);
