// Made-up data for the demo. No real person is in this file.
// The dates are counted from "now", so fresh sample data always has one running exam.
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

const NAMES = [
  "Student One", "Student Two", "Student Three", "Student Four", "Student Five",
  "Student Six", "Student Seven", "Student Eight", "Student Nine", "Student Ten",
];

export function makeSampleData(now = Date.now()) {
  const at = (ms) => new Date(ms).toISOString();

  const users = [
    { id: "u1", name: "Demo Admin", email: "admin@example.com", role: "admin", active: true },
    { id: "u2", name: "Demo Invigilator", email: "invigilator@example.com", role: "invigilator", active: true },
    { id: "u3", name: "Second Invigilator", email: "invigilator2@example.com", role: "invigilator", active: true },
  ];

  const students = NAMES.map((name, i) => ({
    id: `s${i + 1}`,
    rollNo: String(901 + i),
    name,
    section: i < 6 ? "5E" : "5F",
    faceRegistered: i !== 9,
  }));

  // A full hour on another day, for example dayAt(2, 9) is 9 o'clock in 2 days.
  const dayAt = (days, hour) => new Date(now + days * DAY).setHours(hour, 0, 0, 0);

  // [id, course, title, hall, invigilator, start, minutes, status, number of students]
  const exams = [
    ["e1", "Operating Systems", "Quiz 2", "Hall A", "u2", dayAt(-6, 9), 60, "finished", 6],
    ["e2", "Database Systems", "Midterm", "Hall B", "u3", dayAt(-3, 11), 90, "finished", 8],
    ["e3", "Computer Networks", "Midterm", "Hall A", "u2", dayAt(-1, 9), 90, "finished", 6],
    ["e4", "Advance Computer Programming", "Final", "Hall A", "u2", now - 45 * MINUTE, 120, "running", 6],
    ["e5", "Software Engineering", "Final", "Hall C", "u3", dayAt(2, 9), 120, "scheduled", 8],
  ].map(([id, course, title, hall, invigilatorId, start, minutes, status, count]) => ({
    id, course, title, hall, invigilatorId, status,
    startsAt: at(start),
    endsAt: at(start + minutes * MINUTE),
    students: students.slice(0, count).map((s, i) => ({ studentId: s.id, seat: `seat_${i + 1}` })),
  }));

  // One entry record per student, a few minutes before the start.
  const entries = [];
  for (const exam of exams.filter((e) => e.status !== "scheduled")) {
    const start = Date.parse(exam.startsAt);
    exam.students.forEach(({ studentId }, i) => {
      const manual = i === 4;
      entries.push({
        id: `${exam.id}-n${i + 1}`,
        examId: exam.id,
        studentId,
        result: manual ? "NO_FACE" : "AUTHORIZED",
        confidence: manual ? null : 0.61 + ((i * 7) % 20) / 100,
        manualOverride: manual,
        allowed: true,
        time: at(start - (12 - i) * MINUTE),
      });
    });
    entries.push({
      id: `${exam.id}-x`, examId: exam.id, studentId: null, result: "NOT_ON_LIST",
      confidence: null, manualOverride: false, allowed: false, time: at(start - 4 * MINUTE),
    });
  }

  // [exam, minutes after the start, type, seat number (0 = hall), confidence, seconds empty, status]
  const alerts = [
    ["e1", 14, "seat_left", 2, 1, 26, "ignored"],
    ["e1", 38, "phone_detected", 5, 0.48, 0, "ignored"],
    ["e1", 51, "seat_left", 3, 1, 34, "ignored"],
    ["e2", 9, "seat_left", 7, 1, 22, "ignored"],
    ["e2", 27, "phone_detected", 4, 0.71, 0, "follow_up"],
    ["e2", 33, "phone_detected", 4, 0.66, 0, "follow_up"],
    ["e2", 48, "seat_left", 1, 1, 41, "ignored"],
    ["e2", 63, "seat_left", 6, 1, 29, "ignored"],
    ["e2", 81, "seat_left", 8, 1, 55, "ignored"],
    ["e3", 22, "phone_detected", 2, 0.59, 0, "follow_up"],
    ["e3", 46, "seat_left", 5, 1, 31, "ignored"],
    ["e3", 74, "seat_left", 1, 1, 24, "new"],
    ["e3", 83, "phone_detected", 0, 0.42, 0, "new"],
    ["e4", 11, "seat_left", 4, 1, 23, "ignored"],
    ["e4", 29, "phone_detected", 3, 0.64, 0, "new"],
    ["e4", 37, "seat_left", 6, 1, 28, "new"],
    ["e4", 42, "phone_detected", 1, 0.53, 0, "new"],
  ].map(([examId, minute, type, seatNo, confidence, durationSec, status], i) => {
    const exam = exams.find((e) => e.id === examId);
    const seat = seatNo ? `seat_${seatNo}` : "hall";
    const time = Date.parse(exam.startsAt) + minute * MINUTE;
    return makeAlert({
      alertId: `a${i + 1}`, exam, type, seat, confidence, durationSec, status, time: at(time),
      reviewedAt: status === "new" ? null : at(time + 3 * MINUTE),
    });
  });

  return { users, students, exams, entries, alerts };
}

export function makeAlert({ alertId, exam, type, seat, confidence, durationSec, time, status = "new", reviewedAt = null }) {
  return {
    alertId,
    examId: exam.id,
    type,
    priority: type === "phone_detected" ? "high" : "soft",
    seat,
    studentId: exam.students.find((s) => s.seat === seat)?.studentId ?? null,
    confidence,
    durationSec,
    time,
    videoSec: null,
    status,
    note: "",
    reviewedAt,
  };
}

// A drawing instead of a camera picture, so that no real face is ever in the demo.
export function sampleSnapshot(alert) {
  const person = alert.type === "seat_left" ? "" :
    `<circle cx="160" cy="78" r="24" fill="#5f7f74"/><path d="M116 150q0-44 44-44t44 44z" fill="#5f7f74"/>`;
  const mark = alert.type === "phone_detected"
    ? `<rect x="206" y="128" width="14" height="24" rx="3" fill="#26332f"/><rect x="196" y="119" width="34" height="42" fill="none" stroke="#a23e18" stroke-width="3"/>`
    : `<rect x="96" y="40" width="128" height="150" fill="none" stroke="#d99a2b" stroke-width="3" stroke-dasharray="8 5"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220"><rect width="320" height="220" fill="#ece8e1"/><rect x="126" y="96" width="68" height="70" rx="8" fill="#d6d0c6"/>${person}<rect x="70" y="150" width="180" height="14" fill="#a98f6b"/><rect x="82" y="164" width="8" height="44" fill="#8b7455"/><rect x="230" y="164" width="8" height="44" fill="#8b7455"/><rect x="136" y="142" width="46" height="8" fill="#fff"/>${mark}<text x="10" y="18" font-family="sans-serif" font-size="11" fill="#43534c">Sample drawing, not a camera picture</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
