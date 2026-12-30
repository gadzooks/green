-- Family forest: what each person lets the other members see. Nobody shares until they choose to.
ALTER TABLE people ADD COLUMN sharing TEXT NOT NULL DEFAULT 'none' CHECK (sharing IN ('none', 'growth', 'leaves'));
