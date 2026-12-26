// A pretend backend. It has the same functions as realApi.js and follows the same rules
// (roles, unique roll numbers, ...), but it works on sample data inside the browser.
import { getToken } from "./session.js";
import { makeAlert, makeSampleData, sampleSnapshot } from "./sampleData.js";

export const DEMO_PASSWORD = "demo1234";
const KEY = "e-invigilator-sample-data-v1";

let db = load();

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved?.alerts) return saved;
  } catch {
    // Nothing usable was saved: start with fresh sample data.
  }
  return makeSampleData();
}

function save() {
  localStorage.setItem(KEY, JSON.stringify(db));
}

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

// Copies the answer, so a screen can never change the "database" by accident,
// and waits a moment, like a real server.
async function answer(value) {
  await new Promise((done) => setTimeout(done, 120));
  return structuredClone(value);
}

function currentUser() {
  const user = db.users.find((u) => `sample-${u.id}` === getToken() && u.active);
  return user || fail(401, "Please log in again.");
}

function adminOnly() {
  if (currentUser().role !== "admin") fail(403, "Only an admin can do this.");
}

function find(list, id, name) {
  return list.find((item) => item.id === id) || fail(404, `${name} was not found.`);
}

// An admin sees every exam, an invigilator only their own.
function visibleExams() {
  const user = currentUser();
  return db.exams.filter((e) => user.role === "admin" || e.invigilatorId === user.id);
}

const examName = (id) => {
  const exam = db.exams.find((e) => e.id === id);
  return exam ? `${exam.course}, ${exam.title}` : "";
};
const studentName = (id) => db.students.find((s) => s.id === id)?.name ?? null;

const withNames = (row) => ({
  ...row,
  examName: examName(row.examId),
  studentName: studentName(row.studentId),
});

const examView = (exam) => ({
  ...exam,
  invigilatorName: db.users.find((u) => u.id === exam.invigilatorId)?.name ?? "",
});

function applyFilters(rows, { examId, studentId, type, status, from, to } = {}) {
  const allowed = new Set(visibleExams().map((e) => e.id));
  return rows
    .filter((r) => allowed.has(r.examId))
    .filter((r) => !examId || r.examId === examId)
    .filter((r) => !studentId || r.studentId === studentId)
    .filter((r) => !type || r.type === type)
    .filter((r) => !status || r.status === status)
    .filter((r) => !from || r.time >= from)
    .filter((r) => !to || r.time < to)
    .sort((a, b) => b.time.localeCompare(a.time))
    .map(withNames);
}

function cleanStudent(data, ownId) {
  const student = {
    rollNo: data.rollNo.trim(), name: data.name.trim(), section: data.section.trim(),
  };
  if (!student.rollNo || !student.name) fail(400, "Roll number and name are needed.");
  if (db.students.some((s) => s.rollNo === student.rollNo && s.id !== ownId)) {
    fail(409, `Roll number ${student.rollNo} is already registered.`);
  }
  return student;
}

function cleanExam(data) {
  const { course, title, hall, invigilatorId, startsAt, endsAt, students } = data;
  if (!course.trim() || !title.trim() || !hall.trim()) fail(400, "Course, title and hall are needed.");
  if (!(Date.parse(endsAt) > Date.parse(startsAt))) fail(400, "The end must be after the start.");
  find(db.users, invigilatorId, "The invigilator");
  const seats = students.map((s) => s.seat).filter(Boolean);
  if (new Set(seats).size !== seats.length) fail(400, "Two students have the same seat.");
  return {
    course: course.trim(), title: title.trim(), hall: hall.trim(),
    invigilatorId, startsAt, endsAt, students,
  };
}

function scheduledExam(id) {
  const exam = find(db.exams, id, "The exam");
  if (exam.status !== "scheduled") fail(409, "Only an exam that has not started can be changed.");
  return exam;
}

