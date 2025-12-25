import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { SettingsProvider } from "@/contexts/SettingsContext";
import { DataProvider } from "@/contexts/DataContext";
import { lazy, Suspense } from "react";
import { ModernLayout } from "@/components/layout/ModernLayout";

// Lazy load pages for code splitting and faster initial load
const LoginPage = lazy(() => import("@/pages/LoginPage").then(module => ({ default: module.LoginPage })));
const DashboardPage = lazy(() => import("@/pages/DashboardPage").then(module => ({ default: module.DashboardPage })));
const InventoryPage = lazy(() => import("@/pages/InventoryPage").then(module => ({ default: module.InventoryPage })));
const CRMPage = lazy(() => import("@/pages/CRMPage").then(module => ({ default: module.CRMPage })));
const InvoicingPage = lazy(() => import("@/pages/InvoicingPage").then(module => ({ default: module.InvoicingPage })));
const PurchasePage = lazy(() => import("@/pages/PurchasePage").then(module => ({ default: module.PurchasePage })));
const SalesPage = lazy(() => import("@/pages/SalesPage").then(module => ({ default: module.SalesPage })));
const StockTrackingPage = lazy(() => import("@/pages/StockTrackingPage").then(module => ({ default: module.StockTrackingPage })));
const TaxReportsPage = lazy(() => import("@/pages/TaxReportsPage").then(module => ({ default: module.TaxReportsPage })));
const SettingsPage = lazy(() => import("@/pages/SettingsPage").then(module => ({ default: module.SettingsPage })));
const NotFound = lazy(() => import("./pages/NotFound"));

// Loading component
const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center">
    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
  </div>
);

// Optimized QueryClient with better defaults
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000, // 1 minute
      gcTime: 5 * 60 * 1000, // 5 minutes (formerly cacheTime)
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const ProtectedRoute = ({ children, permission }: { children: React.ReactNode; permission?: string }) => {
  const { isAuthenticated, permissions } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  if (permission && permissions && !permissions[permission as keyof typeof permissions]) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};

const AppRoutes = () => {
  const { isAuthenticated } = useAuth();

  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <LoginPage />} />
        <Route path="/dashboard" element={<ProtectedRoute permission="canAccessDashboard"><ModernLayout><DashboardPage /></ModernLayout></ProtectedRoute>} />
        <Route path="/inventory" element={<ProtectedRoute permission="canAccessInventory"><ModernLayout><InventoryPage /></ModernLayout></ProtectedRoute>} />
        <Route path="/crm" element={<ProtectedRoute permission="canAccessCRM"><ModernLayout><CRMPage /></ModernLayout></ProtectedRoute>} />
        <Route path="/invoicing" element={<ProtectedRoute permission="canAccessInvoicing"><ModernLayout><InvoicingPage /></ModernLayout></ProtectedRoute>} />
        <Route path="/purchases" element={<ProtectedRoute permission="canAccessPurchase"><ModernLayout><PurchasePage /></ModernLayout></ProtectedRoute>} />
        <Route path="/sales" element={<ProtectedRoute permission="canAccessSales"><ModernLayout><SalesPage /></ModernLayout></ProtectedRoute>} />
        <Route path="/stock-tracking" element={<ProtectedRoute permission="canAccessStockTracking"><ModernLayout><StockTrackingPage /></ModernLayout></ProtectedRoute>} />
        <Route path="/tax-reports" element={<ProtectedRoute permission="canAccessTaxReports"><ModernLayout><TaxReportsPage /></ModernLayout></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute permission="canAccessSettings"><ModernLayout><SettingsPage /></ModernLayout></ProtectedRoute>} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <LanguageProvider>
      <AuthProvider>
        <SettingsProvider>
          <DataProvider>
            <TooltipProvider>
              <Toaster />
              <Sonner />
              <BrowserRouter>
                <AppRoutes />
              </BrowserRouter>
            </TooltipProvider>
          </DataProvider>
        </SettingsProvider>
      </AuthProvider>
    </LanguageProvider>
  </QueryClientProvider>
);

export default App;
