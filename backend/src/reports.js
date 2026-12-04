import { query } from "./db.js";

const TAG_MAP = {
  robo: "robbery",
  robbery: "robbery",
  inseguro: "unsafe",
  unsafe: "unsafe",
  mal_iluminado: "unlit",
  unlit: "unlit",
  sucio: "dirty",
  dirty: "dirty",
};

const TAG_META = {
  robbery: {
    mobileTag: "robo",
    category: "insecurity",
    title: "Robo celular reportado",
    baseWeight: 1.5,
  },
  unsafe: {
    mobileTag: "inseguro",
    category: "insecurity",
    title: "Zona insegura reportada",
    baseWeight: 1.5,
  },
  unlit: {
    mobileTag: "mal_iluminado",
    category: "road_state",
    title: "Tramo mal iluminado",
    baseWeight: 1.2,
  },
  dirty: {
    mobileTag: "sucio",
    category: "road_state",
    title: "Vía sucia u obstruida",
    baseWeight: 0.8,
  },
};

export function normalizeReportTag(rawTag) {
  if (typeof rawTag !== "string") return null;
  return TAG_MAP[rawTag.trim().toLowerCase()] ?? null;
}

export function getTagMetadata(canonicalTag) {
  return TAG_META[canonicalTag] ?? TAG_META.unsafe;
}

export function computeUpdatedWeight(canonicalTag, upvotes, downvotes) {
  const { baseWeight } = getTagMetadata(canonicalTag);
  const ratio = Math.max(0.2, (upvotes + 1) / (upvotes + downvotes + 1));
  return Number(Math.min(5, Math.max(0.25, baseWeight * ratio * (1 + upvotes * 0.1))).toFixed(2));
}

export function extractVoiceMetadata(transcript, fallbackStreet) {
  const text = String(transcript || "").toLowerCase();
  const detectedTags = [];
  if (/(robo|robaron|celular|arrebato|moto|cartera)/.test(text)) detectedTags.push("robo");
  if (/(insegur|peligr|sospech|asalt|armad|amenaza)/.test(text)) detectedTags.push("inseguro");
  if (/(oscur|luz|ilumin|poste|foco|apagad)/.test(text)) detectedTags.push("mal_iluminado");
  if (/(suci|basura|escombro|hueco|obstru)/.test(text)) detectedTags.push("sucio");
  if (detectedTags.length === 0) detectedTags.push("inseguro");

  return {
    detectedTags: [...new Set(detectedTags)],
    detectedStreet: fallbackStreet || "Tramo reportado por voz",
  };
}

function formatReportedAgo(createdAt) {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / 1000));
  if (diffSec < 60) return "ahora mismo";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `hace ${mins} min`;
  const hours = Math.floor(mins / 60);
  return `hace ${hours} h`;
}

function serializeReport(row) {
  const meta = getTagMetadata(row.tag);
  return {
    id: row.id,
    tag: meta.mobileTag,
    canonicalTag: row.tag,
    category: meta.category,
    title: meta.title,
    street: row.street || "Zona reportada",
    latitude: Number(row.lat),
    longitude: Number(row.lng),
    confirmations: Math.max(1, Number(row.upvotes ?? 1) - Number(row.downvotes ?? 0)),
    upvotes: Number(row.upvotes ?? 1),
    downvotes: Number(row.downvotes ?? 0),
    weight: Number(row.weight),
    source: row.source || "quick_tag",
    transcript: row.transcript ?? undefined,
    reportedAgo: formatReportedAgo(row.created_at),
    expiresAt: row.expires_at,
  };
}

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

async function tryGetOptionalUserId(request) {
  if (!request.headers.authorization) return null;
  try {
    await request.jwtVerify();
    return request.user?.sub ?? null;
  } catch {
    return null;
  }
}

