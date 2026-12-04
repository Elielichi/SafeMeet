import path from "node:path";
import { fileURLToPath } from "node:url";
import Fastify from "fastify";
import cors from "@fastify/cors";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import { pool } from "./db.js";
import { runMigrations } from "./migrate.js";
import { runSeed } from "./seed.js";
import { registerAuth } from "./auth.js";
import { registerEmergency } from "./emergency.js";
import { SafeCrowdsourcing } from "./reports.js";
import { registerRooms } from "./rooms.js";
import { searchPlaces } from "./nominatim.js";
import { MotorEnrutamiento, checkRouteHazards } from "./routing.js";

function validPoint(point) {
  return (
    point &&
    Number.isFinite(point.lat) &&
    Number.isFinite(point.lng) &&
    Math.abs(point.lat) <= 90 &&
    Math.abs(point.lng) <= 180
  );
}

const pointSchema = {
  type: "object",
  required: ["lat", "lng"],
  properties: {
    lat: { type: "number", minimum: -90, maximum: 90 },
    lng: { type: "number", minimum: -180, maximum: 180 },
  },
};

export async function buildApp({
  autoMigrate = process.env.AUTO_MIGRATE !== "false",
  logger = true,
} = {}) {
  const app = Fastify({ logger });

  if (autoMigrate) {
    await runMigrations();
    await runSeed();
  }

  await app.register(cors, { origin: process.env.CORS_ORIGIN?.split(",") ?? true });
  await app.register(swagger, {
    openapi: {
      info: {
        title: "SafeMeet API",
        description:
          "API geoespacial para navegación peatonal segura, crowdsourcing, emergencia y encuentros grupales (Release 1 & Release 2).",
        version: "2.0.0",
      },
      tags: [
        { name: "Health", description: "Estado del servicio" },
        { name: "Auth", description: "Registro, OTP, login JWT y perfil" },
        { name: "Routing", description: "Enrutamiento peatonal seguro y alertas" },
        { name: "Reports", description: "Crowdsourcing rápido y notas de voz" },
        { name: "Emergency", description: "Contactos de confianza, live share y SOS" },
        { name: "Rooms", description: "Salas grupales, punto medio y locales seguros" },
      ],
      components: {
        securitySchemes: {
          bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
        },
      },
    },
  });
  await app.register(swaggerUi, { routePrefix: "/docs" });

  await registerAuth(app);
  await SafeCrowdsourcing(app);
  await registerEmergency(app);
  await registerRooms(app);

  app.get(
    "/health",
    {
      schema: {
        tags: ["Health"],
        summary: "Verifica conexión con PostgreSQL/PostGIS",
        response: {
          200: {
            type: "object",
            properties: { status: { type: "string" } },
          },
        },
      },
    },
    async () => {
      await pool.query("SELECT 1");
      return { status: "ok" };
    }
  );

  app.get(
    "/api/geocoding/search",
    {
      schema: {
        tags: ["Routing"],
        summary: "Busca lugares y direcciones en Perú (Nominatim OSM)",
        querystring: {
          type: "object",
          required: ["q"],
          properties: {
            q: { type: "string", minLength: 3 },
            limit: { type: "integer", minimum: 1, maximum: 10 },
          },
        },
      },
    },
    async (request, reply) => {
      const { q, limit } = request.query;
      if (typeof q !== "string" || q.trim().length < 3) {
        return reply.code(400).send({ message: "q debe tener al menos 3 caracteres." });
      }
      return { results: await searchPlaces(q.trim(), Math.min(Number(limit) || 5, 10)) };
    }
  );

  const routeHandler = async (request, reply) => {
    const body = request.body;
    if (!validPoint(body?.origin) || !validPoint(body?.destination)) {
      return reply
        .code(400)
        .send({ message: "origin y destination requieren lat y lng válidos." });
    }
    return MotorEnrutamiento(body);
  };

  const routeSchema = {
    tags: ["Routing"],
    summary: "Calcula ruta peatonal segura evitando tramos penalizados",
    body: {
      type: "object",
      required: ["origin", "destination"],
      properties: {
        origin: pointSchema,
        destination: pointSchema,
        filters: {
          type: "object",
          properties: {
            avoidUnsafe: { type: "boolean" },
            avoidUnlit: { type: "boolean" },
            avoidDirty: { type: "boolean" },
          },
        },
      },
    },
  };

  app.post("/api/routes", { schema: routeSchema }, routeHandler);
  app.post("/api/v1/routes/calculate", { schema: routeSchema }, routeHandler);

  app.post(
    "/api/v1/routes/check-hazards",
    {
      schema: {
        tags: ["Routing"],
        summary: "Detecta reportes activos cercanos durante navegación (HU-1.3)",
        body: {
          type: "object",
          required: ["currentLocation"],
          properties: {
            currentLocation: pointSchema,
            radiusMeters: { type: "number" },
          },
        },
      },
    },
    async (request, reply) => {
      const body = request.body;
      if (!validPoint(body?.currentLocation)) {
        return reply
          .code(400)
          .send({ message: "currentLocation requiere lat y lng válidos." });
      }
      return checkRouteHazards(body);
    }
  );

  app.setErrorHandler((error, _request, reply) => {
    app.log.error(error);
    reply
      .code(error.statusCode ?? 502)
      .send({ message: error.message ?? "No se pudo procesar la solicitud." });
  });

  return app;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const app = await buildApp();
  const port = Number(process.env.PORT ?? 3001);
  await app.listen({ port, host: "0.0.0.0" });
}
