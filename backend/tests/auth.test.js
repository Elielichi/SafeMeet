import test from "node:test";
import assert from "node:assert/strict";
import {
  hashPassword,
  isStrongPassword,
  normalizeIdentifier,
  verifyPassword,
} from "../src/auth.js";

test("normalizeIdentifier normalizes emails and Peruvian phones", () => {
  assert.deepEqual(normalizeIdentifier("  Elina@SafeMeet.PE "), {
    type: "email",
    value: "elina@safemeet.pe",
  });
  assert.deepEqual(normalizeIdentifier("987 654 321"), {
    type: "phone",
    value: "+51987654321",
  });
  assert.deepEqual(normalizeIdentifier("+51 912-345-678"), {
    type: "phone",
    value: "+51912345678",
  });
  assert.equal(normalizeIdentifier("invalido").type, null);
});

test("isStrongPassword enforces length, letter, and digit", () => {
  assert.equal(isStrongPassword("SafeMeet2026!"), true);
  assert.equal(isStrongPassword("short1"), false);
  assert.equal(isStrongPassword("onlyletters"), false);
  assert.equal(isStrongPassword("12345678"), false);
});

test("hashPassword and verifyPassword round-trip securely", async () => {
  const hash = await hashPassword("SafeMeet2026!");
  assert.equal(hash.includes(":"), true);
  assert.equal(await verifyPassword("SafeMeet2026!", hash), true);
  assert.equal(await verifyPassword("WrongPass1", hash), false);
});
