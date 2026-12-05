-- Durable R2 deletion queue for consent withdrawal and resume replacement.
CREATE TABLE resume_deletion_queue(
 id TEXT PRIMARY KEY,
 r2_key TEXT NOT NULL UNIQUE,
 reason TEXT NOT NULL,
 requested_by TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 attempts INTEGER NOT NULL DEFAULT 0,
 next_attempt_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 last_error TEXT NOT NULL DEFAULT '',
 completed_at TEXT
);
CREATE INDEX resume_deletion_due_idx ON resume_deletion_queue(completed_at,next_attempt_at);
