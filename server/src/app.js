// Builds the Express app: which address is answered by which file.
import cors from "cors";
import express from "express";
import { config } from "./config.js";
import { requireUser } from "./lib/auth.js";
import { HttpError } from "./lib/check.js";
import alerts from "./routes/alerts.js";
import auth from "./routes/auth.js";
import entries from "./routes/entries.js";
import exams from "./routes/exams.js";
import examDay from "./routes/examDay.js";
import receiveAlert from "./routes/receiveAlert.js";
import students from "./routes/students.js";
import users from "./routes/users.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(cors({ origin: config.webOrigins }));
  app.use(express.json({ limit: "5mb" })); // photos are sent as base64 text

  app.get("/api/health", (req, res) => res.json({ ok: true }));
  app.use("/api/auth", auth);
  app.use("/api/alerts", receiveAlert); // from the AI service, which has a key instead of a login

  app.use("/api", requireUser); // everything below needs a login
  app.use("/api/users", users);
  app.use("/api/students", students);
  app.use("/api/exams", exams);
  app.use("/api/exams/:examId", examDay);
  app.use("/api/entries", entries);
  app.use("/api/alerts", alerts);

  app.use(() => {
    throw new HttpError(404, "This address does not exist.");
  });
  app.use(sendError);
  return app;
}

// Every error of every route ends here and is sent as { "error": "text" }.
function sendError(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
  if (error.type === "entity.too.large") return res.status(413).json({ error: "The request is too large." });
  if (error.status >= 400 && error.status < 500) return res.status(error.status).json({ error: "The request cannot be read." });
  console.error(error);
  res.status(500).json({ error: "Something went wrong on the server." });
}
