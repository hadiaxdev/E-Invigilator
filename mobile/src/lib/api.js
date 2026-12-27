// The only file that talks to the backend. The addresses are described in server/API.md.
import { fetch } from "expo/fetch";

// Set by session.jsx.
export const connection = { server: "", token: null, onLoggedOut: () => {} };

const NORMAL = 10; // seconds
const SLOW = 65; // face check and camera: the AI needs longer, the first time most of all

async function send(method, path, { body, seconds = NORMAL } = {}) {
  const { server, token } = connection;
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), seconds * 1000);
  try {
    const response = await fetch(server + path, {
      method, headers, signal: stop.signal, body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (response.ok) return path.endsWith(".jpg") ? await response.arrayBuffer() : await response.json();

    const data = await response.json().catch(() => null);
    const error = new Error(data?.error || `The server answered with error ${response.status}.`);
    error.status = response.status;
    throw error;
  } catch (error) {
    if (!error.status) throw new Error(`No answer from the server (${server || "no address"}).`);
    // The token is too old, or the admin switched the account off.
    if (error.status === 401 && token && token === connection.token) connection.onLoggedOut();
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

const get = (path) => send("GET", path);
const id = encodeURIComponent;
const exam = (examId) => `/api/exams/${id(examId)}`;

function toBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let text = "";
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
}

export const api = {
  login: (email, password) => send("POST", "/api/auth/login", { body: { email, password } }),
  me: () => get("/api/auth/me"),

  exams: () => get("/api/exams"),
  students: () => get("/api/students"),
  startExam: (examId) => send("POST", `${exam(examId)}/start`),
  endExam: (examId) => send("POST", `${exam(examId)}/end`, { seconds: SLOW }),

  entries: (examId) => get(`/api/entries?examId=${id(examId)}`),
  checkFace: (examId, photo) => send("POST", `${exam(examId)}/entries/check`, { body: { photo }, seconds: SLOW }),
  addEntry: (examId, entry) => send("POST", `${exam(examId)}/entries`, { body: entry }),
  changeEntry: (examId, entryId, change) => send("PATCH", `${exam(examId)}/entries/${id(entryId)}`, { body: change }),

  monitor: (examId) => get(`${exam(examId)}/monitor`),
  startMonitor: (examId, settings) => send("POST", `${exam(examId)}/monitor/start`, { body: settings }),
  stopMonitor: (examId) => send("POST", `${exam(examId)}/monitor/stop`, { seconds: SLOW }),
  picture: async (examId) => `data:image/jpeg;base64,${toBase64(await get(`${exam(examId)}/monitor/frame.jpg`))}`,

  // Only for an admin. The backend refuses them for everybody else.
  addStudent: (student) => send("POST", "/api/students", { body: student }),
  changeStudent: (studentId, student) => send("PUT", `/api/students/${id(studentId)}`, { body: student }),
  deleteStudent: (studentId) => send("DELETE", `/api/students/${id(studentId)}`),
  registerFace: (studentId, photos) =>
    send("POST", `/api/students/${id(studentId)}/face`, { body: { photos, consent: true }, seconds: SLOW }),
  users: () => get("/api/users"),
  addInvigilator: (user) => send("POST", "/api/users", { body: user }),
  switchUser: (userId, active) => send("PATCH", `/api/users/${id(userId)}`, { body: { active } }),
  addExam: (plan) => send("POST", "/api/exams", { body: plan }),
  changeExam: (examId, plan) => send("PUT", exam(examId), { body: plan }),
  deleteExam: (examId) => send("DELETE", exam(examId)),

  allEntries: () => get("/api/entries"),
  allAlerts: () => get("/api/alerts"),
  alerts: (examId) => get(`/api/alerts?examId=${id(examId)}`),
  newAlerts: () => get("/api/alerts?status=new"),
  alert: (alertId) => get(`/api/alerts/${id(alertId)}`),
  reviewAlert: (alertId, status, note) => send("PATCH", `/api/alerts/${id(alertId)}`, { body: { status, note } }),
};
