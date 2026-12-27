// Remembers who is logged in and gives it to every screen.
import { createContext, useContext, useEffect, useState } from "react";
import { api } from "../api/index.js";
import { clearToken, getToken, saveToken } from "../api/session.js";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(Boolean(getToken()));

  // After a page refresh the token is still there: ask the backend who it belongs to.
  useEffect(() => {
    if (!getToken()) return;
    api.me().then(setUser).catch(clearToken).finally(() => setChecking(false));
  }, []);

  async function login(email, password) {
    const result = await api.login(email, password);
    saveToken(result.token);
    setUser(result.user);
  }

  function logout() {
    clearToken();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, isAdmin: user?.role === "admin", checking, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
