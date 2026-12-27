import assert from "node:assert/strict";
import { test } from "node:test";
import { alertsByMinute, alertsByType, alertsPerExam } from "../src/lib/stats.js";
import { dayRange, initials, seatLabel, timeLeft } from "../src/lib/format.js";

const exams = [
  { id: "e1", course: "Networks", title: "Midterm", status: "finished", startsAt: "2026-01-05T09:00:00.000Z" },
  { id: "e2", course: "Databases", title: "Final", status: "scheduled", startsAt: "2026-02-05T09:00:00.000Z" },
];
const alerts = [
  { examId: "e1", type: "phone_detected", time: "2026-01-05T09:14:59.000Z" },
  { examId: "e1", type: "seat_left", time: "2026-01-05T09:15:00.000Z" },
  { examId: "e1", type: "seat_left", time: "2026-01-05T09:50:00.000Z" },
];

test("alerts per exam leaves out exams that have not started", () => {
  assert.deepEqual(alertsPerExam(exams, alerts), [{ label: "Networks, Midterm", phone: 1, seat: 2 }]);
});

test("alerts by type counts phones and seats", () => {
  assert.deepEqual(alertsByType(alerts).map((r) => r.value), [1, 2]);
});

test("alerts by minute puts minute 15 in the second slot and keeps empty slots", () => {
  const rows = alertsByMinute(exams, alerts);
  assert.deepEqual(rows.map((r) => [r.label, r.phone, r.seat]), [
    ["0–15", 1, 0], ["15–30", 0, 1], ["30–45", 0, 0], ["45–60", 0, 1],
  ]);
  assert.deepEqual(alertsByMinute(exams, []), []);
});

test("small helpers", () => {
  assert.equal(seatLabel("seat_2"), "Seat 2");
  assert.equal(seatLabel("hall"), "Hall");
  assert.equal(initials("Demo Admin"), "DA");
  const now = Date.parse("2026-01-05T09:00:00.000Z");
  assert.equal(timeLeft("2026-01-05T10:15:00.000Z", now), "1 h 15 min");
  assert.equal(timeLeft("2026-01-05T09:30:00.000Z", now), "30 min");
  assert.equal(timeLeft("2026-01-05T09:00:00.000Z", now), "Time is over");
  const { from, to } = dayRange("2026-01-05");
  assert.equal(Date.parse(to) - Date.parse(from), 24 * 60 * 60 * 1000);
});
