-- Each device someone signs in on gets its own pair of tokens, so one can be disconnected without the others.
-- Only adds to the database. `people.read_hash` and `people.write_hash` are no longer read. A later release can drop them.
CREATE TABLE tokens (
  hash TEXT PRIMARY KEY, -- SHA-256, like everywhere else
  person_id INTEGER NOT NULL REFERENCES people (id),
  can_write INTEGER NOT NULL CHECK (can_write IN (0, 1)),
  -- The hash of this device's write token, on both of its tokens.
  device TEXT NOT NULL,
  created_at INTEGER NOT NULL -- Unix seconds
) WITHOUT ROWID;
CREATE INDEX tokens_by_person ON tokens (person_id);
CREATE INDEX tokens_by_device ON tokens (device);

-- Everyone stays signed in.
INSERT INTO tokens (hash, person_id, can_write, device, created_at)
  SELECT write_hash, id, 1, write_hash, created_at FROM people WHERE write_hash IS NOT NULL
  UNION ALL
  SELECT read_hash, id, 0, write_hash, created_at FROM people WHERE read_hash IS NOT NULL AND write_hash IS NOT NULL;
