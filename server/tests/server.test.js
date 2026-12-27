// Runs the real backend against a separate test database and a pretend AI service.
// Needs a running MongoDB:  npm.cmd test
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import mongoose from "mongoose";

const KEY = "test-ai-key";
const EMBEDDING = Array(128).fill(0.1);
const PHOTO = "AAAA";

// ---- pretend AI service: answers with whatever the test puts into "ai" ----
const ai = { requests: [], status: { state: "idle", examId: null } };
const aiServer = createServer(async (req, res) => {
  let raw = "";
  for await (const part of req) raw += part;
  const body = raw ? JSON.parse(raw) : null;
  ai.requests.push({ path: req.url, key: req.headers["x-api-key"], body });
  const send = (status, data) => {
    res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(data));
  };
  if (req.url === "/faces/embedding") {
    return ai.noFace ? send(422, { error: "No photo has exactly one clear face" })
      : send(200, { embedding: EMBEDDING, photosUsed: body.photos.length - 1, skipped: [{ photo: 1, facesFound: 0 }] });
  }
  if (req.url === "/faces/verify") return send(200, ai.verify);
  if (req.url === "/monitor/start") {
    ai.status = { state: "running", examId: body.examId };
    return send(202, ai.status);
  }
  if (req.url === "/monitor/stop") ai.status = { ...ai.status, state: "finished" };
  if (req.url === "/monitor/frame.jpg") return res.end("picture");
  send(200, ai.status);
});
const listen = (server) => new Promise((done) => server.listen(0, "127.0.0.1", () => done(server.address().port)));

process.env.AI_URL = `http://127.0.0.1:${await listen(aiServer)}`;
process.env.AI_API_KEY = KEY;
process.env.JWT_SECRET = "test-secret";
process.env.SMTP_HOST = "";
const TEST_DB = process.env.TEST_MONGODB_URI || "mongodb://127.0.0.1:27017/e_invigilator_test";

const { createApp } = await import("../src/app.js");
const { connect } = await import("../src/db.js");
const { hashPassword } = await import("../src/lib/auth.js");
const { deleteOldSnapshots } = await import("../src/lib/snapshots.js");
const { Alert, Student, User } = await import("../src/models/index.js");

const web = createServer(createApp());
let base;
let admin; // token
let inv1;
let inv2;
let inv1Id;
let students;

async function call(method, path, { token, body, key } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (key) headers["X-API-Key"] = key;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(base + path, { method, headers, body: body && JSON.stringify(body) });
  return { status: res.status, body: await res.json().catch(() => null) };
}
const login = (email, password = "password1") => call("POST", "/api/auth/login", { body: { email, password } });

const examBody = (more = {}) => ({
  course: "Networks", title: "Midterm", hall: "Hall A", invigilatorId: inv1Id,
  startsAt: "2026-12-28T04:00:00.000Z", endsAt: "2026-12-28T05:30:00.000Z",
  students: [{ studentId: students[0].id, seat: "seat_1" }, { studentId: students[1].id, seat: "seat_2" }],
  ...more,
});
async function newExam({ start = false, ...more } = {}) {
  const { status, body } = await call("POST", "/api/exams", { token: admin, body: examBody(more) });
  assert.equal(status, 201);
  if (start) assert.equal((await call("POST", `/api/exams/${body.id}/start`, { token: inv1 })).status, 200);
  return body;
}
let alertNo = 0;
const alertBody = (examId, more = {}) => ({
  alertId: `alert-${++alertNo}`, examId, type: "phone_detected", priority: "high", seat: "seat_2",
  confidence: 0.44, durationSec: 0, time: "2026-12-28T04:25:25.898Z", videoSec: null, snapshot: PHOTO, ...more,
});
const sendAlert = (body, key = KEY) => call("POST", "/api/alerts", { body, key });

before(async () => {
  await connect(TEST_DB);
  await mongoose.connection.dropDatabase();
  await connect(TEST_DB); // makes the indexes again
  base = `http://127.0.0.1:${await listen(web)}`;
  await User.create({ name: "Admin", email: "admin@example.com", role: "admin", passwordHash: await hashPassword("password1") });
  admin = (await login("admin@example.com")).body.token;
  for (const n of [1, 2]) {
    const made = await call("POST", "/api/users", {
      token: admin, body: { name: `Inv ${n}`, email: `inv${n}@example.com`, password: "password1", role: "admin" },
    });
    assert.equal(made.body.role, "invigilator"); // "role" in the body is ignored
    if (n === 1) inv1Id = made.body.id;
  }
  inv1 = (await login("inv1@example.com")).body.token;
  inv2 = (await login("INV2@example.com ")).body.token;
  students = [];
  for (const n of [1, 2, 3]) {
    students.push((await call("POST", "/api/students", {
      token: admin, body: { rollNo: `90${n}`, name: `Student ${n}`, section: "5E" },
    })).body);
  }
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  web.close();
  aiServer.close();
});

