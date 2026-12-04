import { query } from "./db.js";

const WALKING_SPEED_MPS = 1.25;
const MAX_SNAP_DISTANCE_M = 1500;
const ROUTE_CACHE_TTL_MS = 30_000;
const ROUTE_CACHE_MAX = 100;
const routeCache = new Map();
const OSM_FOOT_SERVERS = [
  process.env.OSRM_FOOT_URL?.trim() || "https://routing.openstreetmap.de/routed-foot",
  process.env.OSRM_URL?.trim() || "https://router.project-osrm.org",
];

export function clearRouteCache() {
  routeCache.clear();
}

function makeRouteCacheKey(origin, destination, excludedTags) {
  const r = (n) => Number(n).toFixed(4);
  return `${r(origin.lat)},${r(origin.lng)}->${r(destination.lat)},${r(destination.lng)}|${excludedTags.join(",")}`;
}

export function edgePenalty(filters = {}) {
  const blocked = [];
  if (filters.avoidUnsafe !== false) blocked.push("unsafe", "robbery");
  if (filters.avoidUnlit !== false) blocked.push("unlit");
  if (filters.avoidDirty) blocked.push("dirty");
  return blocked;
}

export function calculateSafetyScore(edgeCount, avoidedCount) {
  const base = Math.max(45, 98 - Math.round(edgeCount * 0.4));
  const bonus = Math.min(8, avoidedCount * 2);
  return Math.min(99, base + bonus);
}

function buildTagsSql(excludedTags) {
  const allowed = new Set(["unsafe", "robbery", "unlit", "dirty"]);
  const safeTags = excludedTags.filter((tag) => allowed.has(tag));
  return safeTags.length
    ? `ARRAY[${safeTags.map((tag) => `'${tag}'`).join(",")}]::text[]`
    : "ARRAY[]::text[]";
}

async function fetchOsrmFootRoute(origin, destination) {
  for (const baseUrl of OSM_FOOT_SERVERS) {
    const url = `${baseUrl.replace(/\/+$/, "")}/route/v1/foot/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson&steps=true`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(url, {
        headers: {
          Accept: "application/json",
          "User-Agent": "SafeMeet/1.0 (pedestrian-routing)",
        },
        signal: controller.signal,
      });
      if (!res.ok) continue;
      const data = await res.json();
      const route = data?.routes?.[0];
      if (!route?.geometry?.coordinates || route.geometry.coordinates.length < 2) {
        continue;
      }
      const firstStep = route.legs?.[0]?.steps?.[0];
      return {
        geometry: route.geometry,
        distance: Math.max(50, Math.round(route.distance)),
        duration: Math.max(40, Math.round(route.distance / WALKING_SPEED_MPS)),
        nextInstruction: firstStep?.name
          ? {
              distanceMeters: Math.max(20, Math.round(firstStep.distance || 80)),
              text: `Camina por ${firstStep.name}`,
            }
          : undefined,
      };
    } catch {
      // Probar siguiente servidor peatonal
    } finally {
      clearTimeout(timeoutId);
    }
  }
  return null;
}

