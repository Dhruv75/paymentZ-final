import { createContext, useCallback, useContext, useMemo, useState } from "react";
import client from "../api/client";
import { clearSession, getStoredUser, getToken, saveSession } from "./session";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(getStoredUser);
  const [token, setToken] = useState(getToken);

  const applySession = useCallback((nextToken, nextUser) => {
    saveSession(nextToken, nextUser);
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const signup = useCallback(
    async (form) => {
      const { data } = await client.post("/auth/signup", form);
      applySession(data.token, data.user);
      return data;
    },
    [applySession]
  );

  const login = useCallback(
    async (form) => {
      const { data } = await client.post("/auth/login", form);
      applySession(data.token, data.user);
      return data;
    },
    [applySession]
  );

  const logout = useCallback(() => {
    clearSession();
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, token, isAuthenticated: Boolean(token), signup, login, logout }),
    [user, token, signup, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
