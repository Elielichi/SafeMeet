ALTER TABLE citizen_reports
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS street VARCHAR(140),
  ADD COLUMN IF NOT EXISTS upvotes INT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS downvotes INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'active';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'citizen_reports_status_check'
  ) THEN
    ALTER TABLE citizen_reports
      ADD CONSTRAINT citizen_reports_status_check CHECK (status IN ('active', 'resolved'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS citizen_reports_active_idx
  ON citizen_reports (status, expires_at);
