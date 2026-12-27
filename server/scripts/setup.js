// Run once:  npm.cmd run setup
// 1. Makes the file .env with two random secrets, if it is not there.
// 2. Makes the admin account. Run it again with the same email to set a new password.
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";

const file = (name) => fileURLToPath(new URL(`../${name}`, import.meta.url));

if (existsSync(file(".env"))) {
  console.log(".env is already there and stays as it is.");
} else {
  const secret = () => randomBytes(32).toString("hex");
  writeFileSync(file(".env"), readFileSync(file(".env.example"), "utf8")
    .replace(/^JWT_SECRET=/m, `JWT_SECRET=${secret()}`)
    .replace(/^AI_API_KEY=/m, `AI_API_KEY=${secret()}`));
  console.log(".env was made.");
}

// Loaded only now, because they read .env.
const { connect } = await import("../src/db.js");
const { hashPassword } = await import("../src/lib/auth.js");
const { User } = await import("../src/models/index.js");

try {
  await connect();
} catch (error) {
  console.error(`MongoDB cannot be reached. Is it installed and running?\n${error.message}`);
  process.exit(1);
}

console.log("\nAdmin account for the dashboard:");
const terminal = createInterface({ input: process.stdin, output: process.stdout });
try {
  const email = (await terminal.question("Email: ")).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) throw new Error("This is not an email address.");
  const old = await User.findOne({ email });
  if (old && old.role !== "admin") throw new Error("This email belongs to an invigilator.");
  const name = old ? old.name : (await terminal.question("Name: ")).trim();
  if (!name) throw new Error("A name is needed.");
  const passwordHash = await hashPassword(await terminal.question("Password (at least 8 characters): "));
  await User.updateOne({ email }, { name, passwordHash, role: "admin", active: true }, { upsert: true });
  console.log(old ? "The new password is saved." : "The admin account is ready.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  terminal.close();
  await mongoose.disconnect();
}
