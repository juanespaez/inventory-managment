import React, { createContext, useContext, useState, ReactNode } from "react";

type UserRole = "manager" | "employee" | "waiter" | "chef";

interface User {
  username: string;
  role: UserRole;
}

interface AuthContextType {
  user: User | null;
  login: (username: string, password: string) => boolean;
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

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem("restaurant_user");
    return saved ? JSON.parse(saved) : null;
  });

  const login = (username: string, password: string): boolean => {
    // Hardcoded manager credentials; employee logic can be added later via Python backend
    const credentials: Record<string, { role: UserRole }> = {
      admin: { role: "manager" },
      waiter: { role: "waiter" },
      chef: { role: "chef" },
    };
    if (username in credentials && password === username) {
      const u: User = { username, role: credentials[username].role };
      setUser(u);
      localStorage.setItem("restaurant_user", JSON.stringify(u));
      return true;
    }
    return false;
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem("restaurant_user");
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
};
