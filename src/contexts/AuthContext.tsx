/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useState, useEffect } from 'react';
import { authAPI, clearAuthToken } from '@/services/api';
import { toast } from 'sonner';

export type Role = 'admin' | 'sales' | 'warehouse' | 'accountant';

interface User {
  id: string;
  name: string;
  email?: string;
  role: Role;
}

interface Permissions {
  canAccessDashboard: boolean;
  canAccessInventory: boolean;
  canEditInventory: boolean;
  canSeePurchasePrice: boolean;
  canAccessCRM: boolean;
  canAccessInvoicing: boolean;
  canCreateInvoice: boolean;
  canAccessPurchase: boolean;
  canAccessSales: boolean;
  canAccessStockTracking: boolean;
  canAccessTaxReports: boolean;
  canExportExcel: boolean;
  canAccessSettings: boolean;
  canEditTaxSettings: boolean;
  canManageUsers: boolean;
}

const rolePermissions: Record<Role, Permissions> = {
  admin: {
    canAccessDashboard: true,
    canAccessInventory: true,
    canEditInventory: true,
    canSeePurchasePrice: true,
    canAccessCRM: true,
    canAccessInvoicing: true,
    canCreateInvoice: true,
    canAccessPurchase: true,
    canAccessSales: true,
    canAccessStockTracking: true,
    canAccessTaxReports: true,
    canExportExcel: true,
    canAccessSettings: true,
    canEditTaxSettings: true,
    canManageUsers: true,
  },
  sales: {
    canAccessDashboard: true,
    canAccessInventory: true,
    canEditInventory: false,
    canSeePurchasePrice: false,
    canAccessCRM: true,
    canAccessInvoicing: true,
    canCreateInvoice: true,
    canAccessPurchase: false,
    canAccessSales: true,
    canAccessStockTracking: true,
    canAccessTaxReports: false,
    canExportExcel: false,
    canAccessSettings: false,
    canEditTaxSettings: false,
    canManageUsers: false,
  },
  warehouse: {
    canAccessDashboard: false,
    canAccessInventory: true,
    canEditInventory: true,
    canSeePurchasePrice: false,
    canAccessCRM: false,
    canAccessInvoicing: false,
    canCreateInvoice: false,
    canAccessPurchase: true,
    canAccessSales: false,
    canAccessStockTracking: true,
    canAccessTaxReports: false,
    canExportExcel: false,
    canAccessSettings: false,
    canEditTaxSettings: false,
    canManageUsers: false,
  },
  accountant: {
    canAccessDashboard: true,
    canAccessInventory: true,
    canEditInventory: false,
    canSeePurchasePrice: true,
    canAccessCRM: false,
    canAccessInvoicing: true,
    canCreateInvoice: false,
    canAccessPurchase: true,
    canAccessSales: true,
    canAccessStockTracking: true,
    canAccessTaxReports: true,
    canExportExcel: true,
    canAccessSettings: false,
    canEditTaxSettings: false,
    canManageUsers: false,
  },
};

interface AuthContextType {
  user: User | null;
  permissions: Permissions | null;
  login: (email: string, password: string) => Promise<Role | null>;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    try {
      const saved = localStorage.getItem('user');
      return saved ? JSON.parse(saved) : null;
    } catch (error) {
      console.error('Error loading user from localStorage:', error);
      return null;
    }
  });

  const permissions = user ? rolePermissions[user.role] : null;

  useEffect(() => {
    try {
      if (user) {
        localStorage.setItem('user', JSON.stringify(user));
      } else {
        localStorage.removeItem('user');
      }
    } catch (error) {
      console.error('Error saving user to localStorage:', error);
    }
  }, [user]);

  const login = async (email: string, password: string): Promise<Role | null> => {
    try {
      const response = await authAPI.login(email, password);

      if (!response.success || !response.user) {
        toast.error('Identifiants invalides');
        return null;
      }

      const nextUser: User = {
        id: String(response.user.id),
        name: response.user.name,
        email: response.user.email,
        role: response.user.role as Role,
      };

      setUser(nextUser);
      toast.success(`Bienvenue, ${nextUser.name}`);
      return nextUser.role;
    } catch (error) {
      console.error('Login error:', error);
      toast.error('Erreur de connexion au serveur');
      return null;
    }
  };

  const logout = () => {
    setUser(null);
    clearAuthToken();
    toast.info('Déconnecté');
  };

  return (
    <AuthContext.Provider value={{ user, permissions, login, logout, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
