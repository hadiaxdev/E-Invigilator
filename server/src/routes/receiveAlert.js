// The AI service sends every alert here (ai/API.md, part 1).
// It never sends an alert again after 400, 409 or 422. After any other error it tries again.
import { Router } from "express";
import { requireAiKey } from "../lib/auth.js";
import { HttpError, date, id, number, oneOf, text } from "../lib/check.js";
import { mailAlert } from "../lib/mail.js";
import { ALERT_TYPES, Alert, Exam } from "../models/index.js";

const router = Router();

function readSnapshot(value) {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string" || !/^[A-Za-z0-9+/]+=*$/.test(value)) {
    throw new HttpError(400, "snapshot must be base64 text.");
  }
  return value;
}

router.post("/", requireAiKey, async (req, res) => {
  const body = req.body ?? {};
  const type = oneOf(body.type, ALERT_TYPES, "type");
  const alert = {
    alertId: text(body.alertId, "alertId", { max: 100 }),
    exam: id(body.examId, "examId"),
    type,
    priority: type === "phone_detected" ? "high" : "soft",
    seat: text(body.seat, "seat", { max: 50 }),
    confidence: number(body.confidence, "confidence", 0, 1),
    durationSec: number(body.durationSec ?? 0, "durationSec", 0, 1e6),
    time: date(body.time, "time"),
    videoSec: body.videoSec == null ? null : number(body.videoSec, "videoSec", 0, 1e6),
    snapshot: readSnapshot(body.snapshot),
  };

  const exam = await Exam.findById(alert.exam);
  if (!exam) throw new HttpError(422, "This exam does not exist.");
  if (exam.status === "scheduled") throw new HttpError(409, "This exam has not started.");

  // The AI knows only the seat. The exam's list says who sits there.
  alert.student = exam.students.find((s) => s.seat === alert.seat)?.student ?? null;

  try {
    await Alert.create(alert);
  } catch (error) {
    if (error.code === 11000) return res.json({ ok: true }); // the same alert came twice
    throw error;
  }
  res.status(201).json({ ok: true });

  // After the answer, so a slow mail server does not hold up the next alert.
  if (alert.priority === "high") {
    mailAlert(alert, exam).catch((error) => console.error("The email was not sent:", error.message));
  }
});

export default router;
