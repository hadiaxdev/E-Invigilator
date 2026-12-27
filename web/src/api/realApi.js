// Calls the Express backend. The endpoints are described in web/API.md.
import { getToken } from "./session.js";

const BASE = (import.meta.env?.VITE_API_URL || "").replace(/\/$/, "");

async function request(method, path, body) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let response;
  try {
    response = await fetch(BASE + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error("The server cannot be reached. Check that the backend is running.");
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.error || `The server answered with error ${response.status}.`);
    error.status = response.status;
    throw error;
  }
  return data;
}

// { examId: "1", type: "" } becomes "?examId=1". Empty filters are left out.
export function toQuery(filters = {}) {
  const filled = Object.entries(filters).filter(([, value]) => value);
  return filled.length ? `?${new URLSearchParams(filled)}` : "";
}

const id = encodeURIComponent;

export const realApi = {
  login: (email, password) => request("POST", "/api/auth/login", { email, password }),
  me: () => request("GET", "/api/auth/me"),

  listUsers: () => request("GET", "/api/users"),
  createUser: (user) => request("POST", "/api/users", user),
  updateUser: (userId, changes) => request("PATCH", `/api/users/${id(userId)}`, changes),

  listStudents: () => request("GET", "/api/students"),
  createStudent: (student) => request("POST", "/api/students", student),
  updateStudent: (studentId, student) => request("PUT", `/api/students/${id(studentId)}`, student),
  deleteStudent: (studentId) => request("DELETE", `/api/students/${id(studentId)}`),
  registerFace: (studentId, photos) =>
    request("POST", `/api/students/${id(studentId)}/face`, { photos, consent: true }),

  listExams: () => request("GET", "/api/exams"),
  createExam: (exam) => request("POST", "/api/exams", exam),
  updateExam: (examId, exam) => request("PUT", `/api/exams/${id(examId)}`, exam),
  deleteExam: (examId) => request("DELETE", `/api/exams/${id(examId)}`),

  listEntries: (filters) => request("GET", `/api/entries${toQuery(filters)}`),

  listAlerts: (filters) => request("GET", `/api/alerts${toQuery(filters)}`),
  getAlert: (alertId) => request("GET", `/api/alerts/${id(alertId)}`),
  reviewAlert: (alertId, review) => request("PATCH", `/api/alerts/${id(alertId)}`, review),
};
