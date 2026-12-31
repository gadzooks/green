-- Each forest sees only its own members. Everyone so far, and every invitation still open, belongs to the first one.
CREATE TABLE forests (
  -- AUTOINCREMENT, so a deleted forest's id never comes back and shows its people to someone new.
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at INTEGER NOT NULL -- Unix seconds
);
INSERT INTO forests (id, created_at) VALUES (1, unixepoch());

-- Someone without a forest sees nobody and is seen by nobody, so a missing value is safe.
ALTER TABLE people ADD COLUMN forest_id INTEGER REFERENCES forests (id);
UPDATE people SET forest_id = 1;
CREATE INDEX people_by_forest ON people (forest_id);

-- The forest a new person joins, and who invited them.
ALTER TABLE invites ADD COLUMN forest_id INTEGER REFERENCES forests (id);
ALTER TABLE invites ADD COLUMN invited_by INTEGER REFERENCES people (id);
UPDATE invites SET forest_id = 1, invited_by = 1;
