import { query } from "./db.js";

const WALKING_SPEED_MPS = 1.25;

function edgePenalty(filters) {
  const blocked = [];
  if (filters.avoidUnsafe) blocked.push("unsafe", "robbery");
  if (filters.avoidUnlit) blocked.push("unlit");
  if (filters.avoidDirty) blocked.push("dirty");
  return blocked;
}

export async function calculateRoute({ origin, destination, filters = {} }) {
  const excludedTags = edgePenalty(filters);
  const tagsSql = excludedTags.length
    ? `ARRAY[${excludedTags.map((tag) => `'${tag}'`).join(",")}]::text[]`
    : "ARRAY[]::text[]";
  const sql = `
    WITH points AS (
      SELECT
        ST_SetSRID(ST_MakePoint($1, $2), 4326) AS origin,
        ST_SetSRID(ST_MakePoint($3, $4), 4326) AS destination
    ), snapped AS (
      SELECT
        (SELECT source FROM ways ORDER BY geom <-> origin LIMIT 1) AS start_vid,
        (SELECT target FROM ways ORDER BY geom <-> destination LIMIT 1) AS end_vid
      FROM points
    ), route_edges AS (
      SELECT d.seq, w.id, w.length_m, w.geom
      FROM pgr_dijkstra(
        $$
          SELECT w.id, w.source, w.target,
            w.cost * (1 + COALESCE((
              SELECT SUM(CASE
                WHEN r.tag = ANY(${tagsSql}) THEN 3.5 * r.weight
                WHEN r.tag IN ('unsafe', 'robbery') THEN 1.4 * r.weight
                WHEN r.tag = 'unlit' THEN 0.9 * r.weight
                ELSE 0.25 * r.weight
              END)
              FROM citizen_reports r
              WHERE r.expires_at > NOW()
                AND ST_DWithin(w.geom::geography, r.location::geography, 25)
            ), 0)) AS cost,
            w.reverse_cost * (1 + COALESCE((
              SELECT SUM(CASE
                WHEN r.tag = ANY(${tagsSql}) THEN 3.5 * r.weight
                WHEN r.tag IN ('unsafe', 'robbery') THEN 1.4 * r.weight
                WHEN r.tag = 'unlit' THEN 0.9 * r.weight
                ELSE 0.25 * r.weight
              END)
              FROM citizen_reports r
              WHERE r.expires_at > NOW()
                AND ST_DWithin(w.geom::geography, r.location::geography, 25)
            ), 0)) AS reverse_cost
          FROM ways w
        $$,
        (SELECT start_vid FROM snapped),
        (SELECT end_vid FROM snapped), true
      ) d
      JOIN ways w ON w.id = d.edge
      WHERE d.edge <> -1
      ORDER BY d.seq
    )
    SELECT
      ST_AsGeoJSON(ST_LineMerge(ST_Collect(geom ORDER BY seq)))::json AS geometry,
      COALESCE(SUM(length_m), 0)::float AS distance,
      COUNT(*)::int AS edge_count
    FROM route_edges;
  `;
  const result = await query(sql, [origin.lng, origin.lat, destination.lng, destination.lat]);
  const row = result.rows[0];
  if (!row?.geometry || row.distance <= 0) {
    const error = new Error("No existe una ruta peatonal conectada entre los puntos indicados.");
    error.statusCode = 404;
    throw error;
  }
  return {
    type: "Feature",
    properties: {
      distance: Math.round(row.distance),
      duration: Math.round(row.distance / WALKING_SPEED_MPS),
      safetyScore: Math.max(30, 100 - Math.round(row.edge_count * 0.5)),
      safetyLevel: excludedTags.length ? "safe" : "penalized",
    },
    geometry: row.geometry,
  };
}