export async function SafeCrowdsourcing(app) {
  // Listar reportes activos cercanos (o todos los vigentes)
  app.get("/api/v1/reports", async (request) => {
    const { lat, lng, radius } = request.query ?? {};
    const hasCoords =
      lat !== undefined &&
      lng !== undefined &&
      Number.isFinite(Number(lat)) &&
      Number.isFinite(Number(lng));

    const safeRadius = Math.min(Math.max(Number(radius) || 2500, 100), 10000);

    const sql = hasCoords
      ? `
        SELECT
          id, tag, street, upvotes, downvotes, weight, created_at, expires_at,
          ST_Y(location) AS lat, ST_X(location) AS lng
        FROM citizen_reports
        WHERE status = 'active'
          AND expires_at > NOW()
          AND ST_DWithin(
            location::geography,
            ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
            $3
          )
        ORDER BY created_at DESC
        LIMIT 100;
      `
      : `
        SELECT
          id, tag, street, upvotes, downvotes, weight, created_at, expires_at,
          ST_Y(location) AS lat, ST_X(location) AS lng
        FROM citizen_reports
        WHERE status = 'active'
          AND expires_at > NOW()
        ORDER BY created_at DESC
        LIMIT 100;
      `;

    const params = hasCoords ? [Number(lng), Number(lat), safeRadius] : [];
    const result = await query(sql, params);
    return { reports: result.rows.map(serializeReport) };
  });

  // HU-2.2: Reporte rápido con una o más etiquetas
  app.post("/api/v1/reports", { preHandler: [app.requireAuthIfEnabled] }, async (request, reply) => {
    const body = request.body ?? {};
    const lat = Number(body.latitude ?? body.lat);
    const lng = Number(body.longitude ?? body.lng);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      Math.abs(lat) > 90 ||
      Math.abs(lng) > 180
    ) {
      throw createHttpError(400, "Se requieren coordenadas válidas (latitude/longitude).");
    }

    const rawTags = Array.isArray(body.tags)
      ? body.tags
      : body.tag
      ? [body.tag]
      : [];
    const canonicalTags = [...new Set(rawTags.map(normalizeReportTag).filter(Boolean))];
    if (canonicalTags.length === 0) {
      throw createHttpError(
        400,
        "Selecciona al menos una etiqueta válida (robo, inseguro, mal_iluminado, sucio)."
      );
    }

    const street = typeof body.street === "string" ? body.street.trim().slice(0, 140) : null;
    const userId = await tryGetOptionalUserId(request);
    const created = [];

    for (let idx = 0; idx < canonicalTags.length; idx += 1) {
      const tag = canonicalTags[idx];
      const { baseWeight } = getTagMetadata(tag);
      const offset = idx * 0.0001;
      const inserted = await query(
        `
        INSERT INTO citizen_reports (user_id, tag, location, street, weight, upvotes, downvotes, status)
        VALUES ($1, $2, ST_SetSRID(ST_MakePoint($3, $4), 4326), $5, $6, 1, 0, 'active')
        RETURNING id, tag, street, upvotes, downvotes, weight, created_at, expires_at,
                  ST_Y(location) AS lat, ST_X(location) AS lng;
        `,
        [userId, tag, lng + offset, lat + offset, street, baseWeight]
      );
      created.push(serializeReport(inserted.rows[0]));
    }

    return reply.code(201).send({ reports: created });
  });

  // HU-2.3 (Release 2 Sprint 1): Ingesta de reporte por nota de voz y extracción de metadatos
  app.post("/api/v1/reports/voice", { preHandler: [app.requireAuthIfEnabled] }, async (request, reply) => {
    const body = request.body ?? {};
    const lat = Number(body.latitude ?? body.lat);
    const lng = Number(body.longitude ?? body.lng);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      Math.abs(lat) > 90 ||
      Math.abs(lng) > 180
    ) {
      throw createHttpError(400, "Se requieren coordenadas válidas (latitude/longitude).");
    }

    const durationSeconds = Math.max(1, Math.min(180, Math.round(Number(body.durationSeconds) || 5)));
    const street = typeof body.street === "string" ? body.street.trim().slice(0, 140) : null;
    const rawTranscript = typeof body.transcript === "string" ? body.transcript.trim() : "";
    const transcript =
      rawTranscript ||
      `Reporte de voz (${durationSeconds} s) en ${street || "la zona"}: alerta de riesgo peatonal reportada en tiempo real.`;

    const { detectedTags, detectedStreet } = extractVoiceMetadata(transcript, street);
    const canonicalTags = [...new Set(detectedTags.map(normalizeReportTag).filter(Boolean))];
    const userId = await tryGetOptionalUserId(request);
    const created = [];

    for (let idx = 0; idx < canonicalTags.length; idx += 1) {
      const tag = canonicalTags[idx];
      const { baseWeight } = getTagMetadata(tag);
      const offset = idx * 0.0001;
      const inserted = await query(
        `
        INSERT INTO citizen_reports (
          user_id, tag, location, street, weight, upvotes, downvotes, status,
          source, transcript, audio_duration_sec
        )
        VALUES ($1, $2, ST_SetSRID(ST_MakePoint($3, $4), 4326), $5, $6, 1, 0, 'active', 'voice_note', $7, $8)
        RETURNING id, tag, street, upvotes, downvotes, weight, source, transcript, created_at, expires_at,
                  ST_Y(location) AS lat, ST_X(location) AS lng;
        `,
        [userId, tag, lng + offset, lat + offset, detectedStreet, baseWeight, transcript, durationSeconds]
      );
      created.push(serializeReport(inserted.rows[0]));
    }

    return reply.code(201).send({
      transcript,
      detectedTags,
      detectedStreet,
      reports: created,
    });
  });

  // HU-2.4: Validación comunitaria ("Sigue ocurriendo" vs "Ya no está")
  app.post("/api/v1/reports/:id/validate", { preHandler: [app.requireAuthIfEnabled] }, async (request) => {
    const { id } = request.params;
    const action = request.body?.action;
    if (action !== "confirm" && action !== "dismiss") {
      throw createHttpError(400, "action debe ser 'confirm' o 'dismiss'.");
    }

    const existing = await query(
      `SELECT id, tag, street, upvotes, downvotes, weight, status, created_at, expires_at,
              ST_Y(location) AS lat, ST_X(location) AS lng
       FROM citizen_reports WHERE id = $1 LIMIT 1`,
      [id]
    );
    const row = existing.rows[0];
    if (!row) {
      throw createHttpError(404, "Reporte no encontrado.");
    }

    const nextUpvotes = action === "confirm" ? row.upvotes + 1 : row.upvotes;
    const nextDownvotes = action === "dismiss" ? row.downvotes + 1 : row.downvotes;
    const nextWeight = computeUpdatedWeight(row.tag, nextUpvotes, nextDownvotes);
    const shouldResolve = action === "dismiss" && nextUpvotes - nextDownvotes <= 0;
    const nextStatus = shouldResolve ? "resolved" : "active";

    const updated = await query(
      `
      UPDATE citizen_reports
      SET
        upvotes = $2,
        downvotes = $3,
        weight = $4,
        status = $5,
        expires_at = CASE
          WHEN $6 = 'confirm' THEN GREATEST(expires_at, NOW()) + INTERVAL '2 hours'
          ELSE expires_at
        END
      WHERE id = $1
      RETURNING id, tag, street, upvotes, downvotes, weight, status, created_at, expires_at,
                ST_Y(location) AS lat, ST_X(location) AS lng;
      `,
      [id, nextUpvotes, nextDownvotes, nextWeight, nextStatus, action]
    );

    return {
      removed: shouldResolve,
      report: serializeReport(updated.rows[0]),
    };
  });
}
