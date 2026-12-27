// The lists of days, times and lengths for planning an exam. Everything is in the time of the phone.
import { duration, formatDate } from "./format.js";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const two = (n) => String(n).padStart(2, "0");
const numbers = (count, step) => Array.from({ length: count }, (_, i) => i * step);

// The names must be the same as the seat zones of the AI service (seat_1, seat_2, ...).
export const SEATS = numbers(12, 1).map((i) => `seat_${i + 1}`);

export const dayOf = (iso) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};
export const timeOf = (iso) => {
  const d = new Date(iso);
  return `${two(d.getHours())}:${two(d.getMinutes())}`;
};
export const dayLabel = (day) => `${DAYS[new Date(`${day}T12:00`).getDay()]}, ${formatDate(`${day}T12:00`)}`;

const asOptions = (values, label = (value) => value) => values.map((value) => ({ value, label: label(value) }));
// Keeps a value from the dashboard that is not in our list, for example 09:10.
const withValue = (values, value) => (values.includes(value) ? values : [...values, value].sort());

export function dayOptions(chosen, today = new Date()) {
  const days = numbers(90, 1).map((n) => dayOf(new Date(today.getFullYear(), today.getMonth(), today.getDate() + n)));
  return asOptions(withValue(days, chosen), dayLabel);
}
export const timeOptions = (chosen) =>
  asOptions(withValue(numbers(96, 15).map((m) => `${two(Math.floor(m / 60))}:${two(m % 60)}`), chosen));

export function lengthOptions(chosen) {
  const minutes = numbers(17, 15).slice(1);
  const all = minutes.includes(chosen) ? minutes : [...minutes, chosen].sort((a, b) => a - b);
  return all.map((m) => ({ value: String(m), label: duration(m * 60000) }));
}

// "2026-12-28", "09:00", 90 -> start and end in UTC for the backend
export function toTimes(day, time, minutes) {
  const start = new Date(`${day}T${time}`);
  return { startsAt: start.toISOString(), endsAt: new Date(start.getTime() + minutes * 60000).toISOString() };
}

// The first seat that nobody has yet. seats: { studentId: "seat_1" }
export const freeSeat = (seats) => SEATS.find((seat) => !Object.values(seats).includes(seat)) ?? "";
