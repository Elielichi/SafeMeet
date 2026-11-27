-- Red peatonal de prueba en Miraflores (Parque Kennedy -> Larcomar / Parque del Amor)
-- Permite ejecutar pgr_dijkstra sin esperar la importación completa de Geofabrik.

INSERT INTO ways (id, source, target, cost, reverse_cost, length_m, geom)
VALUES
  -- Eje Av. Arequipa / Óvalo Miraflores -> Parque Kennedy -> Av. Larco -> Larcomar
  (1001, 1, 2, 220, 220, 220, ST_GeomFromText('LINESTRING(-77.0291 -12.1192, -77.0293 -12.1211)', 4326)),
  (1002, 2, 3, 270, 270, 270, ST_GeomFromText('LINESTRING(-77.0293 -12.1211, -77.0290 -12.1235)', 4326)),
  (1003, 3, 4, 240, 240, 240, ST_GeomFromText('LINESTRING(-77.0290 -12.1235, -77.0295 -12.1255)', 4326)),
  (1004, 4, 5, 360, 360, 360, ST_GeomFromText('LINESTRING(-77.0295 -12.1255, -77.0299 -12.1288)', 4326)),
  (1005, 5, 6, 350, 350, 350, ST_GeomFromText('LINESTRING(-77.0299 -12.1288, -77.0304 -12.1319)', 4326)),

  -- Ruta paralela oeste (Calle Schell / Alcanfores / Diagonal) para desvíos seguros
  (1006, 2, 7, 260, 260, 260, ST_GeomFromText('LINESTRING(-77.0293 -12.1211, -77.0315 -12.1220)', 4326)),
  (1007, 7, 8, 220, 220, 220, ST_GeomFromText('LINESTRING(-77.0315 -12.1220, -77.0320 -12.1240)', 4326)),
  (1008, 8, 9, 210, 210, 210, ST_GeomFromText('LINESTRING(-77.0320 -12.1240, -77.0320 -12.1255)', 4326)),
  (1009, 9, 4, 270, 270, 270, ST_GeomFromText('LINESTRING(-77.0320 -12.1255, -77.0295 -12.1255)', 4326)),
  (1010, 9, 10, 370, 370, 370, ST_GeomFromText('LINESTRING(-77.0320 -12.1255, -77.0328 -12.1288)', 4326)),
  (1011, 10, 5, 315, 315, 315, ST_GeomFromText('LINESTRING(-77.0328 -12.1288, -77.0299 -12.1288)', 4326)),
  (1012, 10, 6, 420, 420, 420, ST_GeomFromText('LINESTRING(-77.0328 -12.1288, -77.0304 -12.1319)', 4326)),

  -- Conexión hacia Malecón / Parque del Amor
  (1013, 8, 11, 560, 560, 560, ST_GeomFromText('LINESTRING(-77.0320 -12.1240, -77.0369 -12.1268)', 4326)),
  (1014, 11, 10, 490, 490, 490, ST_GeomFromText('LINESTRING(-77.0369 -12.1268, -77.0328 -12.1288)', 4326))
ON CONFLICT (id) DO NOTHING;

INSERT INTO citizen_reports (tag, location, weight)
SELECT 'robbery', ST_SetSRID(ST_MakePoint(-77.0291, -12.1235), 4326), 1.5
WHERE NOT EXISTS (SELECT 1 FROM citizen_reports);
