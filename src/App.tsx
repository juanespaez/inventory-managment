import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { OrdersProvider } from "@/contexts/OrdersContext";
import Login from "./pages/Login";
import AppLayout from "./components/AppLayout";
import Dashboard from "./pages/manager/Dashboard";
import Recipes from "./pages/manager/Recipes";
import Costs from "./pages/manager/Costs";
import Products from "./pages/manager/Products";
import Notifications from "./pages/manager/Notifications";
import Inventory from "./pages/manager/Inventory";
import Providers from "./pages/manager/Providers";
import Stock from "./pages/manager/Stock";
import PlateCalculator from "./pages/manager/PlateCalculator";
import Sales from "./pages/manager/Sales";
import PurchaseHistory from "./pages/manager/PurchaseHistory";
import Statistics from "./pages/manager/Statistics";
import DataUpload from "./pages/manager/DataUpload";
import AuditLog from "./pages/manager/AuditLog";
import BusinessRules from "./pages/manager/BusinessRules";
import Chef from "./pages/chef/Chef";
import Waiter from "./pages/waiter/Waiter";
import TableDetail from "./pages/waiter/TableDetail";
import CategoryMenu from "./pages/waiter/CategoryMenu";
import MenuItemDetail from "./pages/waiter/MenuItemDetail";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/" replace />;
  return <>{children}</>;
};

const PublicRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated, user } = useAuth();
  if (isAuthenticated) {
    if (user?.role === "chef") return <Navigate to="/chef" replace />;
    if (user?.role === "waiter") return <Navigate to="/waiter" replace />;
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <AuthProvider>
        <OrdersProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<PublicRoute><Login /></PublicRoute>} />
              <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/recipes" element={<Recipes />} />
                <Route path="/costs" element={<Costs />} />
                <Route path="/products" element={<Products />} />
                <Route path="/notifications" element={<Notifications />} />
                <Route path="/inventory" element={<Inventory />} />
                <Route path="/providers" element={<Providers />} />
                <Route path="/stock" element={<Stock />} />
                <Route path="/plate-calculator" element={<PlateCalculator />} />
                <Route path="/sales" element={<Sales />} />
                <Route path="/purchase-history" element={<PurchaseHistory />} />
                <Route path="/statistics" element={<Statistics />} />
                <Route path="/data-upload" element={<DataUpload />} />
                <Route path="/audit-log" element={<AuditLog />} />
                <Route path="/business-rules" element={<BusinessRules />} />
                <Route path="/chef" element={<Chef />} />
                <Route path="/waiter" element={<Waiter />} />
                <Route path="/waiter/table/:tableId" element={<TableDetail />} />
                <Route path="/waiter/table/:tableId/menu/:category" element={<CategoryMenu />} />
                <Route path="/waiter/table/:tableId/menu/:category/item/:itemId" element={<MenuItemDetail />} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </OrdersProvider>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
