// Sends an email to the invigilator when a high-priority alert arrives.
import nodemailer from "nodemailer";
import { config } from "../config.js";
import { User } from "../models/index.js";

const { host, port, user, pass } = config.smtp;
const mailer = host
  ? nodemailer.createTransport({ host, port, secure: port === 465, auth: user ? { user, pass } : undefined })
  : null;

export async function mailAlert(alert, exam) {
  if (!mailer) return;
  const invigilator = await User.findOne({ _id: exam.invigilator, active: true });
  if (!invigilator) return;
  await mailer.sendMail({
    from: user,
    to: invigilator.email,
    subject: `E-Invigilator: please check ${alert.seat}`,
    text: `${exam.course}, ${exam.title} (${exam.hall})\n`
      + `The camera may have seen a phone at ${alert.seat}.\n`
      + "This is only a moment to check, not a decision. Please review it in the dashboard.",
  });
}
