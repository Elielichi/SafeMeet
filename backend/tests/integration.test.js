import test from "node:test";
import assert from "node:assert/strict";
import { buildApp } from "../src/server.js";

test("OpenAPI Swagger documentation is exposed at /docs/json", async () => {
  const app = await buildApp({ autoMigrate: false, logger: false });
  const res = await app.inject({ method: "GET", url: "/docs/json" });
  assert.equal(res.statusCode, 200);
  const spec = res.json();
  assert.equal(spec.info.title, "SafeMeet API");
  assert.ok(spec.paths["/health"]);
  assert.ok(spec.paths["/api/routes"]);
  assert.ok(spec.paths["/api/v1/routes/check-hazards"]);
  await app.close();
});

test("HTTP validation returns 400 on malformed geocoding, route, and report requests", async () => {
  const app = await buildApp({ autoMigrate: false, logger: false });

  const geoRes = await app.inject({ method: "GET", url: "/api/geocoding/search?q=ab" });
  assert.equal(geoRes.statusCode, 400);

  const routeRes = await app.inject({
    method: "POST",
    url: "/api/routes",
    payload: { origin: { lat: 999, lng: -77 }, destination: { lat: -12, lng: -77 } },
  });
  assert.equal(routeRes.statusCode, 400);

  const reportRes = await app.inject({
    method: "POST",
    url: "/api/v1/reports",
    payload: { tags: [], latitude: -12.12, longitude: -77.03 },
  });
  assert.equal(reportRes.statusCode, 400);

  await app.close();
});

test("Protected endpoints enforce JWT when REQUIRE_AUTH=true", async () => {
  const prev = process.env.REQUIRE_AUTH;
  process.env.REQUIRE_AUTH = "true";
  try {
    const app = await buildApp({ autoMigrate: false, logger: false });

    const unauthReport = await app.inject({
      method: "POST",
      url: "/api/v1/reports",
      payload: { tags: ["robo"], latitude: -12.12, longitude: -77.03 },
    });
    assert.equal(unauthReport.statusCode, 401);

    const unauthProfile = await app.inject({
      method: "GET",
      url: "/api/v1/profile",
    });
    assert.equal(unauthProfile.statusCode, 401);

    await app.close();
  } finally {
    process.env.REQUIRE_AUTH = prev;
  }
});