test("login: wrong password, unknown email and a query instead of text are refused", async () => {
  assert.equal((await login("admin@example.com", "wrong")).status, 401);
  assert.equal((await login("nobody@example.com")).status, 401);
  assert.equal((await login({ $gt: "" })).status, 400);
  assert.equal((await call("GET", "/api/auth/me")).status, 401);
  assert.equal((await call("GET", "/api/auth/me", { token: "abc" })).status, 401);
  const me = await call("GET", "/api/auth/me", { token: admin });
  assert.deepEqual(Object.keys(me.body).sort(), ["active", "email", "id", "name", "role"]);
});

test("accounts: switched off means out at once", async () => {
  const body = { name: "Temp", email: "temp@example.com", password: "password1" };
  const { body: user } = await call("POST", "/api/users", { token: admin, body });
  assert.equal((await call("POST", "/api/users", { token: admin, body })).status, 409);
  assert.equal((await call("POST", "/api/users", { token: admin, body: { ...body, email: "x@y.z", password: "short" } })).status, 400);
  const { token } = (await login("temp@example.com")).body;
  await call("PATCH", `/api/users/${user.id}`, { token: admin, body: { active: false } });
  assert.equal((await call("GET", "/api/exams", { token })).status, 401);
  assert.equal((await login("temp@example.com")).status, 403);
});

test("an invigilator cannot do the work of the admin", async () => {
  const exam = await newExam();
  for (const [method, path] of [
    ["GET", "/api/users"], ["POST", "/api/users"], ["PATCH", `/api/users/${inv1Id}`],
    ["POST", "/api/students"], ["PUT", `/api/students/${students[0].id}`],
    ["DELETE", `/api/students/${students[0].id}`], ["POST", `/api/students/${students[0].id}/face`],
    ["POST", "/api/exams"], ["PUT", `/api/exams/${exam.id}`], ["DELETE", `/api/exams/${exam.id}`],
  ]) {
    const body = method === "GET" || method === "DELETE" ? undefined : {};
    assert.equal((await call(method, path, { token: inv1, body })).status, 403, `${method} ${path}`);
  }
});

test("students: unique roll number, no delete while on an exam list", async () => {
  await newExam();
  const twice = await call("POST", "/api/students", { token: admin, body: { rollNo: " 901 ", name: "Copy", section: "" } });
  assert.equal(twice.status, 409);
  const change = (id, body) => call("PUT", `/api/students/${id}`, { token: admin, body });
  assert.equal((await change(students[2].id, { rollNo: "901", name: "X" })).status, 409);
  assert.equal((await change(students[2].id, { rollNo: "903", name: "New name" })).body.name, "New name");
  assert.equal((await change("wrong", { rollNo: "1", name: "X" })).status, 404);
  assert.equal((await call("DELETE", `/api/students/${students[0].id}`, { token: admin })).status, 409);
});

test("faces: consent is needed, only the numbers are saved and never sent out", async () => {
  const path = `/api/students/${students[0].id}/face`;
  assert.equal((await call("POST", path, { token: admin, body: { photos: [PHOTO] } })).status, 400);
  ai.noFace = true;
  assert.equal((await call("POST", path, { token: admin, body: { photos: [PHOTO], consent: true } })).status, 422);
  ai.noFace = false;
  const { body } = await call("POST", path, { token: admin, body: { photos: [PHOTO, PHOTO], consent: true } });
  assert.deepEqual(body, { faceRegistered: true, photosUsed: 1, skipped: 1 });
  assert.equal(ai.requests.at(-1).key, KEY);
  const saved = await Student.findById(students[0].id).select("+embedding").lean();
  assert.equal(saved.embedding.length, 128);
  assert.ok(!JSON.stringify(saved).includes(PHOTO));
  const list = await call("GET", "/api/students", { token: admin });
  assert.ok(!JSON.stringify(list.body).includes("embedding"));
});

test("exams: bad data is refused", async () => {
  const [a, b] = students;
  for (const wrong of [
    { course: " " }, { endsAt: "2026-12-28T03:00:00.000Z" }, { startsAt: "soon" },
    { invigilatorId: "x" }, { invigilatorId: a.id }, { students: "all" },
    { students: [{ studentId: a.id, seat: "seat_1" }, { studentId: b.id, seat: "seat_1" }] },
    { students: [{ studentId: a.id, seat: "" }, { studentId: a.id, seat: "" }] },
    { students: [{ studentId: inv1Id, seat: "" }] },
  ]) {
    const { status } = await call("POST", "/api/exams", { token: admin, body: examBody(wrong) });
    assert.equal(status, 400, JSON.stringify(wrong));
  }
});