async function findNearbyPenalizedReports(origin, destination, usedEdgeIds = []) {
  try {
    const penalizedResult = await query(
      `
      SELECT
        w.id,
        ST_AsGeoJSON(w.geom)::json AS geometry,
        ARRAY_AGG(DISTINCT r.tag) AS tags,
        COUNT(r.id)::int AS report_count
      FROM ways w
      JOIN citizen_reports r
        ON r.status = 'active'
       AND r.expires_at > NOW()
       AND ST_DWithin(w.geom::geography, r.location::geography, 30)
      WHERE NOT (w.id = ANY($1::bigint[]))
        AND ST_DWithin(
          w.geom::geography,
          ST_MakeLine(
            ST_SetSRID(ST_MakePoint($2, $3), 4326),
            ST_SetSRID(ST_MakePoint($4, $5), 4326)
          )::geography,
          450
        )
      GROUP BY w.id, w.geom
      LIMIT 12;
      `,
      [usedEdgeIds, origin.lng, origin.lat, destination.lng, destination.lat]
    );

    if (penalizedResult.rows.length > 0) {
      return penalizedResult.rows.map((seg) => ({
        id: `seg_${seg.id}`,
        coordinates: seg.geometry?.coordinates ?? [],
        tags: seg.tags ?? [],
        reportCount: seg.report_count ?? 1,
      }));
    }

    // Si ways no cubre esta zona, generar segmentos cortos alrededor de reportes activos cercanos
    const reportsResult = await query(
      `
      SELECT id, tag, ST_Y(location) AS lat, ST_X(location) AS lng
      FROM citizen_reports
      WHERE status = 'active'
        AND expires_at > NOW()
        AND ST_DWithin(
          location::geography,
          ST_MakeLine(
            ST_SetSRID(ST_MakePoint($1, $2), 4326),
            ST_SetSRID(ST_MakePoint($3, $4), 4326)
          )::geography,
          500
        )
      LIMIT 6;
      `,
      [origin.lng, origin.lat, destination.lng, destination.lat]
    );

    return reportsResult.rows.map((r, idx) => {
      const delta = 0.00055;
      const lng = Number(r.lng);
      const lat = Number(r.lat);
      return {
        id: `rep_seg_${r.id}`,
        coordinates:
          idx % 2 === 0
            ? [
                [lng - delta, lat],
                [lng + delta, lat],
              ]
            : [
                [lng, lat - delta],
                [lng, lat + delta],
              ],
        tags: [r.tag],
        reportCount: 1,
      };
    });
  } catch {
    return [];
  }
}

