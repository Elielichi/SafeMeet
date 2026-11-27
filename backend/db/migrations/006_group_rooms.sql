CREATE TABLE IF NOT EXISTS group_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(16) UNIQUE NOT NULL,
  title VARCHAR(100) NOT NULL,
  organizer_id UUID REFERENCES users(id) ON DELETE SET NULL,
  organizer_name VARCHAR(80) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed')),
  midpoint_lat DOUBLE PRECISION,
  midpoint_lng DOUBLE PRECISION,
  midpoint_adjusted BOOLEAN NOT NULL DEFAULT FALSE,
  midpoint_reason TEXT,
  selected_place JSONB,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '24 hours',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS group_rooms_code_idx ON group_rooms (code);

CREATE TABLE IF NOT EXISTS group_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES group_rooms(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  name VARCHAR(80) NOT NULL,
  is_organizer BOOLEAN NOT NULL DEFAULT FALSE,
  location_mode VARCHAR(20) NOT NULL DEFAULT 'gps' CHECK (location_mode IN ('gps', 'manual', 'pending')),
  consent_granted BOOLEAN NOT NULL DEFAULT FALSE,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS group_participants_room_idx ON group_participants (room_id, joined_at ASC);
