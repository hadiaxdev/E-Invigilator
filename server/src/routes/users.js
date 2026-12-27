// The admin makes invigilator accounts and switches them on or off.
import { Router } from "express";
import { adminOnly, hashPassword } from "../lib/auth.js";
import { HttpError, found, pathId, text, unique, yesNo } from "../lib/check.js";
import { userView } from "../lib/views.js";
import { User } from "../models/index.js";

const router = Router();
router.use(adminOnly);

router.get("/", async (req, res) => {
  const users = await User.find().sort("createdAt");
  res.json(users.map(userView));
});

router.post("/", async (req, res) => {
  const name = text(req.body?.name, "Name");
  const email = text(req.body.email, "Email").toLowerCase();
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) throw new HttpError(400, "This is not an email address.");
  const passwordHash = await hashPassword(req.body.password);
  // The role is fixed here. A "role" in the body is ignored.
  const user = await unique(
    User.create({ name, email, passwordHash, role: "invigilator" }), "This email already has an account.",
  );
  res.status(201).json(userView(user));
});

router.patch("/:id", async (req, res) => {
  const active = yesNo(req.body?.active, "active");
  const user = found(await User.findById(pathId(req.params.id, "The account")), "The account");
  if (user.role === "admin") throw new HttpError(409, "An admin account cannot be switched off here.");
  user.active = active;
  await user.save();
  res.json(userView(user));
});

export default router;
