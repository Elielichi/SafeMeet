import test from "node:test";
import assert from "node:assert/strict";
import { calculateSafetyScore, edgePenalty } from "../src/routing.js";

test("edgePenalty maps route safety filters accurately", () => {
  assert.deepEqual(edgePenalty({ avoidUnsafe: true, avoidUnlit: true, avoidDirty: true }), [
    "unsafe",
    "robbery",
    "unlit",
    "dirty",
  ]);
  assert.deepEqual(edgePenalty({ avoidUnsafe: false, avoidUnlit: false, avoidDirty: false }), []);
});

test("calculateSafetyScore rewards avoided danger segments within bounds", () => {
  const withoutDetour = calculateSafetyScore(10, 0);
  const withDetour = calculateSafetyScore(10, 3);
  assert.ok(withDetour > withoutDetour);
  assert.ok(withDetour <= 99);
  assert.ok(calculateSafetyScore(200, 0) >= 45);
});
