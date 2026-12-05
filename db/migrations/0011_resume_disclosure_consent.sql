-- Separate candidate authorization for third-party resume disclosure.
ALTER TABLE candidates ADD COLUMN resume_disclosure_consent INTEGER NOT NULL DEFAULT 0 CHECK(resume_disclosure_consent IN (0,1));
ALTER TABLE candidates ADD COLUMN resume_disclosure_consented_at TEXT;
