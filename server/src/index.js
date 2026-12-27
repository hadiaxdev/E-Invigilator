// Starts the backend: settings, database, then the web server.
import mongoose from "mongoose";
import { config } from "./config.js";
import { createApp } from "./app.js";
import { connect } from "./db.js";
import { deleteOldSnapshots } from "./lib/snapshots.js";

function stop(message) {
  console.error(message);
  process.exit(1);
}

if (!config.jwtSecret || !config.aiKey) stop("The file .env is missing or not complete. Run: npm.cmd run setup");
if (!(config.snapshotDays > 0)) stop("SNAPSHOT_DAYS in .env must be a number above 0.");

try {
  await connect();
} catch (error) {
  stop(`MongoDB cannot be reached. Is it installed and running?\n${error.message}`);
}

const cleanUp = () => deleteOldSnapshots().catch((error) => console.error("Snapshots were not deleted:", error.message));
await cleanUp();
setInterval(cleanUp, 60 * 60 * 1000);

const server = createApp().listen(config.port, config.host, (error) => {
  if (error) stop(`The server cannot start on port ${config.port}: ${error.message}`);
  console.log(`Backend is running on http://localhost:${config.port}  (stop with Ctrl + C)`);
});

process.on("SIGINT", () => {
  server.close();
  mongoose.disconnect().finally(() => process.exit(0));
});
