-- Replace raw-identifier login lockouts with privacy-preserving per-identifier/per-IP throttles.
CREATE TABLE login_throttle_v2(
 identifier_hash TEXT NOT NULL,
 ip_hash TEXT NOT NULL,
 failures INTEGER NOT NULL DEFAULT 0,
 locked_until TEXT,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(identifier_hash,ip_hash)
);
CREATE INDEX login_throttle_v2_updated_idx ON login_throttle_v2(updated_at);
