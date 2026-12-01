import crypto from "node:crypto";
import { query } from "./db.js";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateRoomCode() {
  let suffix = "";
  for (let i = 0; i < 4; i += 1) {
    suffix += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
  }
  return `SAFE-${suffix}`;
}

export function normalizeRoomCode(raw) {
  if (typeof raw !== "string") return "";
  const cleaned = raw.trim().toUpperCase();
  if (/^SAFE-[A-Z0-9]{4,8}$/.test(cleaned)) return cleaned;
  if (/^[A-Z0-9]{4,6}$/.test(cleaned)) return `SAFE-${cleaned}`;
  return cleaned;
}

export function sanitizeParticipantLocation({ consentGranted, locationMode, lat, lng }) {
  if (!consentGranted && locationMode !== "manual") {
    return { lat: null, lng: null, locationMode: "pending" };
  }
  const nLat = Number(lat);
  const nLng = Number(lng);
  if (
    !Number.isFinite(nLat) ||
    !Number.isFinite(nLng) ||
    Math.abs(nLat) > 90 ||
    Math.abs(nLng) > 180
  ) {
    return { lat: null, lng: null, locationMode: "pending" };
  }
  return {
    lat: nLat,
    lng: nLng,
    locationMode: locationMode === "manual" ? "manual" : "gps",
  };
}

export function haversineMeters(a, b) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function computeGeographicCentroid(points) {
  if (!Array.isArray(points) || points.length === 0) return null;
  const sum = points.reduce(
    (acc, p) => ({
      latitude: acc.latitude + Number(p.latitude),
      longitude: acc.longitude + Number(p.longitude),
    }),
    { latitude: 0, longitude: 0 }
  );
  return {
    latitude: Number((sum.latitude / points.length).toFixed(6)),
    longitude: Number((sum.longitude / points.length).toFixed(6)),
  };
}

export function relocateSafeMidpoint(centroid, dangerPoints, dangerRadiusMeters = 150) {
  const hasDanger = (pt) =>
    dangerPoints.some((d) => haversineMeters(pt, d) <= dangerRadiusMeters);

  if (!hasDanger(centroid)) {
    return {
      latitude: centroid.latitude,
      longitude: centroid.longitude,
      adjustedForRisk: false,
      shiftDistanceMeters: 0,
    };
  }

  const rings = [200, 320, 450];
  const bearings = [0, 45, 90, 135, 180, 225, 270, 315];

  for (const dist of rings) {
    for (const deg of bearings) {
      const rad = (deg * Math.PI) / 180;
      const dLat = (dist * Math.cos(rad)) / 111320;
      const dLng =
        (dist * Math.sin(rad)) /
        (111320 * Math.cos((centroid.latitude * Math.PI) / 180));
      const candidate = {
        latitude: Number((centroid.latitude + dLat).toFixed(6)),
        longitude: Number((centroid.longitude + dLng).toFixed(6)),
      };
      if (!hasDanger(candidate)) {
        return {
          latitude: candidate.latitude,
          longitude: candidate.longitude,
          adjustedForRisk: true,
          shiftDistanceMeters: Math.round(haversineMeters(centroid, candidate)),
        };
      }
    }
  }

  return {
    latitude: centroid.latitude,
    longitude: centroid.longitude,
    adjustedForRisk: false,
    shiftDistanceMeters: 0,
  };
}

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function serializeParticipant(row) {
  return {
    id: row.id,
    name: row.name,
    isOrganizer: row.is_organizer,
    locationMode: row.location_mode,
    consentGranted: row.consent_granted,
    latitude: row.lat !== null ? Number(row.lat) : null,
    longitude: row.lng !== null ? Number(row.lng) : null,
    updatedAt: row.updated_at,
  };
}