export const mockApi = {
  async login(email, password) {
    const user = db.users.find((u) => u.email === email.trim().toLowerCase());
    if (!user || password !== DEMO_PASSWORD) fail(401, "Email or password is wrong.");
    if (!user.active) fail(403, "This account is switched off. Ask the admin.");
    return answer({ token: `sample-${user.id}`, user });
  },
  async me() {
    return answer(currentUser());
  },

  async listUsers() {
    adminOnly();
    return answer(db.users);
  },
  async createUser({ name, email }) {
    adminOnly();
    const user = {
      id: crypto.randomUUID(), name: name.trim(), email: email.trim().toLowerCase(),
      role: "invigilator", active: true,
    };
    if (!user.name || !user.email) fail(400, "Name and email are needed.");
    if (db.users.some((u) => u.email === user.email)) fail(409, "This email already has an account.");
    db.users.push(user);
    save();
    return answer(user);
  },
  async updateUser(id, { active }) {
    adminOnly();
    const user = find(db.users, id, "The account");
    if (user.role === "admin") fail(409, "An admin account cannot be switched off here.");
    user.active = active;
    save();
    return answer(user);
  },

  async listStudents() {
    const user = currentUser();
    if (user.role === "admin") return answer(db.students);
    const ids = new Set(visibleExams().flatMap((e) => e.students.map((s) => s.studentId)));
    return answer(db.students.filter((s) => ids.has(s.id)));
  },
  async createStudent(data) {
    adminOnly();
    const student = { id: crypto.randomUUID(), ...cleanStudent(data), faceRegistered: false };
    db.students.push(student);
    save();
    return answer(student);
  },
  async updateStudent(id, data) {
    adminOnly();
    const student = find(db.students, id, "The student");
    Object.assign(student, cleanStudent(data, id));
    save();
    return answer(student);
  },
  async deleteStudent(id) {
    adminOnly();
    find(db.students, id, "The student");
    if (db.exams.some((e) => e.students.some((s) => s.studentId === id))) {
      fail(409, "This student is on the list of an exam and cannot be deleted.");
    }
    db.students = db.students.filter((s) => s.id !== id);
    save();
    return answer({ ok: true });
  },
  // The sample version only counts the photos. It does not keep them or check for a face.
  async registerFace(id, photos) {
    adminOnly();
    const student = find(db.students, id, "The student");
    student.faceRegistered = true;
    save();
    return answer({ faceRegistered: true, photosUsed: photos.length, skipped: 0 });
  },

  async listExams() {
    return answer(visibleExams().map(examView).sort((a, b) => b.startsAt.localeCompare(a.startsAt)));
  },
  async createExam(data) {
    adminOnly();
    const exam = { id: crypto.randomUUID(), ...cleanExam(data), status: "scheduled" };
    db.exams.push(exam);
    save();
    return answer(examView(exam));
  },
  async updateExam(id, data) {
    adminOnly();
    const exam = scheduledExam(id);
    Object.assign(exam, cleanExam(data));
    save();
    return answer(examView(exam));
  },
  async deleteExam(id) {
    adminOnly();
    scheduledExam(id);
    db.exams = db.exams.filter((e) => e.id !== id);
    save();
    return answer({ ok: true });
  },

  async listEntries(filters) {
    return answer(applyFilters(db.entries, filters));
  },

  async listAlerts(filters) {
    return answer(applyFilters(db.alerts, filters));
  },
  async getAlert(alertId) {
    const alert = applyFilters(db.alerts).find((a) => a.alertId === alertId);
    if (!alert) fail(404, "The alert was not found.");
    return answer({ ...alert, snapshot: sampleSnapshot(alert) });
  },
  async reviewAlert(alertId, { status, note }) {
    if (!applyFilters(db.alerts).some((a) => a.alertId === alertId)) fail(404, "The alert was not found.");
    if (!["new", "ignored", "follow_up"].includes(status)) fail(400, "Unknown status.");
    const alert = db.alerts.find((a) => a.alertId === alertId);
    alert.status = status;
    alert.note = note.trim();
    alert.reviewedAt = status === "new" ? null : new Date().toISOString();
    save();
    return answer(withNames(alert));
  },
};

// ---- Only for the demo. The real backend has nothing like this. ----

// Pretends that the AI service saw a phone just now.
export function sendTestAlert() {
  const exam = visibleExams().find((e) => e.status === "running");
  if (!exam) fail(409, "No sample exam is running. Reset the sample data first.");
  const seat = exam.students[Math.floor(Math.random() * exam.students.length)].seat;
  db.alerts.push(makeAlert({
    alertId: crypto.randomUUID(), exam, type: "phone_detected", seat,
    confidence: 0.5 + Math.floor(Math.random() * 30) / 100, durationSec: 0,
    time: new Date().toISOString(),
  }));
  save();
}

export function resetSampleData() {
  db = makeSampleData();
  save();
}
