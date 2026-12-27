// The five collections in MongoDB.
import mongoose from "mongoose";

const { Schema, model } = mongoose;
const { ObjectId } = Schema.Types;

export const ALERT_TYPES = ["phone_detected", "seat_left"];
export const ALERT_STATUS = ["new", "ignored", "follow_up"];
export const ENTRY_RESULTS = ["AUTHORIZED", "NOT_ON_LIST", "NO_FACE"];

export const User = model("User", new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true, select: false }, // select: false = only read when asked for
  role: { type: String, enum: ["admin", "invigilator"], required: true },
  active: { type: Boolean, default: true },
}, { timestamps: true }));

export const Student = model("Student", new Schema({
  rollNo: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  section: { type: String, default: "" },
  faceRegistered: { type: Boolean, default: false },
  embedding: { type: [Number], default: undefined, select: false }, // 128 numbers, never a photo
  consentAt: Date,
}, { timestamps: true }));

export const Exam = model("Exam", new Schema({
  course: { type: String, required: true },
  title: { type: String, required: true },
  hall: { type: String, required: true },
  invigilator: { type: ObjectId, ref: "User", required: true, index: true },
  startsAt: { type: Date, required: true },
  endsAt: { type: Date, required: true },
  status: { type: String, enum: ["scheduled", "running", "finished"], default: "scheduled" },
  students: [{ _id: false, student: { type: ObjectId, ref: "Student" }, seat: String }], // the authorized list
}, { timestamps: true }));

export const Entry = model("Entry", new Schema({
  exam: { type: ObjectId, ref: "Exam", required: true, index: true },
  student: { type: ObjectId, ref: "Student", default: null },
  result: { type: String, enum: ENTRY_RESULTS, required: true },
  confidence: { type: Number, default: null },
  manualOverride: { type: Boolean, default: false },
  allowed: { type: Boolean, required: true },
  time: { type: Date, default: Date.now },
}, { timestamps: true }));

export const Alert = model("Alert", new Schema({
  alertId: { type: String, required: true, unique: true }, // made by the AI service
  exam: { type: ObjectId, ref: "Exam", required: true, index: true },
  type: { type: String, enum: ALERT_TYPES, required: true },
  priority: { type: String, enum: ["high", "soft"], required: true },
  seat: { type: String, required: true },
  student: { type: ObjectId, ref: "Student", default: null },
  confidence: { type: Number, required: true },
  durationSec: { type: Number, default: 0 },
  time: { type: Date, required: true },
  videoSec: { type: Number, default: null },
  status: { type: String, enum: ALERT_STATUS, default: "new" },
  note: { type: String, default: "" },
  reviewedAt: { type: Date, default: null },
  reviewedBy: { type: ObjectId, ref: "User", default: null },
  snapshot: { type: String, default: null, select: false }, // base64 JPG, deleted after SNAPSHOT_DAYS
}, { timestamps: true }));
