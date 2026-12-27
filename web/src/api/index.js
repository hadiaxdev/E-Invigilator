// The one door between the screens and the data.
// Every screen imports "api" from here and never calls fetch itself.
// VITE_API_URL empty  -> sample data (mockApi)
// VITE_API_URL filled -> the real Express backend (realApi)
import { realApi } from "./realApi.js";
import { mockApi } from "./mockApi.js";

export const usingSampleData = !import.meta.env.VITE_API_URL;
export const api = usingSampleData ? mockApi : realApi;
