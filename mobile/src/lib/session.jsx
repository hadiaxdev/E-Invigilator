// Who is logged in, and which server is used. Every screen can ask with useSession().
import Constants from "expo-constants";
import { createContext, useContext, useEffect, useState } from "react";
import { Platform } from "react-native";
import { cleanAddress, serverFromHost } from "./address";
import { api, connection } from "./api";
import { storage } from "./storage";

const SessionContext = createContext(null);
export const useSession = () => useContext(SessionContext);

const usualServer = serverFromHost(
  Platform.OS === "web" ? window.location.hostname : Constants.expoConfig?.hostUri,
);

export function SessionProvider({ children }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState(null);
  const [server, setServer] = useState(usualServer);
  const [newAlerts, setNewAlerts] = useState([]); // not reviewed yet, kept up to date by alertWatch.jsx
  const [lastExam, setLastExam] = useState(null); // the exam that the tabs "Door" and "Live hall" open
  const [consent, setConsent] = useState({}); // { examId: true }, asked again after every login

  function leave() {
    connection.token = null;
    storage.remove("token");
    setUser(null);
    setConsent({});
    setNewAlerts([]);
    setLastExam(null);
  }

  function setAddress(address) {
    connection.server = address;
    setServer(address);
  }

  // When the app opens: still logged in from the last time?
  useEffect(() => {
    (async () => {
      connection.onLoggedOut = leave;
      setAddress((await storage.get("server")) || usualServer);
      connection.token = await storage.get("token");
      if (connection.token) setUser(await api.me());
    })()
      .catch(() => { connection.token = null; }) // then the login screen opens
      .finally(() => setReady(true));
  }, []);

  async function login(email, password, typedServer) {
    const address = cleanAddress(typedServer) || usualServer;
    connection.token = null;
    setAddress(address);
    const answer = await api.login(email.trim(), password);
    connection.token = answer.token;
    await storage.set("token", answer.token);
    // The laptop gets a new address in another Wi-Fi, so only an address typed by hand is kept.
    await (address === usualServer ? storage.remove("server") : storage.set("server", address));
    setUser(answer.user);
  }

  const value = {
    ready, user, server, isAdmin: user?.role === "admin", login, logout: leave,
    newAlerts, setNewAlerts, lastExam, setLastExam,
    hasConsent: (examId) => Boolean(consent[examId]),
    giveConsent: (examId) => setConsent((old) => ({ ...old, [examId]: true })),
  };
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
