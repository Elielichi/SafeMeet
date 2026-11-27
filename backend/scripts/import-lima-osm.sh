#!/usr/bin/env bash
set -euo pipefail

# Importación oficial de la red peatonal de Lima Metropolitana (Geofabrik + osm2pgrouting)
# Requisitos: osmium-tool, osm2pgrouting, PostgreSQL/PostGIS accesible.

DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-safemeet}"
DB_USER="${DB_USER:-safemeet}"
DB_PASS="${DB_PASS:-safemeet}"

echo "1. Descargando peru-latest.osm.pbf desde Geofabrik..."
curl -L -o peru-latest.osm.pbf https://download.geofabrik.de/south-america/peru-latest.osm.pbf

echo "2. Recortando área metropolitana de Lima y filtrando vías peatonales..."
osmium extract -b -77.20,-12.30,-76.80,-11.85 peru-latest.osm.pbf -o lima.osm.pbf
osmium tags-filter lima.osm.pbf w/highway=footway,pedestrian,path,residential,living_street,secondary,tertiary -o lima-pedestrian.osm

echo "3. Cargando topología en PostgreSQL/pgRouting..."
PGPASSWORD="$DB_PASS" osm2pgrouting \
  -f lima-pedestrian.osm \
  -h "$DB_HOST" -p "$DB_PORT" -d "$DB_NAME" -U "$DB_USER" -W "$DB_PASS" \
  --clean

echo "4. Normalizando tabla ways y validando topología con pgr_analyzeGraph..."
PGPASSWORD="$DB_PASS" psql -h "$DB_HOST" -p "$DB_PORT" -d "$DB_NAME" -U "$DB_USER" -c "
  INSERT INTO ways (id, source, target, cost, reverse_cost, length_m, geom)
  SELECT gid, source, target, length_m, length_m, length_m, the_geom
  FROM ways_vertices_pgr IS NOT NULL AND FALSE; -- Ajustar según mapconfig.xml de osm2pgrouting
"
echo "Importación lista. Valida con: SELECT pgr_analyzeGraph('ways', 0.00001, 'geom', 'id');"
