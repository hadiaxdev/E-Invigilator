// Words, dates and small calculations that several screens share.
// The words are the same as in the web dashboard.

export const ALERT_TYPES = { phone_detected: "Phone in view", seat_left: "Seat left" };

export const ALERT_STATUS = {
  new: "To review",
  ignored: "Dismissed",
  follow_up: "Needs follow-up",
};

export const EXAM_STATUS = { scheduled: "Scheduled", running: "Running", finished: "Finished" };

export const ENTRY_RESULTS = {
  AUTHORIZED: "Authorized",
  NOT_ON_LIST: "Not on the list",
  NO_FACE: "Face not detected",
};

// "seat_2" -> "Seat 2", "hall" -> "Hall"
export const seatLabel = (seat) =>
  seat ? (seat[0].toUpperCase() + seat.slice(1)).replace("_", " ") : "No seat";

const two = (n) => String(n).padStart(2, "0");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatDate(iso) {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatTime(iso) {
  const d = new Date(iso);
  return `${two(d.getHours())}:${two(d.getMinutes())}`;
}

export const percent = (value) => (value == null ? "–" : `${Math.round(value * 100)}%`);

export const examLabel = (exam) => `${exam.course}, ${exam.title}`;

export const countStudents = (exam) => `${exam.students.length} ${exam.students.length === 1 ? "student" : "students"}`;

// 3725000 -> "1:02:05"
export function clock(milliseconds) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  return `${Math.floor(seconds / 3600)}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
}

// 5400000 -> "1 h 30 min"
export function duration(milliseconds) {
  const minutes = Math.max(0, Math.round(milliseconds / 60000));
  const hours = Math.floor(minutes / 60);
  if (!hours) return `${minutes} min`;
  return minutes % 60 ? `${hours} h ${minutes % 60} min` : `${hours} h`;
}

// Seat alerts come from a time rule, so they have seconds and no confidence.
export const alertDetail = (alert) =>
  alert.type === "seat_left"
    ? `Empty for ${Math.round(alert.durationSec)} seconds`
    : `${percent(alert.confidence)} confidence`;

// The newest decision for every student: { studentId: entry }. The backend sends the newest entry first.
export function lastEntries(entries) {
  const last = {};
  for (const entry of entries) {
    if (entry.studentId && !last[entry.studentId]) last[entry.studentId] = entry;
  }
  return last;
}
