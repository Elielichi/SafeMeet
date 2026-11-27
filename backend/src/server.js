import Fastify from "fastify";
import cors from "@fastify/cors";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import { pool } from "./db.js";
import { runMigrations } from "./migrate.js";
import { runSeed } from "./seed.js";
import { registerAuth } from "./auth.js";
import { registerEmergency } from "./emergency.js";
import { registerReports } from "./reports.js";
import { registerRooms } from "./rooms.js";
import { searchPlaces } from "./nominatim.js";
import { calculateRoute, checkRouteHazards } from "./routing.js";

const app = Fastify({ logger: true });
if (process.env.AUTO_MIGRATE !== "false") {
  await runMigrations();
  await runSeed();
}
await app.register(cors, { origin: process.env.CORS_ORIGIN?.split(",") ?? true });
await app.register(swagger, {
  openapi: {
    info: {
      title: "SafeMeet API",
      description: "API geoespacial para navegación peatonal segura, crowdsourcing y emergencia (Release 1 MVP).",
      version: "1.0.0",
    },
  },
});
await app.register(swaggerUi, { routePrefix: "/docs" });
await registerAuth(app);
await registerReports(app);
await registerEmergency(app);
await registerRooms(app);

app.get("/health", async () => {
  await pool.query("SELECT 1");
  return { status: "ok" };
});

app.get("/api/geocoding/search", async (request, reply) => {
  const { q, limit } = request.query;
  if (typeof q !== "string" || q.trim().length < 3) return reply.code(400).send({ message: "q debe tener al menos 3 caracteres." });
  return { results: await searchPlaces(q.trim(), Math.min(Number(limit) || 5, 10)) };
});

app.post("/api/routes", async (request, reply) => {
  const body = request.body;
  if (!validPoint(body?.origin) || !validPoint(body?.destination)) return reply.code(400).send({ message: "origin y destination requieren lat y lng válidos." });
  return calculateRoute(body);
});

app.post("/api/v1/routes/calculate", async (request, reply) => {
  const body = request.body;
  if (!validPoint(body?.origin) || !validPoint(body?.destination)) return reply.code(400).send({ message: "origin y destination requieren lat y lng válidos." });
  return calculateRoute(body);
});

app.post("/api/v1/routes/check-hazards", async (request, reply) => {
  const body = request.body;
  if (!validPoint(body?.currentLocation)) {
    return reply.code(400).send({ message: "currentLocation requiere lat y lng válidos." });
  }
  return checkRouteHazards(body);
});

function validPoint(point) {
  return point && Number.isFinite(point.lat) && Number.isFinite(point.lng) && Math.abs(point.lat) <= 90 && Math.abs(point.lng) <= 180;
}

app.setErrorHandler((error, _request, reply) => {
  app.log.error(error);
  reply.code(error.statusCode ?? 502).send({ message: error.message ?? "No se pudo procesar la solicitud." });
});

const port = Number(process.env.PORT ?? 3001);
await app.listen({ port, host: "0.0.0.0" });
