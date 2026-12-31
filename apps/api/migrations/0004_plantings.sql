-- Finished trees that stand in the forest for good. Growth is still counted from the logs.
CREATE TABLE plantings (
  person_id INTEGER NOT NULL REFERENCES people (id),
  -- Date of the tree's last workout. Later ones grow the next tree.
  through TEXT NOT NULL CHECK (through IS date(through)),
  tree TEXT NOT NULL CHECK (tree IN ('sequoia', 'rainforest', 'oak', 'cypress')),
  PRIMARY KEY (person_id, through)
) WITHOUT ROWID;
