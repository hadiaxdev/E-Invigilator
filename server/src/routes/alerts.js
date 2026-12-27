// The teacher looks at the alerts and decides. The system itself never decides.
import { Router } from "express";
import { insideExamsOf, rowFilter } from "../lib/access.js";
import { found, oneOf, text } from "../lib/check.js";
import { alertView, rowNames } from "../lib/views.js";
import { ALERT_STATUS, ALERT_TYPES, Alert } from "../models/index.js";

const router = Router();

router.get("/", async (req, res) => {
  const filter = await rowFilter(req.user, req.query);
  const { type, status } = req.query;
  if (type) filter.$and.push({ type: oneOf(type, ALERT_TYPES, "type") });
  if (status) filter.$and.push({ status: oneOf(status, ALERT_STATUS, "status") });
  const alerts = await Alert.find(filter).sort("-time").populate(rowNames);
  res.json(alerts.map(alertView));
});

const mine = async (req) => ({ alertId: req.params.alertId, ...(await insideExamsOf(req.user)) });

router.get("/:alertId", async (req, res) => {
  const alert = await Alert.findOne(await mine(req)).select("+snapshot").populate(rowNames);
  found(alert, "The alert");
  res.json({
    ...alertView(alert),
    snapshot: alert.snapshot && `data:image/jpeg;base64,${alert.snapshot}`,
  });
});

router.patch("/:alertId", async (req, res) => {
  const status = oneOf(req.body?.status, ALERT_STATUS, "status");
  const note = text(req.body.note, "Note", { max: 2000, optional: true });
  const reviewed = status !== "new"; // "new" moves the alert back to review
  const alert = await Alert.findOneAndUpdate(await mine(req), {
    status, note,
    reviewedAt: reviewed ? new Date() : null,
    reviewedBy: reviewed ? req.user._id : null,
  }, { returnDocument: "after" }).populate(rowNames);
  res.json(alertView(found(alert, "The alert")));
});

export default router;
