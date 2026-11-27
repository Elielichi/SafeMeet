import test from "node:test";
import assert from "node:assert/strict";
import {
  buildShareUrl,
  MAX_CONTACTS_PER_USER,
  normalizePeruPhone,
} from "../src/emergency.js";

test("normalizePeruPhone formats local 9-digit and +51 numbers consistently", () => {
  assert.equal(normalizePeruPhone("987654321"), "+51 987 654 321");
  assert.equal(normalizePeruPhone("+51 912-345-678"), "+51 912 345 678");
  assert.equal(normalizePeruPhone("123"), null);
});

test("MAX_CONTACTS_PER_USER is enforced at 5", () => {
  assert.equal(MAX_CONTACTS_PER_USER, 5);
});

test("buildShareUrl creates public tracking link", () => {
  assert.equal(buildShareUrl("track-abc123"), "https://safemeet.app/live/track-abc123");
});
