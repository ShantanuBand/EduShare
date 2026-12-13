import { createContext, useContext, useEffect, useState } from "react";
import { useGetMe } from "@workspace/api-client-react";

const AuthContext = createContext({
  user: null,
  isLoading: true,
  isAuthenticated: false,
  isContributor: false,
  isAdmin: false,
  isSuperAdmin: false,
});

export function AuthProvider({ children }) {
  const [initialData] = useState(() => {
    try {
      const stored = localStorage.getItem("auth_user");
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  const { data: user, isLoading: isQueryLoading } = useGetMe({
    query: {
      retry: false,
      staleTime: 2 * 60 * 1000,
    },
  });

  useEffect(() => {
    if (user !== undefined) {
      if (user) {
        localStorage.setItem("auth_user", JSON.stringify(user));
      } else {
        localStorage.removeItem("auth_user");
      }
    }
  }, [user]);

  const currentUser = user !== undefined ? user : initialData;
  const isLoading = isQueryLoading && currentUser === null;
  const role = currentUser?.role;

  return (
    <AuthContext.Provider
      value={{
        user: currentUser || null,
        isLoading,
        isAuthenticated: !!currentUser,
        isContributor: ["contributor", "admin", "super_admin"].includes(role),
        isAdmin: ["admin", "super_admin"].includes(role),
        isSuperAdmin: role === "super_admin",
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
