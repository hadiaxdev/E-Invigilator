import { Router } from "express";
import { examsOf } from "../lib/access.js";
import { ai } from "../lib/ai.js";
import { adminOnly } from "../lib/auth.js";
import { HttpError, found, pathId, text, unique } from "../lib/check.js";
import { studentView } from "../lib/views.js";
import { Exam, Student } from "../models/index.js";

const router = Router();

// An invigilator sees only the students of their own exams.
router.get("/", async (req, res) => {
  const filter = req.user.role === "admin"
    ? {}
    : { _id: { $in: await Exam.distinct("students.student", examsOf(req.user)) } };
  const students = await Student.find(filter).sort("rollNo").collation({ locale: "en", numericOrdering: true });
  res.json(students.map(studentView));
});

const readStudent = (body) => ({
  rollNo: text(body?.rollNo, "Roll number", { max: 50 }),
  name: text(body.name, "Name"),
  section: text(body.section, "Section", { max: 50, optional: true }),
});
const taken = (student) => `Roll number ${student.rollNo} is already registered.`;

router.post("/", adminOnly, async (req, res) => {
  const data = readStudent(req.body);
  const student = await unique(Student.create(data), taken(data));
  res.status(201).json(studentView(student));
});

router.put("/:id", adminOnly, async (req, res) => {
  const data = readStudent(req.body);
  const change = Student.findByIdAndUpdate(pathId(req.params.id, "The student"), data, { returnDocument: "after" });
  res.json(studentView(found(await unique(change, taken(data)), "The student")));
});

router.delete("/:id", adminOnly, async (req, res) => {
  const student = found(await Student.findById(pathId(req.params.id, "The student")), "The student");
  if (await Exam.exists({ "students.student": student._id })) {
    throw new HttpError(409, "This student is on the list of an exam and cannot be deleted.");
  }
  await student.deleteOne();
  res.json({ ok: true });
});

// Photos -> AI service -> 128 numbers. Only the numbers are saved, the photos are forgotten.
router.post("/:id/face", adminOnly, async (req, res) => {
  const { photos, consent } = req.body ?? {};
  if (consent !== true) throw new HttpError(400, "The student must agree first.");
  if (!Array.isArray(photos) || photos.length < 1 || photos.length > 10) {
    throw new HttpError(400, "Send 1 to 10 photos.");
  }
  const student = found(await Student.findById(pathId(req.params.id, "The student")), "The student");
  const { embedding, photosUsed, skipped } = await ai.embedding(photos);
  student.set({ embedding, faceRegistered: true, consentAt: new Date() });
  await student.save();
  res.json({ faceRegistered: true, photosUsed, skipped: skipped.length });
});

export default router;
