// What the dashboard and the app get to see. Password hashes and embeddings are never in here.

export const userView = (user) => ({
  id: user.id, name: user.name, email: user.email, role: user.role, active: user.active,
});

export const studentView = (student) => ({
  id: student.id, rollNo: student.rollNo, name: student.name, section: student.section,
  faceRegistered: student.faceRegistered,
});

export const examNames = { path: "invigilator", select: "name" };

export const examView = (exam) => ({
  id: exam.id, course: exam.course, title: exam.title, hall: exam.hall,
  invigilatorId: exam.invigilator?.id ?? null,
  invigilatorName: exam.invigilator?.name ?? "",
  startsAt: exam.startsAt, endsAt: exam.endsAt, status: exam.status,
  students: exam.students.map((s) => ({ studentId: String(s.student), seat: s.seat })),
});

// Entries and alerts are loaded with .populate(rowNames), then the names are here.
export const rowNames = [{ path: "exam", select: "course title" }, { path: "student", select: "name" }];

const names = (row) => ({
  examId: row.exam?.id ?? null,
  examName: row.exam ? `${row.exam.course}, ${row.exam.title}` : "",
  studentId: row.student?.id ?? null,
  studentName: row.student?.name ?? null,
});

export const entryView = (entry) => ({
  id: entry.id, ...names(entry),
  result: entry.result, confidence: entry.confidence,
  manualOverride: entry.manualOverride, allowed: entry.allowed, time: entry.time,
});

export const alertView = (alert) => ({
  alertId: alert.alertId, ...names(alert),
  type: alert.type, priority: alert.priority, seat: alert.seat,
  confidence: alert.confidence, durationSec: alert.durationSec,
  time: alert.time, videoSec: alert.videoSec,
  status: alert.status, note: alert.note, reviewedAt: alert.reviewedAt,
});
