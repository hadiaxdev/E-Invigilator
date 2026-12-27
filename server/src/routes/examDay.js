// What the invigilator does on the exam day with the mobile app:
// check faces at the door, start the exam, watch the hall, end the exam.
import { Router } from "express";
import { findExam } from "../lib/access.js";
import { ai } from "../lib/ai.js";
import { HttpError, id, number, text, yesNo } from "../lib/check.js";
import { entryView, examNames, examView, rowNames } from "../lib/views.js";
import { Entry, Exam, Student } from "../models/index.js";

const router = Router({ mergeParams: true }); // mergeParams: gives us :examId from app.js

// Every address in this file is about one exam, and only its invigilator (or an admin) may use it.
router.use(async (req, res, next) => {
  req.exam = await findExam(req.user, req.params.examId);
  next();
});

async function changeStatus(exam, from, changes, message) {
  const changed = await Exam.findOneAndUpdate(
    { _id: exam._id, status: from }, changes, { returnDocument: "after" },
  ).populate(examNames);
  if (!changed) throw new HttpError(409, message);
  return changed;
}

// ---------------- start and end ----------------

router.post("/start", async (req, res) => {
  const planned = req.exam.endsAt - req.exam.startsAt; // the exam keeps its length when it starts late
  const now = Date.now();
  const exam = await changeStatus(req.exam, "scheduled",
    { status: "running", startsAt: new Date(now), endsAt: new Date(now + planned) },
    "This exam has already started.");
  res.json(examView(exam));
});

// The exam ends even if the AI service has a problem. Then "warning" says so.
router.post("/end", async (req, res) => {
  const exam = await changeStatus(req.exam, "running",
    { status: "finished", endsAt: new Date() }, "This exam is not running.");
  let warning = null;
  try {
    if ((await ai.monitorStatus()).examId === exam.id) await ai.stopMonitor();
  } catch (error) {
    warning = `The camera may still be on. ${error.message}`;
  }
  res.json({ ...examView(exam), warning });
});

// ---------------- face check at the door ----------------

function doorIsOpen(exam) {
  if (exam.status === "finished") throw new HttpError(409, "This exam is already finished.");
}

function onTheList(exam, studentId) {
  if (!exam.students.some((s) => String(s.student) === id(studentId, "studentId"))) {
    throw new HttpError(400, "This student is not on the list of this exam.");
  }
  return studentId;
}

const answer = async (entry) => entryView(await entry.populate(rowNames));

router.post("/entries/check", async (req, res) => {
  doorIsOpen(req.exam);
  if (typeof req.body?.photo !== "string" || !req.body.photo) throw new HttpError(400, "A photo is needed.");
  const students = await Student.find({
    _id: { $in: req.exam.students.map((s) => s.student) }, faceRegistered: true,
  }).select("+embedding");
  if (students.length === 0) throw new HttpError(409, "No student of this exam has a registered face.");

  const { result, studentId, confidence } = await ai.verify(
    req.body.photo, students.map((s) => ({ studentId: s.id, embedding: s.embedding })),
  );
  const entry = await Entry.create({
    exam: req.exam._id, student: studentId, result, confidence, allowed: result === "AUTHORIZED",
  });
  res.status(201).json(await answer(entry));
});

// Without the AI: the invigilator looks at the student card and decides.
router.post("/entries", async (req, res) => {
  doorIsOpen(req.exam);
  const entry = await Entry.create({
    exam: req.exam._id, student: onTheList(req.exam, req.body?.studentId),
    result: "NO_FACE", manualOverride: true, allowed: yesNo(req.body.allowed, "allowed"),
  });
  res.status(201).json(await answer(entry));
});

// After an unsure check: the invigilator changes the result of that check.
router.patch("/entries/:entryId", async (req, res) => {
  doorIsOpen(req.exam);
  const allowed = yesNo(req.body?.allowed, "allowed");
  const entry = await Entry.findOne({ _id: id(req.params.entryId, "The entry"), exam: req.exam._id });
  if (!entry) throw new HttpError(404, "The entry was not found.");
  if (req.body.studentId) entry.student = onTheList(req.exam, req.body.studentId);
  if (allowed && !entry.student) throw new HttpError(400, "Choose the student first.");
  entry.set({ allowed, manualOverride: true });
  await entry.save();
  res.json(await answer(entry));
});

// ---------------- camera in the hall ----------------

// 0 = webcam, an address = phone camera, videos/... = a recorded file in the ai folder.
function readSource(source) {
  if (source === undefined) return 0;
  if (typeof source === "number") return number(source, "The camera", 0, 9);
  const address = text(source, "The camera");
  const isCamera = /^(https?|rtsp):\/\//i.test(address);
  const isVideo = /^videos\/[^\\:]+$/.test(address) && !address.includes("..");
  if (!isCamera && !isVideo) throw new HttpError(400, "The camera must be 0, a camera address or a file in videos/.");
  return address;
}

router.post("/monitor/start", async (req, res) => {
  if (req.exam.status !== "running") throw new HttpError(409, "Start the exam first.");
  const { source, emptySeconds, phoneNeeded } = req.body ?? {};
  const job = { examId: req.exam.id, source: readSource(source) };
  if (emptySeconds !== undefined) job.emptySeconds = number(emptySeconds, "emptySeconds", 1, 600);
  if (phoneNeeded !== undefined) job.phoneNeeded = number(phoneNeeded, "phoneNeeded", 1, 10);
  res.status(202).json(await ai.startMonitor(job));
});

// The AI service watches one hall at a time. Nobody may see or stop the camera of another exam.
async function myStatus(exam) {
  const status = await ai.monitorStatus();
  return status.examId === exam.id
    ? status
    : { state: "idle", examId: exam.id, error: null, fps: 0, alertCount: 0, seats: [] };
}

router.get("/monitor", async (req, res) => res.json(await myStatus(req.exam)));

router.post("/monitor/stop", async (req, res) => {
  const status = await myStatus(req.exam);
  res.json(status.state === "idle" ? status : await ai.stopMonitor());
});

router.get("/monitor/frame.jpg", async (req, res) => {
  if ((await myStatus(req.exam)).state !== "running") throw new HttpError(404, "There is no live picture now.");
  res.set("Cache-Control", "no-store").type("jpg").send(await ai.frame());
});

export default router;
