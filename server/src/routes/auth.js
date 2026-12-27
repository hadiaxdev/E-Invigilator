import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { checkPassword, makeToken, requireUser } from "../lib/auth.js";
import { HttpError, text } from "../lib/check.js";
import { userView } from "../lib/views.js";
import { User } from "../models/index.js";

const router = Router();

// Against guessing passwords: 20 wrong logins in 15 minutes, then wait.
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 20, skipSuccessfulRequests: true,
  handler: (req, res) => res.status(429).json({ error: "Too many wrong logins. Try again in 15 minutes." }),
});

router.post("/login", limiter, async (req, res) => {
  const email = text(req.body?.email, "Email").toLowerCase();
  const { password } = req.body;
  if (typeof password !== "string") throw new HttpError(400, "Password is needed.");

  const user = await User.findOne({ email }).select("+passwordHash");
  if (!(await checkPassword(password, user))) throw new HttpError(401, "Email or password is wrong.");
  if (!user.active) throw new HttpError(403, "This account is switched off. Ask the admin.");
  res.json({ token: makeToken(user), user: userView(user) });
});

router.get("/me", requireUser, (req, res) => res.json(userView(req.user)));

export default router;
