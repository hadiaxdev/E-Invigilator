// All settings in one place. They come from the file ".env", see ".env.example".
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const envFile = fileURLToPath(new URL("../.env", import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile); // variables that are already set are kept

const env = process.env;

export const config = {
  mongoUri: env.MONGODB_URI || "mongodb://127.0.0.1:27017/e_invigilator",
  port: Number(env.PORT || 5000),
  host: env.HOST || "127.0.0.1",
  jwtSecret: env.JWT_SECRET || "",
  webOrigins: (env.WEB_ORIGIN || "http://localhost:5173").split(",").map((s) => s.trim()),
  aiUrl: (env.AI_URL || "http://127.0.0.1:8000").replace(/\/$/, ""),
  aiKey: env.AI_API_KEY || "",
  snapshotDays: Number(env.SNAPSHOT_DAYS || 30),
  smtp: { host: env.SMTP_HOST || "", port: Number(env.SMTP_PORT || 465), user: env.SMTP_USER || "", pass: env.SMTP_PASS || "" },
};