test("exams: edit and delete only before the start, end stops the camera", async () => {
  const exam = await newExam();
  const path = `/api/exams/${exam.id}`;
  assert.equal(exam.invigilatorName, "Inv 1");
  assert.equal((await call("PUT", path, { token: admin, body: examBody({ hall: "Hall B" }) })).body.hall, "Hall B");
  assert.equal((await call("POST", `${path}/start`, { token: inv2 })).status, 404); // not their exam
  assert.equal((await call("POST", `${path}/monitor/start`, { token: inv1, body: {} })).status, 409);

  const { body: running } = await call("POST", `${path}/start`, { token: inv1 });
  assert.equal(running.status, "running");
  assert.ok(Math.abs(Date.parse(running.startsAt) - Date.now()) < 5000);
  assert.equal(Date.parse(running.endsAt) - Date.parse(running.startsAt), 90 * 60 * 1000);
  assert.equal((await call("POST", `${path}/start`, { token: inv1 })).status, 409);
  assert.equal((await call("PUT", path, { token: admin, body: examBody() })).status, 409);
  assert.equal((await call("DELETE", path, { token: admin })).status, 409);

  for (const source of ["C:\\secret.mp4", "videos/../../x", "file:///etc/passwd", 99, "/etc/passwd"]) {
    assert.equal((await call("POST", `${path}/monitor/start`, { token: inv1, body: { source } })).status, 400, source);
  }
  assert.equal((await call("POST", `${path}/monitor/start`, { token: inv1, body: { source: 0 } })).status, 202);
  assert.deepEqual(ai.requests.at(-1).body, { examId: exam.id, source: 0 });
  assert.equal((await call("GET", `${path}/monitor`, { token: inv1 })).body.state, "running");

  // another exam must not see or stop this camera
  const other = await newExam({ start: true });
  assert.equal((await call("GET", `/api/exams/${other.id}/monitor`, { token: inv1 })).body.state, "idle");
  assert.equal((await call("GET", `/api/exams/${other.id}/monitor/frame.jpg`, { token: inv1 })).status, 404);
  await call("POST", `/api/exams/${other.id}/end`, { token: inv1 });
  assert.equal(ai.status.state, "running");

  const { body: ended } = await call("POST", `${path}/end`, { token: inv1 });
  assert.equal(ended.status, "finished");
  assert.equal(ended.warning, null);
  assert.equal(ai.status.state, "finished");

  const free = await newExam();
  assert.equal((await call("DELETE", `/api/exams/${free.id}`, { token: admin })).status, 200);
});

test("entries: face check, override by the invigilator, and who may see them", async () => {
  const exam = await newExam();
  const path = `/api/exams/${exam.id}/entries`;
  ai.verify = { result: "AUTHORIZED", studentId: students[0].id, confidence: 0.66, distance: 0.34 };
  const good = await call("POST", `${path}/check`, { token: inv1, body: { photo: PHOTO } });
  assert.equal(good.status, 201);
  assert.equal(good.body.studentName, "Student 1");
  assert.equal(good.body.allowed, true);
  // only students of this exam with a registered face are compared
  assert.deepEqual(ai.requests.at(-1).body.students.map((s) => s.studentId), [students[0].id]);

  ai.verify = { result: "NOT_ON_LIST", studentId: null, confidence: 0.3, distance: 0.7 };
  const unsure = (await call("POST", `${path}/check`, { token: inv1, body: { photo: PHOTO } })).body;
  assert.equal(unsure.allowed, false);
  const change = (body, token = inv1) => call("PATCH", `${path}/${unsure.id}`, { token, body });
  assert.equal((await change({ allowed: true })).status, 400); // who is it?
  assert.equal((await change({ allowed: true, studentId: students[2].id })).status, 400); // not on the list
  assert.equal((await change({ allowed: true, studentId: students[1].id }, inv2)).status, 404);
  const changed = (await change({ allowed: true, studentId: students[1].id })).body;
  assert.deepEqual([changed.result, changed.manualOverride, changed.studentName], ["NOT_ON_LIST", true, "Student 2"]);

  assert.equal((await call("POST", path, { token: inv1, body: { studentId: students[1].id, allowed: true } })).status, 201);

  const list = (query, token) => call("GET", `/api/entries?examId=${exam.id}${query}`, { token });
  assert.equal((await list("", admin)).body.length, 3);
  assert.equal((await list("", inv2)).body.length, 0);
  assert.equal((await list(`&studentId=${students[0].id}`, inv1)).body.length, 1);
  assert.equal((await list("&from=2999-01-01T00:00:00.000Z", inv1)).body.length, 0);
  assert.equal((await list("&from=tomorrow", inv1)).status, 400);
  assert.equal((await call("DELETE", `/api/exams/${exam.id}`, { token: admin })).status, 409);
});

