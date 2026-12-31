-- Weigh-ins can come from Apple Health. One typed into Grow wins over a synced one.
ALTER TABLE weights ADD COLUMN source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'health'));
