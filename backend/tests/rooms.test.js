import test from "node:test";
import assert from "node:assert/strict";
import {
  computeGeographicCentroid,
  filterSafeVenues,
  generateRoomCode,
  normalizeRoomCode,
  relocateSafeMidpoint,
  sanitizeParticipantLocation,
} from "../src/rooms.js";

test("generateRoomCode creates SAFE-XXXX invitation codes", () => {
  const code = generateRoomCode();
  assert.match(code, /^SAFE-[A-Z0-9]{4}$/);
});

test("normalizeRoomCode normalizes lowercase and short codes", () => {
  assert.equal(normalizeRoomCode("safe-4k7q"), "SAFE-4K7Q");
  assert.equal(normalizeRoomCode("4k7q"), "SAFE-4K7Q");
});

test("sanitizeParticipantLocation respects privacy consent", () => {
  const noConsent = sanitizeParticipantLocation({
    consentGranted: false,
    locationMode: "gps",
    lat: -12.1211,
    lng: -77.0293,
  });
  assert.deepEqual(noConsent, { lat: null, lng: null, locationMode: "pending" });

  const withConsent = sanitizeParticipantLocation({
    consentGranted: true,
    locationMode: "gps",
    lat: -12.1211,
    lng: -77.0293,
  });
  assert.deepEqual(withConsent, { lat: -12.1211, lng: -77.0293, locationMode: "gps" });
});

test("computeGeographicCentroid and relocateSafeMidpoint avoid active danger zones", () => {
  const centroid = computeGeographicCentroid([
    { latitude: -12.1200, longitude: -77.0300 },
    { latitude: -12.1220, longitude: -77.0280 },
  ]);
  assert.deepEqual(centroid, { latitude: -12.121, longitude: -77.029 });

  const safeResult = relocateSafeMidpoint(centroid, [], 150);
  assert.equal(safeResult.adjustedForRisk, false);

  const adjustedResult = relocateSafeMidpoint(
    centroid,
    [{ latitude: -12.121, longitude: -77.029 }],
    150
  );
  assert.equal(adjustedResult.adjustedForRisk, true);
  assert.ok(adjustedResult.shiftDistanceMeters > 150);
});

test("filterSafeVenues filters by radius and excludes unsafe locations", () => {
  const center = { latitude: -12.1211, longitude: -77.0293 };
  const candidates = [
    { id: "1", name: "Café Seguro", category: "cafe", address: "Calle A", latitude: -12.1211, longitude: -77.0293 },
    { id: "2", name: "Café Peligro", category: "cafe", address: "Calle B", latitude: -12.1222, longitude: -77.0302 },
    { id: "3", name: "Café Lejano", category: "cafe", address: "Calle C", latitude: -12.1350, longitude: -77.0295 },
  ];
  const dangers = [{ latitude: -12.1222, longitude: -77.0302 }];
  const result = filterSafeVenues(candidates, center, 250, dangers);
  assert.equal(result.length, 1);
  assert.equal(result[0].id, "1");
});
