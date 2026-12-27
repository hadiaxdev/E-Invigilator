import mongoose from "mongoose";
import { config } from "./config.js";
import { Alert, Entry, Exam, Student, User } from "./models/index.js";

export async function connect(uri = config.mongoUri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  // Wait for the indexes, because "unique" (email, roll number, alertId) works only with them.
  await Promise.all([User, Student, Exam, Entry, Alert].map((model) => model.init()));
}
