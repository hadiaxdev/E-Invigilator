// Privacy: the picture of an alert is deleted after SNAPSHOT_DAYS. The alert itself stays.
import { config } from "../config.js";
import { Alert } from "../models/index.js";

export async function deleteOldSnapshots(now = Date.now()) {
  const limit = new Date(now - config.snapshotDays * 24 * 60 * 60 * 1000);
  const result = await Alert.updateMany(
    { createdAt: { $lt: limit }, snapshot: { $ne: null } },
    { snapshot: null },
  );
  return result.modifiedCount;
}
