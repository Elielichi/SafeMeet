import crypto from "node:crypto";
import { query } from "./db.js";

export const MAX_CONTACTS_PER_USER = 5;

export function normalizePeruPhone(rawPhone) {
  if (typeof rawPhone !== "string") return null;
  const digits = rawPhone.replace(/\D/g, "");
  if (digits.length === 9 && digits.startsWith("9")) {
    return `+51 ${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6, 9)}`;
  }
  if (digits.length === 11 && digits.startsWith("519")) {
    const local = digits.slice(2);
    return `+51 ${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6, 9)}`;
  }
  if (digits.length >= 7 && digits.length <= 15) {
    return `+${digits}`;
  }
  return null;
}

export function buildShareUrl(token) {
  const baseUrl = (process.env.PUBLIC_APP_URL?.trim() || "https://safemeet.app").replace(/\/+$/, "");
  return `${baseUrl}/live/${token}`;
}

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function serializeContact(row) {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    relation: row.relation ?? undefined,
    createdAt: row.created_at,
  };
}

export async function registerEmergency(app) {
  // HU-4.3: Listar contactos de emergencia del usuario autenticado
  app.get("/api/v1/emergency/contacts", { preHandler: [app.authenticate] }, async (request) => {
    const result = await query(
      "SELECT * FROM emergency_contacts WHERE user_id = $1 ORDER BY created_at ASC",
      [request.user.sub]
    );
    return { contacts: result.rows.map(serializeContact) };
  });

  // HU-4.3: Agregar contacto con validación de formato y límite máximo
  app.post("/api/v1/emergency/contacts", { preHandler: [app.authenticate] }, async (request, reply) => {
    const name = String(request.body?.name ?? "").trim();
    const relation =
      typeof request.body?.relation === "string"
        ? request.body.relation.trim().slice(0, 40) || null
        : null;
    const normalizedPhone = normalizePeruPhone(request.body?.phone);

    if (name.length < 2) {
      throw createHttpError(400, "El nombre del contacto debe tener al menos 2 caracteres.");
    }
    if (!normalizedPhone) {
      throw createHttpError(400, "Ingresa un número telefónico válido (ej. +51 987 654 321).");
    }

    const countResult = await query(
      "SELECT COUNT(*)::int AS total FROM emergency_contacts WHERE user_id = $1",
      [request.user.sub]
    );
    if (countResult.rows[0].total >= MAX_CONTACTS_PER_USER) {
      throw createHttpError(
        400,
        `Puedes registrar como máximo ${MAX_CONTACTS_PER_USER} contactos de emergencia.`
      );
    }

    const inserted = await query(
      `INSERT INTO emergency_contacts (user_id, name, phone, relation)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [request.user.sub, name.slice(0, 80), normalizedPhone, relation]
    );

    return reply.code(201).send({ contact: serializeContact(inserted.rows[0]) });
  });

  // HU-4.3: Eliminar contacto de emergencia
  app.delete(
    "/api/v1/emergency/contacts/:id",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const result = await query(
        "DELETE FROM emergency_contacts WHERE id = $1 AND user_id = $2 RETURNING id",
        [request.params.id, request.user.sub]
      );
      if (result.rowCount === 0) {
        throw createHttpError(404, "Contacto no encontrado.");
      }
      return reply.code(200).send({ deleted: true, id: request.params.id });
    }
  );

  // HU-4.3: Generar enlace efímero de seguimiento en vivo
  app.post(
    "/api/v1/emergency/share-session",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const lat = Number(request.body?.lat ?? request.body?.latitude);
      const lng = Number(request.body?.lng ?? request.body?.longitude);
      const routeGeojson = request.body?.routeGeojson ?? null;

      const token = `track-${crypto.randomBytes(12).toString("hex")}`;
      const inserted = await query(
        `INSERT INTO share_sessions (token, user_id, current_lat, current_lng, route_geojson)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING token, expires_at`,
        [
          token,
          request.user.sub,
          Number.isFinite(lat) ? lat : null,
          Number.isFinite(lng) ? lng : null,
          routeGeojson ? JSON.stringify(routeGeojson) : null,
        ]
      );

      const row = inserted.rows[0];
      return reply.code(201).send({
        token: row.token,
        shareUrl: buildShareUrl(row.token),
        expiresAt: row.expires_at,
      });
    }
  );

  // Actualizar ubicación de la sesión en vivo
  app.patch(
    "/api/v1/emergency/share-session/:token",
    { preHandler: [app.authenticate] },
    async (request) => {
      const lat = Number(request.body?.lat ?? request.body?.latitude);
      const lng = Number(request.body?.lng ?? request.body?.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        throw createHttpError(400, "Se requieren coordenadas válidas (lat, lng).");
      }

      const updated = await query(
        `UPDATE share_sessions
         SET current_lat = $3, current_lng = $4, updated_at = NOW()
         WHERE token = $1 AND user_id = $2 AND expires_at > NOW()
         RETURNING token, current_lat, current_lng, updated_at`,
        [request.params.token, request.user.sub, lat, lng]
      );
      if (updated.rowCount === 0) {
        throw createHttpError(404, "Sesión de seguimiento no encontrada o expirada.");
      }
      return { session: updated.rows[0] };
    }
  );

  // Vista pública de solo lectura para quien abre el enlace compartido
  app.get("/api/v1/emergency/share-session/:token", async (request) => {
    const result = await query(
      `SELECT s.token, s.current_lat, s.current_lng, s.route_geojson, s.is_panic,
              s.expires_at, s.updated_at, u.full_name
       FROM share_sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = $1 AND s.expires_at > NOW()
       LIMIT 1`,
      [request.params.token]
    );
    const row = result.rows[0];
    if (!row) {
      throw createHttpError(404, "El enlace de seguimiento ha expirado o no existe.");
    }
    return {
      token: row.token,
      userName: row.full_name,
      currentLocation:
        row.current_lat !== null && row.current_lng !== null
          ? { lat: row.current_lat, lng: row.current_lng }
          : null,
      routeGeojson: row.route_geojson,
      isPanic: row.is_panic,
      updatedAt: row.updated_at,
      expiresAt: row.expires_at,
    };
  });

  // Botón de Pánico (SOS Peatonal)
  app.post("/api/v1/emergency/panic", { preHandler: [app.authenticate] }, async (request, reply) => {
    const lat = Number(request.body?.lat ?? request.body?.latitude);
    const lng = Number(request.body?.lng ?? request.body?.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      throw createHttpError(400, "Se requieren coordenadas válidas para activar la alerta SOS.");
    }

    const token = `sos-${crypto.randomBytes(12).toString("hex")}`;
    await query(
      `INSERT INTO share_sessions (token, user_id, current_lat, current_lng, is_panic)
       VALUES ($1, $2, $3, $4, TRUE)`,
      [token, request.user.sub, lat, lng]
    );

    const contactsResult = await query(
      "SELECT id, name, phone, relation FROM emergency_contacts WHERE user_id = $1",
      [request.user.sub]
    );

    return reply.code(201).send({
      panicActive: true,
      token,
      shareUrl: buildShareUrl(token),
      notifiedContacts: contactsResult.rows.map(serializeContact),
    });
  });
}
