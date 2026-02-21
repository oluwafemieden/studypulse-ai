import { useState, useCallback } from "react";
import { login as apiLogin, register as apiRegister, logout as apiLogout, isAuthenticated, getStoredUser } from "../utils/api";

export function useAuth() {
  const [user, setUser] = useState(getStoredUser());
  const [loggedIn, setLoggedIn] = useState(isAuthenticated());

  const login = useCallback(async (email, password) => {
    const data = await apiLogin(email, password);
    setUser(data.user);
    setLoggedIn(true);
    return data;
  }, []);

  const register = useCallback(async (email, password, fullName, university, course) => {
    const data = await apiRegister(email, password, fullName, university, course);
    setUser(data.user);
    setLoggedIn(true);
    return data;
  }, []);

  const logout = useCallback(() => {
    apiLogout();
    setUser(null);
    setLoggedIn(false);
  }, []);

  return { user, loggedIn, login, register, logout };
}
