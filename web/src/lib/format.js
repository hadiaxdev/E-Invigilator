// Words and dates that several screens share.

export const ALERT_TYPES = {
  phone_detected: "Phone in view",
  seat_left: "Seat left",
};

export const ALERT_STATUS = {
  new: "To review",
  ignored: "Reviewed, ignore",
  follow_up: "Needs follow-up",
};

export const EXAM_STATUS = {
  scheduled: "Scheduled",
  running: "Running",
  finished: "Finished",
};

export const ENTRY_RESULTS = {
  AUTHORIZED: "Authorized",
  NOT_ON_LIST: "Not on the list",
  NO_FACE: "Face not detected",
};

// "seat_2" -> "Seat 2", "hall" -> "Hall"
export const seatLabel = (seat) =>
  seat ? (seat[0].toUpperCase() + seat.slice(1)).replace("_", " ") : "No seat";

export const formatDate = (iso) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export const formatTime = (iso) =>
  new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

export const percent = (value) => (value == null ? "–" : `${Math.round(value * 100)}%`);

export const examLabel = (exam) => `${exam.course}, ${exam.title}`;

// What the confidence of an alert means, in plain words.
export const alertDetail = (alert) =>
  alert.type === "seat_left"
    ? `Seat empty for ${Math.round(alert.durationSec)} seconds`
    : `Phone, ${percent(alert.confidence)} confidence`;

// How long a running exam still has. "now" is a time in milliseconds.
export function timeLeft(endsAt, now) {
  const minutes = Math.ceil((Date.parse(endsAt) - now) / 60000);
  if (minutes <= 0) return "Time is over";
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
}

// "Demo Admin" -> "DA"
export const initials = (name) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0].toUpperCase()).join("");

// A date field gives "2026-12-26" in local time. The API wants the start and end of that day in UTC.
export function dayRange(day) {
  if (!day) return {};
  const from = new Date(`${day}T00:00`);
  const to = new Date(from);
  to.setDate(to.getDate() + 1);
  return { from: from.toISOString(), to: to.toISOString() };
}

// ISO time -> values for <input type="date"> and <input type="time">, in local time.
export function toInputs(iso) {
  const d = new Date(iso);
  const two = (n) => String(n).padStart(2, "0");
  return {
    day: `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`,
    time: `${two(d.getHours())}:${two(d.getMinutes())}`,
  };
}
