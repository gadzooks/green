-- Daily totals for the other leaf goals: water in ml, and steps.
CREATE TABLE dailies (
  person_id INTEGER NOT NULL REFERENCES people (id),
  kind TEXT NOT NULL CHECK (kind IN ('water', 'steps')),
  date TEXT NOT NULL CHECK (date IS date(date)),
  source TEXT NOT NULL CHECK (source IN ('manual', 'health')), -- 'manual' wins
  amount REAL NOT NULL CHECK (typeof(amount) = 'real' AND amount > 0),
  PRIMARY KEY (person_id, kind, date, source)
) WITHOUT ROWID;
