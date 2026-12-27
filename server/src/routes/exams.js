// The admin plans exams. Starting and ending an exam is in examDay.js.
import { Router } from "express";
import { examsOf } from "../lib/access.js";
import { adminOnly } from "../lib/auth.js";
import { HttpError, date, found, id, pathId, text } from "../lib/check.js";
import { examNames, examView } from "../lib/views.js";
import { Entry, Exam, Student, User } from "../models/index.js";

const router = Router();

router.get("/", async (req, res) => {
  const exams = await Exam.find(examsOf(req.user)).sort("-startsAt").populate(examNames);
  res.json(exams.map(examView));
});

async function readExam(body) {
  const exam = {
    course: text(body?.course, "Course"),
    title: text(body.title, "Title"),
    hall: text(body.hall, "Hall"),
    invigilator: id(body.invigilatorId, "The invigilator"),
    startsAt: date(body.startsAt, "The start"),
    endsAt: date(body.endsAt, "The end"),
  };
  if (exam.endsAt <= exam.startsAt) throw new HttpError(400, "The end must be after the start.");
  if (!(await User.exists({ _id: exam.invigilator, role: "invigilator" }))) {
    throw new HttpError(400, "This invigilator does not exist.");
  }

  if (!Array.isArray(body.students)) throw new HttpError(400, "The list of students is needed.");
  exam.students = body.students.map((s) => ({
    student: id(s?.studentId, "studentId"),
    seat: text(s.seat, "Seat", { max: 50, optional: true }),
  }));
  const ids = exam.students.map((s) => s.student);
  const seats = exam.students.map((s) => s.seat).filter(Boolean);
  if (new Set(ids).size !== ids.length) throw new HttpError(400, "A student is on the list twice.");
  if (new Set(seats).size !== seats.length) throw new HttpError(400, "Two students have the same seat.");
  if ((await Student.countDocuments({ _id: { $in: ids } })) !== ids.length) {
    throw new HttpError(400, "A student on the list does not exist.");
  }
  return exam;
}

router.post("/", adminOnly, async (req, res) => {
  const exam = await Exam.create(await readExam(req.body));
  res.status(201).json(examView(await exam.populate(examNames)));
});

const TOO_LATE = "Only an exam that has not started can be changed.";

router.put("/:id", adminOnly, async (req, res) => {
  const examId = pathId(req.params.id, "The exam");
  found(await Exam.exists({ _id: examId }), "The exam");
  // The status is part of the search, so an exam that starts at this moment is not changed.
  const exam = await Exam.findOneAndUpdate(
    { _id: examId, status: "scheduled" }, await readExam(req.body), { returnDocument: "after" },
  ).populate(examNames);
  if (!exam) throw new HttpError(409, TOO_LATE);
  res.json(examView(exam));
});

router.delete("/:id", adminOnly, async (req, res) => {
  const examId = pathId(req.params.id, "The exam");
  found(await Exam.exists({ _id: examId }), "The exam");
  if (await Entry.exists({ exam: examId })) throw new HttpError(409, "This exam already has entry records.");
  const { deletedCount } = await Exam.deleteOne({ _id: examId, status: "scheduled" });
  if (!deletedCount) throw new HttpError(409, TOO_LATE);
  res.json({ ok: true });
});

export default router;
