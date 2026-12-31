-- A fifth kind of tree can be planted. SQLite can't change a CHECK, so the table is copied into a new one.
-- Every row is kept, and nothing else refers to this table.
CREATE TABLE plantings_new (
  person_id INTEGER NOT NULL REFERENCES people (id),
  -- Date of the tree's last workout. Later ones grow the next tree.
  through TEXT NOT NULL CHECK (through IS date(through)),
  tree TEXT NOT NULL CHECK (tree IN ('sequoia', 'rainforest', 'oak', 'cypress', 'banyan')),
  PRIMARY KEY (person_id, through)
) WITHOUT ROWID;
INSERT INTO plantings_new (person_id, through, tree) SELECT person_id, through, tree FROM plantings;
DROP TABLE plantings;
ALTER TABLE plantings_new RENAME TO plantings;
