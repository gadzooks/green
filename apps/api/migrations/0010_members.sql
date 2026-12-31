-- Someone can be in several forests, and share something different in each. Nothing is deleted here.
-- `people.forest_id` and `people.sharing` are no longer read. A later release can drop them.
ALTER TABLE forests ADD COLUMN name TEXT NOT NULL DEFAULT 'Family forest';
-- Who started it. They can rename it and remove people.
ALTER TABLE forests ADD COLUMN owner_id INTEGER REFERENCES people (id);
UPDATE forests SET owner_id = 1 WHERE id = 1;

CREATE TABLE members (
  person_id INTEGER NOT NULL REFERENCES people (id),
  forest_id INTEGER NOT NULL REFERENCES forests (id),
  -- 'none' means invited but not in yet: they see nobody there, and nobody sees them.
  sharing TEXT NOT NULL CHECK (sharing IN ('none', 'growth', 'leaves')),
  invited_by INTEGER REFERENCES people (id),
  since INTEGER NOT NULL, -- Unix seconds
  PRIMARY KEY (person_id, forest_id)
) WITHOUT ROWID;
CREATE INDEX members_by_forest ON members (forest_id);
-- Anyone who had left the family forest keeps a way back, as an invitation.
INSERT INTO members (person_id, forest_id, sharing, since)
  SELECT id, forest_id, sharing, created_at FROM people WHERE forest_id IS NOT NULL;
