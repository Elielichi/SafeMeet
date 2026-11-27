import test from "node:test";
import assert from "node:assert/strict";
import {
  computeUpdatedWeight,
  extractVoiceMetadata,
  getTagMetadata,
  normalizeReportTag,
} from "../src/reports.js";

test("normalizeReportTag maps Spanish mobile tags and English DB tags", () => {
  assert.equal(normalizeReportTag("robo"), "robbery");
  assert.equal(normalizeReportTag("inseguro"), "unsafe");
  assert.equal(normalizeReportTag("mal_iluminado"), "unlit");
  assert.equal(normalizeReportTag("sucio"), "dirty");
  assert.equal(normalizeReportTag("robbery"), "robbery");
  assert.equal(normalizeReportTag("unknown"), null);
});

test("getTagMetadata returns expected category and base weight", () => {
  assert.equal(getTagMetadata("robbery").category, "insecurity");
  assert.equal(getTagMetadata("unlit").category, "road_state");
});

test("computeUpdatedWeight increases with confirmations and decreases on dismissals", () => {
  const initial = computeUpdatedWeight("robbery", 1, 0);
  const confirmed = computeUpdatedWeight("robbery", 4, 0);
  const dismissed = computeUpdatedWeight("robbery", 1, 4);
  assert.ok(confirmed > initial);
  assert.ok(dismissed < initial);
  assert.ok(dismissed >= 0.25);
});

test("extractVoiceMetadata detects tags from Spanish voice transcript", () => {
  const meta = extractVoiceMetadata(
    "Hay dos tipos en moto mirando a la gente con celular, está muy oscuro",
    "Av. José Larco, cuadra 4"
  );
  assert.deepEqual(meta.detectedTags, ["robo", "mal_iluminado"]);
  assert.equal(meta.detectedStreet, "Av. José Larco, cuadra 4");
});
