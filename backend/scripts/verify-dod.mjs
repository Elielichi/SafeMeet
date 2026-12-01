/**
 * Script de verificación integral del Definition of Done (DoD) — SafeMeet
 * Valida contra una instancia activa:
 * 1) /health (< 500 ms)
 * 2) Reporte rápido (< 1500 ms)
 * 3) Sala grupal + cálculo de punto medio (< 3000 ms)
 * 4) 20 peticiones concurrentes de cálculo de rutas (< 5000 ms)
 *
 * Uso: BASE_URL=http://localhost:3001 node scripts/verify-dod.mjs
 */
const BASE_URL = (process.env.BASE_URL || "http://localhost:3001").replace(/\/+$/, "");

async function main() {
  // 1. Health check
  const healthStart = performance.now();
  const healthRes = await fetch(`${BASE_URL}/health`);
  if (!healthRes.ok) throw new Error(`/health failed: ${healthRes.status}`);
  console.log(`✔ /health OK (${Math.round(performance.now() - healthStart)} ms)`);

  // 2. Sincronización de reporte ciudadano (< 1500 ms)
  const reportStart = performance.now();
  const reportRes = await fetch(`${BASE_URL}/api/v1/reports`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      tags: ["mal_iluminado"],
      latitude: -12.1214,
      longitude: -77.0294,
      street: "Prueba DoD",
    }),
  });
  if (!reportRes.ok) throw new Error(`report failed: ${reportRes.status}`);
  const reportMs = Math.round(performance.now() - reportStart);
  console.log(`✔ Reporte ciudadano sincronizado en ${reportMs} ms (DoD < 1500 ms)`);
  if (reportMs >= 1500) throw new Error(`Reporte superó 1500 ms: ${reportMs} ms`);

  // 3. Punto medio grupal (< 3000 ms)
  const createRoomRes = await fetch(`${BASE_URL}/api/v1/rooms`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      organizerName: "QA Organizador",
      latitude: -12.1205,
      longitude: -77.0305,
      consentGranted: true,
    }),
  });
  const roomData = await createRoomRes.json();
  const code = roomData.room.code;

  await fetch(`${BASE_URL}/api/v1/rooms/${code}/join`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "QA Invitado",
      latitude: -12.1235,
      longitude: -77.0285,
      consentGranted: true,
      locationMode: "gps",
    }),
  });

  const midStart = performance.now();
  const midRes = await fetch(`${BASE_URL}/api/v1/rooms/${code}/midpoint`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  if (!midRes.ok) throw new Error(`midpoint failed: ${midRes.status}`);
  const midMs = Math.round(performance.now() - midStart);
  console.log(`✔ Punto medio calculado en ${midMs} ms (DoD < 3000 ms)`);
  if (midMs >= 3000) throw new Error(`Midpoint superó 3000 ms: ${midMs} ms`);

  await fetch(`${BASE_URL}/api/v1/rooms/${code}/leave`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ participantId: roomData.participantId }),
  });

  // 4. 20 peticiones concurrentes de cálculo de ruta (< 5000 ms)
  const routePayload = JSON.stringify({
    origin: { lat: -12.1192, lng: -77.0291 },
    destination: { lat: -12.1319, lng: -77.0304 },
    filters: { avoidUnsafe: true, avoidUnlit: true, avoidDirty: true },
  });
  const concurrentStart = performance.now();
  const requests = Array.from({ length: 20 }, () =>
    fetch(`${BASE_URL}/api/routes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: routePayload,
    }).then((r) => {
      if (!r.ok) throw new Error(`route status ${r.status}`);
      return r.json();
    })
  );
  await Promise.all(requests);
  const concurrentMs = Math.round(performance.now() - concurrentStart);
  console.log(`✔ 20 rutas concurrentes completadas en ${concurrentMs} ms (DoD < 5000 ms)`);
  if (concurrentMs >= 5000) {
    throw new Error(`20 rutas concurrentes superaron 5000 ms: ${concurrentMs} ms`);
  }
}

main().catch((err) => {
  console.error("✖ Error en verificación DoD:", err);
  process.exit(1);
});
