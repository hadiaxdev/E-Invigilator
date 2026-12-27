// Who may see what: an admin sees every exam, an invigilator only their own.
import { Exam } from "../models/index.js";
import { date, found, id, pathId } from "./check.js";

export const examsOf = (user) => (user.role === "admin" ? {} : { invigilator: user._id });

export async function findExam(user, examId) {
  const exam = await Exam.findOne({ _id: pathId(examId, "The exam"), ...examsOf(user) });
  return found(exam, "The exam");
}

// The database filter that keeps entries and alerts inside the exams of this user.
export async function insideExamsOf(user) {
  return user.role === "admin" ? {} : { exam: { $in: await Exam.distinct("_id", examsOf(user)) } };
}

// ?examId=...&studentId=...&from=...&to=...  ("from" is included, "to" is not)
export async function rowFilter(user, query) {
  const parts = [await insideExamsOf(user)];
  if (query.examId) parts.push({ exam: id(query.examId, "examId") });
  if (query.studentId) parts.push({ student: id(query.studentId, "studentId") });
  if (query.from) parts.push({ time: { $gte: date(query.from, "from") } });
  if (query.to) parts.push({ time: { $lt: date(query.to, "to") } });
  return { $and: parts };
}
