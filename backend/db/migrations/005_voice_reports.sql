ALTER TABLE citizen_reports
  ADD COLUMN IF NOT EXISTS source VARCHAR(20) NOT NULL DEFAULT 'quick_tag',
  ADD COLUMN IF NOT EXISTS transcript TEXT,
  ADD COLUMN IF NOT EXISTS audio_duration_sec INT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'citizen_reports_source_check'
  ) THEN
    ALTER TABLE citizen_reports
      ADD CONSTRAINT citizen_reports_source_check CHECK (source IN ('quick_tag', 'voice_note'));
  END IF;
END $$;
