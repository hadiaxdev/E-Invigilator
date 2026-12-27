// npm.cmd test
import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanAddress, serverFromHost } from "../src/lib/address.js";
import { alertDetail, clock, duration, lastEntries, seatLabel } from "../src/lib/format.js";
import { dayOf, dayOptions, freeSeat, lengthOptions, timeOf, timeOptions, toTimes } from "../src/lib/plan.js";
import { alertsByMinute, alertsPerExam } from "../src/lib/stats.js";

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

test("planning an exam", () => {
  const { startsAt, endsAt } = toTimes("2026-12-28", "23:30", 90);
  assert.equal(dayOf(startsAt), "2026-12-28");
  assert.equal(timeOf(startsAt), "23:30");
  assert.equal(new Date(endsAt) - new Date(startsAt), 90 * 60000); // also over midnight
  assert.equal(dayOptions("2026-12-28", new Date(2026, 11, 27))[1].label, "Mon, 28 Dec 2026");
  assert.ok(timeOptions("09:10").some((o) => o.value === "09:10"));
  assert.equal(timeOptions("09:00").length, 96);
  assert.equal(lengthOptions(100).length, 17);
  assert.equal(freeSeat({ a: "seat_1", b: "seat_3" }), "seat_2");
});

test("the numbers of the charts", () => {
  const exams = [
    { id: "e1", course: "Networks", title: "Midterm", status: "finished", startsAt: "2026-01-05T09:00:00.000Z" },
    { id: "e2", course: "Databases", title: "Final", status: "scheduled", startsAt: "2026-02-05T09:00:00.000Z" },
  ];
  const alerts = [
    { examId: "e1", type: "phone_detected", time: "2026-01-05T09:14:59.000Z" },
    { examId: "e1", type: "seat_left", time: "2026-01-05T09:15:00.000Z" },
  ];
  assert.deepEqual(alertsPerExam(exams, alerts), [{ label: "Networks, Midterm", phone: 1, seat: 1 }]);
  assert.deepEqual(alertsByMinute(exams, alerts).map((r) => [r.label, r.phone, r.seat]), [["0–15", 1, 0], ["15–30", 0, 1]]);
});
