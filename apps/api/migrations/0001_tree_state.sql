-- M0 only: one stored tree state. M1 computes it from logs instead.
CREATE TABLE tree_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  growth INTEGER NOT NULL CHECK (growth >= 0),
  health INTEGER NOT NULL CHECK (health BETWEEN 10 AND 100),
  as_of INTEGER NOT NULL -- Unix seconds
);

INSERT INTO tree_state (id, growth, health, as_of) VALUES (1, 45, 90, unixepoch());