function serializeRoom(roomRow, participantRows) {
  const baseUrl = (process.env.PUBLIC_APP_URL?.trim() || "https://safemeet.app").replace(/\/+$/, "");
  return {
    id: roomRow.id,
    code: roomRow.code,
    title: roomRow.title,
    organizerName: roomRow.organizer_name,
    inviteUrl: `${baseUrl}/sala/${roomRow.code}`,
    status: roomRow.status,
    midpoint:
      roomRow.midpoint_lat !== null && roomRow.midpoint_lng !== null
        ? {
            latitude: Number(roomRow.midpoint_lat),
            longitude: Number(roomRow.midpoint_lng),
            adjustedForRisk: roomRow.midpoint_adjusted,
            reason: roomRow.midpoint_reason ?? undefined,
          }
        : null,
    selectedPlace: roomRow.selected_place ?? null,
    participants: participantRows.map(serializeParticipant),
    expiresAt: roomRow.expires_at,
  };
}

async function fetchRoomWithParticipants(code) {
  const roomRes = await query(
    `SELECT * FROM group_rooms
     WHERE code = $1 AND status = 'active' AND expires_at > NOW()
     LIMIT 1`,
    [code]
  );
  const room = roomRes.rows[0];
  if (!room) return null;

  const partRes = await query(
    `SELECT * FROM group_participants WHERE room_id = $1 ORDER BY joined_at ASC`,
    [room.id]
  );
  return { room, participants: partRes.rows };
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

const OVERPASS_URL =
  process.env.OVERPASS_URL?.trim() || "https://overpass-api.de/api/interpreter";

const VENUE_CATEGORY_META = {
  cafe: { osmTag: '["amenity"="cafe"]', label: "Cafetería" },
  restaurant: { osmTag: '["amenity"="restaurant"]', label: "Restaurante" },
  mall: { osmTag: '["shop"="mall"]', label: "Centro comercial" },
};

const FALLBACK_LIMA_VENUES = [
  { id: "v_mirabosque", name: "Café Mirabosque", category: "cafe", address: "Calle Bolognesi 245, Miraflores", latitude: -12.1204, longitude: -77.0301 },
  { id: "v_tostadora", name: "La Tostadora", category: "cafe", address: "Calle Schell 318, Miraflores", latitude: -12.1216, longitude: -77.0287 },
  { id: "v_alborada", name: "Café Alborada", category: "cafe", address: "Av. José Larco 410, Miraflores", latitude: -12.1201, longitude: -77.0291 },
  { id: "v_terrazas", name: "Bistró Las Terrazas", category: "restaurant", address: "Av. Pardo 520, Miraflores", latitude: -12.1194, longitude: -77.0312 },
  { id: "v_ceviche", name: "Barra Costa Verde", category: "restaurant", address: "Calle Bolívar 190, Miraflores", latitude: -12.1225, longitude: -77.0298 },
  { id: "v_larcomar", name: "Larcomar", category: "mall", address: "Malecón de la Reserva 610, Miraflores", latitude: -12.1319, longitude: -77.0304 },
  { id: "v_salaverry", name: "Real Plaza Salaverry", category: "mall", address: "Av. Salaverry 2370, Jesús María", latitude: -12.0897, longitude: -77.0524 },
];

export function filterSafeVenues(venues, center, radiusMeters, dangerPoints) {
  return venues
    .map((v) => ({
      ...v,
      categoryLabel: VENUE_CATEGORY_META[v.category]?.label || "Local",
      distanceMeters: Math.round(
        haversineMeters(center, { latitude: v.latitude, longitude: v.longitude })
      ),
      isSafe: !dangerPoints.some(
        (d) => haversineMeters({ latitude: v.latitude, longitude: v.longitude }, d) <= 45
      ),
    }))
    .filter((v) => v.distanceMeters <= radiusMeters && v.isSafe)
    .sort((a, b) => a.distanceMeters - b.distanceMeters);
}

async function fetchOpenStreetMapVenues(center, radiusMeters, category) {
  const meta = VENUE_CATEGORY_META[category];
  if (!meta) return [];
  const overpassQuery = `[out:json][timeout:4];node${meta.osmTag}(around:${radiusMeters},${center.latitude},${center.longitude});out body 8;`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(OVERPASS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `data=${encodeURIComponent(overpassQuery)}`,
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.elements || [])
      .filter((el) => el.tags?.name && typeof el.lat === "number" && typeof el.lon === "number")
      .map((el) => ({
        id: `osm_${el.id}`,
        name: el.tags.name,
        category,
        address:
          [el.tags["addr:street"], el.tags["addr:housenumber"]].filter(Boolean).join(" ") ||
          "Zona segura verificada",
        latitude: el.lat,
        longitude: el.lon,
      }));
  } catch {
    return [];
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function registerRooms(app) {
  // HU-3.1: Crear sala grupal y registrar ubicación inicial del organizador
  app.post("/api/v1/rooms", { preHandler: [app.requireAuthIfEnabled] }, async (request, reply) => {
    const body = request.body ?? {};
    const organizerName = String(body.organizerName ?? body.name ?? "Organizador").trim().slice(0, 80);
    const title = String(body.title ?? `Encuentro de ${organizerName}`).trim().slice(0, 100);
    const userId = await tryGetOptionalUserId(request);
    const code = generateRoomCode();

    const loc = sanitizeParticipantLocation({
      consentGranted: body.consentGranted !== false,
      locationMode: body.locationMode || "gps",
      lat: body.latitude ?? body.lat,
      lng: body.longitude ?? body.lng,
    });

    const roomRes = await query(
      `INSERT INTO group_rooms (code, title, organizer_id, organizer_name)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [code, title, userId, organizerName]
    );
    const room = roomRes.rows[0];

    const partRes = await query(
      `INSERT INTO group_participants (
         room_id, user_id, name, is_organizer, location_mode, consent_granted, lat, lng
       )
       VALUES ($1, $2, $3, TRUE, $4, $5, $6, $7)
       RETURNING *`,
      [
        room.id,
        userId,
        organizerName,
        loc.locationMode,
        body.consentGranted !== false,
        loc.lat,
        loc.lng,
      ]
    );

    return reply.code(201).send({
      participantId: partRes.rows[0].id,
      room: serializeRoom(room, partRes.rows),
    });
  });

  // HU-3.1 / HU-3.2: Consultar estado y participantes de sala activa
  app.get("/api/v1/rooms/:code", async (request) => {
    const code = normalizeRoomCode(request.params.code);
    const data = await fetchRoomWithParticipants(code);
    if (!data) {
      throw createHttpError(404, "Sala no encontrada o expirada.");
    }
    return { room: serializeRoom(data.room, data.participants) };
  });

  // HU-3.2: Unirse a sala grupal mediante código o enlace
  app.post("/api/v1/rooms/:code/join", { preHandler: [app.requireAuthIfEnabled] }, async (request, reply) => {
    const code = normalizeRoomCode(request.params.code);
    const data = await fetchRoomWithParticipants(code);
    if (!data) {
      throw createHttpError(404, "El código de sala es inválido o la sesión ha expirado.");
    }

    const body = request.body ?? {};
    const name = String(body.name ?? "Invitado").trim().slice(0, 80);
    if (name.length < 2) {
      throw createHttpError(400, "Ingresa tu nombre para unirte a la sala.");
    }

    const consentGranted = Boolean(body.consentGranted);
    const loc = sanitizeParticipantLocation({
      consentGranted,
      locationMode: body.locationMode || "gps",
      lat: body.latitude ?? body.lat,
      lng: body.longitude ?? body.lng,
    });
    const userId = await tryGetOptionalUserId(request);

    const inserted = await query(
      `INSERT INTO group_participants (
         room_id, user_id, name, is_organizer, location_mode, consent_granted, lat, lng
       )
       VALUES ($1, $2, $3, FALSE, $4, $5, $6, $7)
       RETURNING *`,
      [data.room.id, userId, name, loc.locationMode, consentGranted, loc.lat, loc.lng]
    );

    const refreshed = await fetchRoomWithParticipants(code);
    return reply.code(201).send({
      participantId: inserted.rows[0].id,
      room: serializeRoom(refreshed.room, refreshed.participants),
    });
  });

  // HU-3.2: Actualizar ubicación en tiempo real de un participante
  app.patch("/api/v1/rooms/:code/location", async (request) => {
    const code = normalizeRoomCode(request.params.code);
    const data = await fetchRoomWithParticipants(code);
    if (!data) throw createHttpError(404, "Sala no encontrada.");

    const { participantId, consentGranted, locationMode } = request.body ?? {};
    if (!participantId) throw createHttpError(400, "participantId es requerido.");

    const loc = sanitizeParticipantLocation({
      consentGranted: Boolean(consentGranted),
      locationMode: locationMode || "gps",
      lat: request.body?.latitude ?? request.body?.lat,
      lng: request.body?.longitude ?? request.body?.lng,
    });

    const updated = await query(
      `UPDATE group_participants
       SET consent_granted = $3,
           location_mode = $4,
           lat = $5,
           lng = $6,
           updated_at = NOW()
       WHERE id = $1 AND room_id = $2
       RETURNING *`,
      [participantId, data.room.id, Boolean(consentGranted), loc.locationMode, loc.lat, loc.lng]
    );
    if (updated.rowCount === 0) {
      throw createHttpError(404, "Participante no encontrado en la sala.");
    }

    const refreshed = await fetchRoomWithParticipants(code);
    return { room: serializeRoom(refreshed.room, refreshed.participants) };
  });

  // HU-3.3 (Release 2 Sprint 3): Calcular punto medio equitativo y reubicar si hay reportes activos
  app.post("/api/v1/rooms/:code/midpoint", { preHandler: [app.requireAuthIfEnabled] }, async (request) => {
    const code = normalizeRoomCode(request.params.code);
    const data = await fetchRoomWithParticipants(code);
    if (!data) throw createHttpError(404, "Sala no encontrada o expirada.");

    const located = data.participants.filter(
      (p) => p.lat !== null && p.lng !== null
    );
    if (located.length < 2) {
      throw createHttpError(
        400,
        "Se necesitan al menos 2 integrantes con ubicación registrada para calcular el punto medio."
      );
    }

    const points = located.map((p) => ({
      latitude: Number(p.lat),
      longitude: Number(p.lng),
    }));
    const centroid = computeGeographicCentroid(points);

    const reportsRes = await query(
      `SELECT street, tag, ST_Y(location) AS lat, ST_X(location) AS lng
       FROM citizen_reports
       WHERE status = 'active'
         AND expires_at > NOW()
         AND tag IN ('robbery', 'unsafe')
         AND ST_DWithin(
           location::geography,
           ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
           700
         )`,
      [centroid.longitude, centroid.latitude]
    );

    const dangerPoints = reportsRes.rows.map((r) => ({
      latitude: Number(r.lat),
      longitude: Number(r.lng),
      street: r.street,
      tag: r.tag,
    }));

    const relocated = relocateSafeMidpoint(centroid, dangerPoints, 150);
    const reason = relocated.adjustedForRisk
      ? `La zona inicial tenía un reporte activo de inseguridad. La nueva zona está a ${relocated.shiftDistanceMeters} m.`
      : null;

    await query(
      `UPDATE group_rooms
       SET midpoint_lat = $2,
           midpoint_lng = $3,
           midpoint_adjusted = $4,
           midpoint_reason = $5,
           updated_at = NOW()
       WHERE id = $1`,
      [
        data.room.id,
        relocated.latitude,
        relocated.longitude,
        relocated.adjustedForRisk,
        reason,
      ]
    );

    const participantEtas = located.map((p) => {
      const dist = haversineMeters(
        { latitude: Number(p.lat), longitude: Number(p.lng) },
        { latitude: relocated.latitude, longitude: relocated.longitude }
      );
      return {
        participantId: p.id,
        name: p.name,
        minutes: Math.max(1, Math.round(dist / 75)),
      };
    });

    const refreshed = await fetchRoomWithParticipants(code);
    return {
      midpoint: {
        latitude: relocated.latitude,
        longitude: relocated.longitude,
        originalLatitude: centroid.latitude,
        originalLongitude: centroid.longitude,
        adjustedForRisk: relocated.adjustedForRisk,
        shiftDistanceMeters: relocated.shiftDistanceMeters,
        radiusMeters: 150,
        reason: reason ?? undefined,
        participantEtas,
      },
      room: serializeRoom(refreshed.room, refreshed.participants),
    };
  });

  // HU-3.4 (Release 2 Sprint 4): Filtrado de locales públicos en zona segura
  app.get("/api/v1/rooms/:code/venues", async (request) => {
    const code = normalizeRoomCode(request.params.code);
    const data = await fetchRoomWithParticipants(code);
    if (!data) throw createHttpError(404, "Sala no encontrada o expirada.");

    if (data.room.midpoint_lat === null || data.room.midpoint_lng === null) {
      throw createHttpError(400, "Primero debes calcular el punto medio de la sala.");
    }

    const category = VENUE_CATEGORY_META[request.query?.category] ? request.query.category : "cafe";
    const radiusMeters = Math.min(Math.max(Number(request.query?.radius) || 150, 100), 1500);
    const center = {
      latitude: Number(data.room.midpoint_lat),
      longitude: Number(data.room.midpoint_lng),
    };

    const reportsRes = await query(
      `SELECT ST_Y(location) AS lat, ST_X(location) AS lng
       FROM citizen_reports
       WHERE status = 'active'
         AND expires_at > NOW()
         AND tag IN ('robbery', 'unsafe')
         AND ST_DWithin(
           location::geography,
           ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
           $3
         )`,
      [center.longitude, center.latitude, radiusMeters + 100]
    );
    const dangerPoints = reportsRes.rows.map((r) => ({
      latitude: Number(r.lat),
      longitude: Number(r.lng),
    }));

    const osmVenues = await fetchOpenStreetMapVenues(center, radiusMeters, category);
    const fallbackMatches = FALLBACK_LIMA_VENUES.filter((v) => v.category === category);
    const combined = osmVenues.length > 0 ? osmVenues : fallbackMatches;
    const venues = filterSafeVenues(combined, center, radiusMeters, dangerPoints);

    return {
      category,
      radiusMeters,
      venues,
    };
  });

  // HU-3.5 (Release 2 Sprint 4): Confirmar establecimiento de encuentro (solo organizador)
  app.post("/api/v1/rooms/:code/confirm-venue", async (request) => {
    const code = normalizeRoomCode(request.params.code);
    const data = await fetchRoomWithParticipants(code);
    if (!data) throw createHttpError(404, "Sala no encontrada o expirada.");

    const { participantId, venue } = request.body ?? {};
    if (!venue || typeof venue.latitude !== "number" || typeof venue.longitude !== "number") {
      throw createHttpError(400, "Debes seleccionar un establecimiento válido.");
    }

    if (participantId) {
      const caller = data.participants.find((p) => p.id === participantId);
      if (caller && !caller.is_organizer) {
        throw createHttpError(403, "Solo el organizador puede confirmar el punto de encuentro.");
      }
    }

    await query(
      `UPDATE group_rooms
       SET selected_place = $2::jsonb,
           updated_at = NOW()
       WHERE id = $1`,
      [data.room.id, JSON.stringify(venue)]
    );

    const refreshed = await fetchRoomWithParticipants(code);
    return {
      selectedPlace: venue,
      room: serializeRoom(refreshed.room, refreshed.participants),
    };
  });

  // HU-3.1 / HU-3.2: Salir de sala (integrante) o Disolver sala (organizador)
  app.delete("/api/v1/rooms/:code/leave", async (request) => {
    const code = normalizeRoomCode(request.params.code);
    const data = await fetchRoomWithParticipants(code);
    if (!data) {
      return { action: "dissolved", code };
    }

    const participantId = request.body?.participantId ?? request.query?.participantId;
    const caller = participantId
      ? data.participants.find((p) => p.id === participantId)
      : data.participants.find((p) => p.is_organizer);

    if (!caller || caller.is_organizer) {
      await query(
        "UPDATE group_rooms SET status = 'closed', updated_at = NOW() WHERE id = $1",
        [data.room.id]
      );
      await query("DELETE FROM group_participants WHERE room_id = $1", [data.room.id]);
      return { action: "dissolved", code };
    }

    await query(
      "DELETE FROM group_participants WHERE id = $1 AND room_id = $2",
      [caller.id, data.room.id]
    );
    return { action: "left", code };
  });
}
