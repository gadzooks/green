-- One tap of encouragement between members of the family forest. At most one a day for each friend.
CREATE TABLE cheers (
  -- Who was cheered. Only they see it.
  person_id INTEGER NOT NULL REFERENCES people (id),
  from_id INTEGER NOT NULL REFERENCES people (id),
  -- The sender's date.
  date TEXT NOT NULL CHECK (date IS date(date)),
  sent_at INTEGER NOT NULL, -- Unix seconds
  PRIMARY KEY (person_id, from_id, date),
  CHECK (person_id != from_id)
) WITHOUT ROWID;
