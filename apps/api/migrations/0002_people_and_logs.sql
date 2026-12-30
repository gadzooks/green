-- M1: every setting and log belongs to one person. The tree is computed from these.
DROP TABLE tree_state;

CREATE TABLE people (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  -- SHA-256 of each token. Null for the owner, whose tokens are Worker secrets.
  read_hash TEXT UNIQUE,
  write_hash TEXT UNIQUE,
  created_at INTEGER NOT NULL
);
INSERT INTO people (id, name, created_at) VALUES (1, 'Owner', unixepoch());

CREATE TABLE invites (
  code_hash TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  -- Set when the code gives an existing person new tokens.
  person_id INTEGER REFERENCES people (id),
  expires_at INTEGER NOT NULL,
  used_at INTEGER
);

CREATE TABLE settings (
  person_id INTEGER NOT NULL REFERENCES people (id),
  effective_from TEXT NOT NULL,
  data TEXT NOT NULL, -- JSON
  PRIMARY KEY (person_id, effective_from)
) WITHOUT ROWID;

CREATE TABLE workouts (
  id INTEGER PRIMARY KEY,
  person_id INTEGER NOT NULL REFERENCES people (id),
  source TEXT NOT NULL,
  start INTEGER NOT NULL, -- Unix ms
  minutes REAL NOT NULL,
  type TEXT NOT NULL,
  UNIQUE (person_id, source, start)
);

CREATE TABLE calories (
  person_id INTEGER NOT NULL REFERENCES people (id),
  date TEXT NOT NULL,
  source TEXT NOT NULL, -- 'manual' overrides any other
  kcal REAL NOT NULL,
  PRIMARY KEY (person_id, date, source)
) WITHOUT ROWID;

CREATE TABLE weights (
  person_id INTEGER NOT NULL REFERENCES people (id),
  date TEXT NOT NULL,
  kg REAL NOT NULL,
  PRIMARY KEY (person_id, date)
) WITHOUT ROWID;
