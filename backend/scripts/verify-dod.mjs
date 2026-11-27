/**
 * Script de verificación del Definition of Done (DoD) — Sprint 4
 * Verifica que las métricas de rendimiento (20 peticiones concurrentes < 5s)
 * y los endpoints principales respondan correctamente contra una instancia activa.
 *
 * Uso: BASE_URL=http://localhost:3001 node scripts/verify-dod.mjs
 */
const BASE_URL = (process.env.BASE_URL || "http://localhost:3001").replace(/\/+$/, "");

async function main() {
  const healthStart = performance.now();
  const healthRes = await fetch(`${BASE_URL}/health`);
  if (!healthRes.ok) throw new Error(`/health failed: ${healthRes.status}`);
  console.log(`✔ /health OK (${Math.round(performance.now() - healthStart)} ms)`);

  // 20 peticiones concurrentes a /api/v1/reports (DoD: < 5000 ms)
  const concurrentStart = performance.now();
  const requests = Array.from({ length: 20 }, () =>
    fetch(`${BASE_URL}/api/v1/reports?lat=-12.1211&lng=-77.0293&radius=1500`).then((r) => {
      if (!r.ok) throw new Error(`reports status ${r.status}`);
      return r.json();
    })
  );
  await Promise.all(requests);
  const concurrentMs = Math.round(performance.now() - concurrentStart);
  console.log(`✔ 20 peticiones concurrentes completadas en ${concurrentMs} ms (límite DoD: < 5000 ms)`);
  if (concurrentMs >= 5000) {
    throw new Error(`Se superó el límite DoD de 5000 ms: ${concurrentMs} ms`);
  }
}

main().catch((err) => {
  console.error("✖ Error en verificación DoD:", err);
  process.exit(1);
});
