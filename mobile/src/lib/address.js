// Finds the address of the backend. It runs on the same laptop as Expo, on port 5000.

// "192.168.1.10:8081" (where the phone loaded the app from) -> "http://192.168.1.10:5000"
export function serverFromHost(hostUri) {
  const host = hostUri?.split("/")[0].split(":")[0];
  return host ? `http://${host}:5000` : "";
}

// What the user typed -> a complete address. "192.168.1.10" -> "http://192.168.1.10:5000"
export function cleanAddress(typed) {
  const text = typed.trim().replace(/\/+$/, "");
  if (!text) return "";
  if (/^https:\/\//i.test(text)) return text;
  const address = /^http:\/\//i.test(text) ? text : `http://${text}`;
  return /:\d+$/.test(address) ? address : `${address}:5000`;
}
