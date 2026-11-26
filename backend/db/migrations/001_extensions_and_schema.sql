CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgrouting;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Esta tabla se alimenta con osm2pgrouting. SRID 4326 conserva la geometría
-- original de OSM; los cálculos métricos se realizan temporalmente en 3857.
CREATE TABLE IF NOT EXISTS ways (
  id BIGINT PRIMARY KEY,
  source BIGINT NOT NULL,
  target BIGINT NOT NULL,
  cost DOUBLE PRECISION NOT NULL,
  reverse_cost DOUBLE PRECISION NOT NULL,
  length_m DOUBLE PRECISION NOT NULL,
  geom geometry(LineString, 4326) NOT NULL
);
CREATE INDEX IF NOT EXISTS ways_geom_gix ON ways USING GIST (geom);
CREATE INDEX IF NOT EXISTS ways_source_idx ON ways (source);
CREATE INDEX IF NOT EXISTS ways_target_idx ON ways (target);

CREATE TABLE IF NOT EXISTS citizen_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tag VARCHAR(30) NOT NULL CHECK (tag IN ('unsafe', 'dirty', 'unlit', 'robbery')),
  location geometry(Point, 4326) NOT NULL,
  weight NUMERIC(4,2) NOT NULL DEFAULT 1,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '6 hours',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS citizen_reports_location_gix ON citizen_reports USING GIST (location);