test("alerts from the AI: key, unknown exam, the same alert twice", async () => {
  const exam = await newExam();
  assert.equal((await sendAlert(alertBody(exam.id), "wrong")).status, 401);
  assert.equal((await call("POST", "/api/alerts", { token: admin, body: alertBody(exam.id) })).status, 401);
  assert.equal((await sendAlert(alertBody(exam.id))).status, 409); // not started
  assert.equal((await sendAlert(alertBody("x"))).status, 400);
  assert.equal((await sendAlert(alertBody(students[0].id))).status, 422);
  await call("POST", `/api/exams/${exam.id}/start`, { token: inv1 });
  assert.equal((await sendAlert(alertBody(exam.id, { type: "cheating" }))).status, 400);
  const alert = alertBody(exam.id);
  assert.equal((await sendAlert(alert)).status, 201);
  assert.equal((await sendAlert(alert)).status, 200);
  assert.equal(await Alert.countDocuments({ alertId: alert.alertId }), 1);
});

test("alerts: list, filters, review, and the snapshot is deleted later", async () => {
  const exam = await newExam({ start: true });
  const phone = alertBody(exam.id);
  const seat = alertBody(exam.id, { type: "seat_left", seat: "hall", time: "2026-12-28T05:00:00.000Z" });
  await sendAlert(phone);
  await sendAlert(seat);

  const list = async (query = "", token = inv1) =>
    (await call("GET", `/api/alerts?examId=${exam.id}${query}`, { token })).body.map((a) => a.alertId);
  assert.deepEqual(await list(), [seat.alertId, phone.alertId]); // newest first
  assert.deepEqual(await list("", inv2), []);
  assert.deepEqual(await list("&type=phone_detected"), [phone.alertId]);
  assert.deepEqual(await list("&from=2026-12-28T05:00:00.000Z"), [seat.alertId]); // "from" is included
  assert.deepEqual(await list("&to=2026-12-28T05:00:00.000Z"), [phone.alertId]); // "to" is not
  assert.deepEqual(await list(`&studentId=${students[1].id}`), [phone.alertId]);

  const path = `/api/alerts/${phone.alertId}`;
  assert.equal((await call("GET", path, { token: inv2 })).status, 404);
  const one = (await call("GET", path, { token: inv1 })).body;
  assert.equal(one.snapshot, `data:image/jpeg;base64,${PHOTO}`);
  assert.equal(one.studentName, "Student 2"); // found by the seat
  assert.equal(one.examName, "Networks, Midterm");

  const review = (body, token = inv1) => call("PATCH", path, { token, body });
  assert.equal((await review({ status: "guilty", note: "" })).status, 400);
  assert.equal((await review({ status: "ignored", note: "" }, inv2)).status, 404);
  const done = (await review({ status: "follow_up", note: " look again " })).body;
  assert.deepEqual([done.status, done.note, Boolean(done.reviewedAt)], ["follow_up", "look again", true]);
  assert.ok(!("snapshot" in done));
  assert.deepEqual(await list("&status=new"), [seat.alertId]);
  assert.equal((await review({ status: "new", note: "" })).body.reviewedAt, null);

  assert.equal(await deleteOldSnapshots(), 0);
  await deleteOldSnapshots(Date.now() + 31 * 24 * 60 * 60 * 1000);
  assert.equal((await call("GET", path, { token: inv1 })).body.snapshot, null);
});

test("without the AI service the exam still ends, with a warning", async () => {
  const exam = await newExam({ start: true });
  aiServer.closeAllConnections();
  await new Promise((done) => aiServer.close(done));
  const check = await call("POST", `/api/exams/${exam.id}/entries/check`, { token: inv1, body: { photo: PHOTO } });
  assert.equal(check.status, 503);
  const { body } = await call("POST", `/api/exams/${exam.id}/end`, { token: inv1 });
  assert.equal(body.status, "finished");
  assert.match(body.warning, /camera may still be on/);
});

test("too many wrong logins are stopped", async () => {
  const answers = await Promise.all(Array.from({ length: 21 }, () => login("admin@example.com", "wrong")));
  assert.ok(answers.some((a) => a.status === 429));
});
