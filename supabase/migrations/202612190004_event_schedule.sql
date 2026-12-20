ALTER TABLE sliegh.activities
  ADD COLUMN IF NOT EXISTS event_name text NOT NULL DEFAULT 'Sleigh The Code' CHECK (length(trim(event_name)) BETWEEN 1 AND 80),
  ADD COLUMN IF NOT EXISTS event_day integer CHECK (event_day BETWEEN 1 AND 366);
