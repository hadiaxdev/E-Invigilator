// Asks for unreviewed alerts every 5 seconds and shows a pop-up for a new high-priority one.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { api } from "../api/index.js";
import { useAuth } from "./auth.jsx";

const EVERY_MS = 5000;
const NotificationContext = createContext(null);
export const useNotifications = () => useContext(NotificationContext);

export function NotificationProvider({ children }) {
  const { logout } = useAuth();
  const [waiting, setWaiting] = useState([]); // alerts nobody has reviewed yet
  const [popups, setPopups] = useState([]);
  const [offline, setOffline] = useState(false);
  const seen = useRef(null); // ids we already know, so each alert pops up only once

  const check = useCallback(async () => {
    try {
      const alerts = await api.listAlerts({ status: "new" });
      const firstTime = seen.current === null;
      const known = seen.current ?? new Set();
      const fresh = alerts.filter((a) => !known.has(a.alertId));
      seen.current = new Set([...known, ...alerts.map((a) => a.alertId)]);

      // Keep the old list when nothing changed, so the screens do not reload for no reason.
      const ids = (list) => list.map((a) => a.alertId).join();
      setWaiting((old) => (ids(old) === ids(alerts) ? old : alerts));
      setPopups((old) => {
        const open = old.filter((p) => alerts.some((a) => a.alertId === p.alertId));
        const add = firstTime ? [] : fresh.filter((a) => a.priority === "high");
        return [...add, ...open].slice(0, 3);
      });
      setOffline(false);
    } catch (error) {
      if (error.status === 401) logout(); // the login has expired
      else setOffline(true);
    }
  }, []);

  useEffect(() => {
    check();
    const timer = setInterval(check, EVERY_MS);
    return () => clearInterval(timer);
  }, [check]);

  const closePopup = (alertId) => setPopups((old) => old.filter((p) => p.alertId !== alertId));

  return (
    <NotificationContext.Provider value={{ waiting, popups, closePopup, offline, check }}>
      {children}
    </NotificationContext.Provider>
  );
}
