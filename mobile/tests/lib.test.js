// npm.cmd test
import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanAddress, serverFromHost } from "../src/lib/address.js";
import { alertDetail, clock, duration, lastEntries, seatLabel } from "../src/lib/format.js";

test("the backend is on the laptop that sent the app", () => {
  assert.equal(serverFromHost("192.168.1.10:8081"), "http://192.168.1.10:5000");
  assert.equal(serverFromHost("localhost"), "http://localhost:5000");
  assert.equal(serverFromHost(undefined), "");
});

test("a typed address is completed", () => {
  assert.equal(cleanAddress(" 192.168.1.10 "), "http://192.168.1.10:5000");
  assert.equal(cleanAddress("192.168.1.10:6000/"), "http://192.168.1.10:6000");
  assert.equal(cleanAddress("http://192.168.1.10:5000"), "http://192.168.1.10:5000");
  assert.equal(cleanAddress("https://exam.example.com/"), "https://exam.example.com");
  assert.equal(cleanAddress("  "), "");
});

test("times", () => {
  assert.equal(clock(3725000), "1:02:05");
  assert.equal(clock(-5000), "0:00:00");
  assert.equal(duration(90 * 60000), "1 h 30 min");
  assert.equal(duration(120 * 60000), "2 h");
  assert.equal(duration(45 * 60000), "45 min");
});

test("alert texts", () => {
  assert.equal(alertDetail({ type: "phone_detected", confidence: 0.444 }), "44% confidence");
  assert.equal(alertDetail({ type: "seat_left", confidence: 1, durationSec: 20.4 }), "Empty for 20 seconds");
  assert.equal(seatLabel("seat_2"), "Seat 2");
  assert.equal(seatLabel(""), "No seat");
});

test("the newest entry of a student counts", () => {
  const entries = [
    { id: "3", studentId: "a", allowed: false },
    { id: "2", studentId: null, allowed: false },
    { id: "1", studentId: "a", allowed: true },
  ];
  assert.deepEqual(lastEntries(entries), { a: entries[0] });
});
