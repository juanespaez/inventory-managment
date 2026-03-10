import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import Login from "./pages/Login";
import AppLayout from "./components/AppLayout";
import Dashboard from "./pages/Dashboard";
import Recipes from "./pages/Recipes";
import Costs from "./pages/Costs";
import Products from "./pages/Products";
import Notifications from "./pages/Notifications";
import Inventory from "./pages/Inventory";
import Providers from "./pages/Providers";
import Stock from "./pages/Stock";
import PlateCalculator from "./pages/PlateCalculator";
import Sales from "./pages/Sales";
import PurchaseHistory from "./pages/PurchaseHistory";
import Statistics from "./pages/Statistics";
import DataUpload from "./pages/DataUpload";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/" replace />;
  return <>{children}</>;
};

const PublicRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
};

const App = () => (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <AuthProvider>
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
              </Route>
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
);

export default App;
