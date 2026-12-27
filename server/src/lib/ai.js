// Talks to the Python AI service. Its addresses are described in ai/API.md.
import { config } from "../config.js";
import { HttpError } from "./check.js";

async function call(path, body) {
  let response;
  try {
    response = await fetch(config.aiUrl + path, {
      method: body ? "POST" : "GET",
      headers: { "X-API-Key": config.aiKey, ...(body && { "Content-Type": "application/json" }) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    throw new HttpError(503, "The AI service cannot be reached. Start it first.");
  }
  if (response.ok) return response;

  const message = (await response.json().catch(() => null))?.error;
  // 401 here means a wrong setting, not that the user must log in again.
  if (response.status === 401) throw new HttpError(503, "The AI service has another AI_API_KEY than the backend.");
  const status = response.status < 500 ? response.status : 503;
  throw new HttpError(status, message || "The AI service could not do this.");
}

const json = async (path, body) => (await call(path, body)).json();

export const ai = {
  embedding: (photos) => json("/faces/embedding", { photos }),
  verify: (photo, students) => json("/faces/verify", { photo, students }),
  startMonitor: (job) => json("/monitor/start", job),
  stopMonitor: () => json("/monitor/stop", {}),
  monitorStatus: () => json("/monitor/status"),
  frame: async () => Buffer.from(await (await call("/monitor/frame.jpg")).arrayBuffer()),
};