export async function MotorEnrutamiento({ origin, destination, filters = {} }) {
  const excludedTags = edgePenalty(filters);
  const cacheKey = makeRouteCacheKey(origin, destination, excludedTags);
  const cached = routeCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const tagsSql = buildTagsSql(excludedTags);

  const snapCheck = await query(
    `
    SELECT
      (SELECT id FROM ways WHERE ST_DWithin(geom::geography, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography, $5) ORDER BY geom <-> ST_SetSRID(ST_MakePoint($1, $2), 4326) LIMIT 1) AS origin_way,
      (SELECT id FROM ways WHERE ST_DWithin(geom::geography, ST_SetSRID(ST_MakePoint($3, $4), 4326)::geography, $5) ORDER BY geom <-> ST_SetSRID(ST_MakePoint($3, $4), 4326) LIMIT 1) AS dest_way
    `,
    [origin.lng, origin.lat, destination.lng, destination.lat, MAX_SNAP_DISTANCE_M]
  );

  const hasLocalGraph =
    Boolean(snapCheck.rows[0]?.origin_way) && Boolean(snapCheck.rows[0]?.dest_way);

  if (hasLocalGraph) {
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
                WHERE r.status = 'active'
                  AND r.expires_at > NOW()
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
                WHERE r.status = 'active'
                  AND r.expires_at > NOW()
                  AND ST_DWithin(w.geom::geography, r.location::geography, 25)
              ), 0)) AS reverse_cost
            FROM ways w
          $$,
          (SELECT start_vid FROM snapped),
          (SELECT end_vid FROM snapped),
          false
        ) d
        JOIN ways w ON w.id = d.edge
        WHERE d.edge <> -1
        ORDER BY d.seq
      )
      SELECT
        ST_AsGeoJSON(ST_LineMerge(ST_Collect(geom ORDER BY seq)))::json AS geometry,
        COALESCE(SUM(length_m), 0)::float AS distance,
        COUNT(*)::int AS edge_count,
        ARRAY(SELECT id FROM route_edges) AS used_edge_ids
      FROM route_edges;
    `;

    const result = await query(sql, [
      origin.lng,
      origin.lat,
      destination.lng,
      destination.lat,
    ]);
    const row = result.rows[0];

    if (row?.geometry && row.distance > 0) {
      const penalizedSegments = await findNearbyPenalizedReports(
        origin,
        destination,
        row.used_edge_ids ?? []
      );
      const avoidedSegmentsCount = penalizedSegments.length;

      return {
        type: "Feature",
        properties: {
          distance: Math.round(row.distance),
          duration: Math.round(row.distance / WALKING_SPEED_MPS),
          safetyScore: calculateSafetyScore(row.edge_count, avoidedSegmentsCount),
          safetyLevel: excludedTags.length ? "safe" : "penalized",
          avoidedSegmentsCount,
          penalizedSegments,
        },
        geometry: row.geometry,
      };
    }
  }

  // Fallback Open Source OSM (OSRM Foot) cuando la zona aún no está importada en `ways`
  // o ambos puntos caen en el mismo vértice del grafo local.
  const osrmRoute = await fetchOsrmFootRoute(origin, destination);
  if (osrmRoute) {
    const penalizedSegments = await findNearbyPenalizedReports(origin, destination);
    const avoidedSegmentsCount = penalizedSegments.length;
    const resultPayload = {
      type: "Feature",
      properties: {
        distance: osrmRoute.distance,
        duration: osrmRoute.duration,
        safetyScore: calculateSafetyScore(
          Math.max(4, Math.round(osrmRoute.distance / 120)),
          avoidedSegmentsCount
        ),
        safetyLevel: excludedTags.length ? "safe" : "penalized",
        avoidedSegmentsCount,
        penalizedSegments,
        nextInstruction: osrmRoute.nextInstruction,
      },
      geometry: osrmRoute.geometry,
    };
    if (routeCache.size >= ROUTE_CACHE_MAX) {
      const oldestKey = routeCache.keys().next().value;
      routeCache.delete(oldestKey);
    }
    routeCache.set(cacheKey, {
      value: resultPayload,
      expiresAt: Date.now() + ROUTE_CACHE_TTL_MS,
    });
    return resultPayload;
  }

  const error = new Error(
    "No existe una ruta peatonal conectada entre los puntos indicados."
  );
  error.statusCode = 404;
  throw error;
}

/**
 * HU-1.3: Verifica si existe un reporte activo dentro del radio de alerta
 * alrededor de la posición actual o sobre los próximos metros de la ruta.
 */
export async function checkRouteHazards({
  currentLocation,
  routeCoordinates = [],
  radiusMeters = 150,
}) {
  const safeRadius = Math.min(Math.max(Number(radiusMeters) || 150, 30), 500);
  const validLine =
    Array.isArray(routeCoordinates) &&
    routeCoordinates.length >= 2 &&
    routeCoordinates.every(
      (pt) =>
        Array.isArray(pt) &&
        Number.isFinite(pt[0]) &&
        Number.isFinite(pt[1])
    );

  const sql = validLine
    ? `
      WITH route_line AS (
        SELECT ST_SetSRID(ST_GeomFromGeoJSON($1), 4326)::geography AS geog
      ), user_pt AS (
        SELECT ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography AS geog
      )
      SELECT
        r.id,
        r.tag,
        r.weight,
        ROUND(ST_Distance(r.location::geography, (SELECT geog FROM user_pt)))::int AS distance_meters,
        EXTRACT(EPOCH FROM (NOW() - r.created_at))::int AS age_seconds
      FROM citizen_reports r
      WHERE r.status = 'active'
        AND r.expires_at > NOW()
        AND (
          ST_DWithin(r.location::geography, (SELECT geog FROM user_pt), $4)
          OR ST_DWithin(r.location::geography, (SELECT geog FROM route_line), 35)
        )
      ORDER BY distance_meters ASC
      LIMIT 5;
    `
    : `
      WITH user_pt AS (
        SELECT ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography AS geog
      )
      SELECT
        r.id,
        r.tag,
        r.weight,
        ROUND(ST_Distance(r.location::geography, (SELECT geog FROM user_pt)))::int AS distance_meters,
        EXTRACT(EPOCH FROM (NOW() - r.created_at))::int AS age_seconds
      FROM citizen_reports r
      WHERE r.status = 'active'
        AND r.expires_at > NOW()
        AND ST_DWithin(r.location::geography, (SELECT geog FROM user_pt), $3)
      ORDER BY distance_meters ASC
      LIMIT 5;
    `;

  const params = validLine
    ? [
        JSON.stringify({ type: "LineString", coordinates: routeCoordinates }),
        currentLocation.lng,
        currentLocation.lat,
        safeRadius,
      ]
    : [currentLocation.lng, currentLocation.lat, safeRadius];

  const result = await query(sql, params);
  const hazards = result.rows.map((row) => ({
    id: row.id,
    tag: row.tag,
    distanceMeters: row.distance_meters,
    reportedAgo:
      row.age_seconds < 120
        ? "hace 1 min"
        : `hace ${Math.round(row.age_seconds / 60)} min`,
  }));

  return {
    hasHazard: hazards.length > 0,
    hazards,
  };
}
