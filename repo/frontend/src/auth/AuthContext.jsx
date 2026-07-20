import { createContext, useCallback, useContext, useEffect, useState } from "react";
import axios from "axios";
import { getSessionId, registerUser, loginUser } from "@/lib/api";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const AuthContext = createContext({
  user: null,
  loading: true,
  refresh: async () => {},
  logout: async () => {},
  exchangeSession: async () => {},
  register: async () => {},
  login: async () => {},
});

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    // Skip /auth/me if we're returning from OAuth (fragment contains session_id)
    if (typeof window !== "undefined" && window.location.hash?.includes("session_id=")) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await axios.get(`${API}/auth/me`, { withCredentials: true });
      setUser(data);
    } catch (_) {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    try {
      await axios.post(`${API}/auth/logout`, {}, { withCredentials: true });
    } catch (_) {}
    setUser(null);
  }, []);

  const exchangeSession = useCallback(async (sessionId) => {
    const prevSid = getSessionId();
    const { data } = await axios.post(
      `${API}/auth/session`,
      { session_id: sessionId, prev_session_id: prevSid },
      { withCredentials: true },
    );
    // Migrate localStorage owner id to user_id so existing endpoints keep working
    localStorage.setItem("voidlab_session_id", data.user_id);
    setUser(data);
    return data;
  }, []);

  const register = useCallback(async ({ email, password, name }) => {
    const data = await registerUser({ email, password, name });
    localStorage.setItem("voidlab_session_id", data.user_id);
    setUser(data);
    return data;
  }, []);

  const login = useCallback(async ({ email, password }) => {
    const data = await loginUser({ email, password });
    localStorage.setItem("voidlab_session_id", data.user_id);
    setUser(data);
    return data;
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, loading, refresh, logout, exchangeSession, register, login }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
