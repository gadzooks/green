-- SHA-256 of Apple's id for this person. Null for anyone who hasn't used Sign in with Apple.
ALTER TABLE people ADD COLUMN apple_hash TEXT;
-- An Apple Account opens only one tree.
CREATE UNIQUE INDEX people_by_apple ON people (apple_hash);
