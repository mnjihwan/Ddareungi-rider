import test from "node:test";
import assert from "node:assert/strict";
import { API_ORIGIN, apiUrl, parseApiOrigin } from "../src/lib/apiOrigin.ts";

test("an empty API origin keeps same-origin /api requests", () => {
  for (const raw of [undefined, null, "", "   "]) assert.equal(parseApiOrigin(raw), "");
  assert.equal(apiUrl("", "/api/v1"), "/api/v1");
  // Outside Vite (node tests) nothing is configured, so the shared clients stay same-origin.
  assert.equal(API_ORIGIN, "");
});

test("a configured API origin is normalized to scheme://host[:port]", () => {
  assert.equal(parseApiOrigin(" https://api.example.com "), "https://api.example.com");
  assert.equal(parseApiOrigin("https://api.example.com/"), "https://api.example.com");
  assert.equal(parseApiOrigin("HTTPS://API.Example.com:8443"), "https://api.example.com:8443");
  assert.equal(parseApiOrigin("https://api.example.com:443"), "https://api.example.com");
  assert.equal(apiUrl(parseApiOrigin("https://api.example.com/"), "/api/v1"), "https://api.example.com/api/v1");
});

test("values that are not a bare http(s) origin are rejected", () => {
  for (const raw of [
    "/api",
    "api.example.com",
    "ftp://api.example.com",
    "javascript:alert(1)",
    "https://api.example.com/api/v1",
    "https://api.example.com?x=1",
    "https://api.example.com#top",
    "https://user:secret@api.example.com",
  ]) {
    assert.throws(() => parseApiOrigin(raw), /VITE_API_BASE_URL/, raw);
  }
});

test("deployable builds require https except for loopback previews", () => {
  assert.equal(parseApiOrigin("http://api.example.com"), "http://api.example.com");
  assert.throws(() => parseApiOrigin("http://api.example.com", { allowInsecure: false }), /https/);
  assert.equal(parseApiOrigin("http://localhost:8080", { allowInsecure: false }), "http://localhost:8080");
  assert.equal(parseApiOrigin("http://127.0.0.1:8080", { allowInsecure: false }), "http://127.0.0.1:8080");
  assert.equal(parseApiOrigin("http://[::1]:8080", { allowInsecure: false }), "http://[::1]:8080");
  assert.equal(parseApiOrigin("https://api.example.com", { allowInsecure: false }), "https://api.example.com");
});
