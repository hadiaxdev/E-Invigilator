// The counting behind the charts. Plain functions without React, so they are easy to test.

const countType = (alerts, type) => alerts.filter((a) => a.type === type).length;

function countBoth(alerts) {
  return {
    phone: countType(alerts, "phone_detected"),
    seat: countType(alerts, "seat_left"),
  };
}

// Chart 1: how many alerts each exam had. Exams that have not started are left out.
export function alertsPerExam(exams, alerts) {
  return exams
    .filter((exam) => exam.status !== "scheduled")
    .map((exam) => ({
      label: `${exam.course}, ${exam.title}`,
      ...countBoth(alerts.filter((a) => a.examId === exam.id)),
    }));
}

// Chart 2: phone alerts against seat alerts.
export function alertsByType(alerts) {
  const { phone, seat } = countBoth(alerts);
  return [
    { type: "phone_detected", label: "Phone in view", value: phone },
    { type: "seat_left", label: "Seat left", value: seat },
  ];
}

// Chart 3: in which part of the exam the alerts came. Counted from the start of each exam.
export function alertsByMinute(exams, alerts, step = 15) {
  const starts = new Map(exams.map((e) => [e.id, Date.parse(e.startsAt)]));
  const rows = alerts
    .filter((a) => starts.has(a.examId))
    .map((a) => ({
      ...a,
      slot: Math.max(0, Math.floor((Date.parse(a.time) - starts.get(a.examId)) / 60000 / step)),
    }));
  if (rows.length === 0) return [];
  const last = Math.max(...rows.map((r) => r.slot));
  return Array.from({ length: last + 1 }, (_, slot) => ({
    label: `${slot * step}–${(slot + 1) * step}`,
    ...countBoth(rows.filter((r) => r.slot === slot)),
  }));
}
