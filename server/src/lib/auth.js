// Passwords, login tokens and roles.
import { createHash, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { config } from "../config.js";
import { User } from "../models/index.js";
import { HttpError } from "./check.js";

const TOKEN_LIFE = "12h";

export function hashPassword(password) {
  if (typeof password !== "string" || password.length < 8) {
    throw new HttpError(400, "The password needs at least 8 characters.");
  }
  // bcrypt only looks at the first 72 bytes
  if (Buffer.byteLength(password) > 72) throw new HttpError(400, "The password is too long.");
  return bcrypt.hash(password, 10);
}

// For an unknown email the password is compared with this one, so the answer takes
// equally long and nobody can find out which emails have an account.
const nobody = bcrypt.hash("no account has this password", 10);

export async function checkPassword(password, user) {
  const same = await bcrypt.compare(password, user?.passwordHash ?? (await nobody));
  return Boolean(user) && same;
}

export const makeToken = (user) => jwt.sign({}, config.jwtSecret, { subject: user.id, expiresIn: TOKEN_LIFE });

// Reads "Authorization: Bearer <token>" and puts the account into req.user.
export async function requireUser(req, res, next) {
  const token = req.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  let userId;
  try {
    userId = jwt.verify(token, config.jwtSecret, { algorithms: ["HS256"] }).sub;
  } catch {
    throw new HttpError(401, "Please log in again.");
  }
  // Asked on every request, so an account that is switched off is out at once.
  req.user = await User.findOne({ _id: userId, active: true });
  if (!req.user) throw new HttpError(401, "Please log in again.");
  next();
}

export function adminOnly(req, res, next) {
  if (req.user.role !== "admin") throw new HttpError(403, "Only an admin can do this.");
  next();
}

// The AI service has no login. It sends the shared key AI_API_KEY.
export function requireAiKey(req, res, next) {
  const hash = (value) => createHash("sha256").update(value).digest();
  const sent = req.get("x-api-key") ?? "";
  if (!config.aiKey || !timingSafeEqual(hash(sent), hash(config.aiKey))) {
    throw new HttpError(401, "Wrong or missing X-API-Key.");
  }
  next();
}
