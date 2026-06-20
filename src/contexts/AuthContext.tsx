import React, { createContext, useContext, useState, ReactNode } from "react";
import { api } from "@/lib/api";

type UserRole = "manager" | "waiter" | "chef";

interface User {
  username: string;
  role: UserRole;
  restaurantId: string;
  displayName: string;
}

interface AuthContextType {
  user: User | null;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be inside AuthProvider");
  return ctx;
};

function loadSavedUser(): User | null {
  try {
    const saved = localStorage.getItem("restaurant_user");
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(loadSavedUser);

  const login = async (username: string, password: string): Promise<boolean> => {
    try {
      const res = await api.auth.login(username, password);
      localStorage.setItem("api_token", res.token);
      const u: User = {
        username: res.username,
        role: res.role as UserRole,
        restaurantId: res.restaurant_id,
        displayName: res.display_name,
      };
      localStorage.setItem("restaurant_user", JSON.stringify(u));
      setUser(u);
      return true;
    } catch {
      return false;
    }
  };

  const logout = () => {
    api.auth.logout().catch(() => {});
    localStorage.removeItem("api_token");
    localStorage.removeItem("restaurant_user");
    localStorage.removeItem("restaurant_pending_cart");
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
};
