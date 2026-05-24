import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Package, ShoppingCart, Bell, Warehouse, TrendingUp } from "lucide-react";
import { api, DashboardStats, ActivityItem } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data: stats, isLoading: loadingStats } = useQuery<DashboardStats>({
    queryKey: ["dashboard-stats"],
    queryFn: () => api.dashboard.stats(),
  });

  const { data: activity = [], isLoading: loadingActivity } = useQuery<ActivityItem[]>({
    queryKey: ["dashboard-activity"],
    queryFn: () => api.dashboard.activity(),
  });

  const cards = [
    { label: "Ventas de hoy", value: stats ? `$${stats.today_revenue.toLocaleString("es-CO")}` : "—", icon: ShoppingCart, to: "/sales" },
    { label: "Productos totales", value: stats ? stats.total_products.toString() : "—", icon: Package, to: "/products" },
    { label: "Stock bajo", value: stats ? stats.low_stock_count.toString() : "—", icon: Warehouse, to: "/inventory" },
    { label: "Pedidos pendientes", value: stats ? stats.pending_orders.toString() : "—", icon: Bell, to: "/notifications" },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Dashboard</h1>
        <p className="text-muted-foreground mt-1">Bienvenido, {user?.display_name ?? "Admin"}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((stat) => (
          <button
            key={stat.label}
            type="button"
            onClick={() => navigate(stat.to)}
            className="stat-card text-left w-full hover:shadow-md hover:border-primary/40 transition-all cursor-pointer"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-muted-foreground">{stat.label}</p>
                <p className="text-2xl font-bold font-display text-foreground mt-1">
                  {loadingStats ? "..." : stat.value}
                </p>
              </div>
              <div className="p-2 rounded-lg bg-primary/10">
                <stat.icon className="w-5 h-5 text-primary" />
              </div>
            </div>
          </button>
        ))}
      </div>

      <div className="bg-card rounded-xl border border-border p-6">
        <div className="flex items-center gap-2 mb-4">
          <TrendingUp className="w-5 h-5 text-primary" />
          <h2 className="text-lg font-semibold font-display text-card-foreground">Actividad reciente</h2>
        </div>
        {loadingActivity ? (
          <p className="text-muted-foreground text-sm">Cargando actividad...</p>
        ) : activity.length === 0 ? (
          <p className="text-muted-foreground text-sm">No se encontraron resultados.</p>
        ) : (
          <div className="space-y-4">
            {activity.map((a, i) => (
              <div key={i} className="flex items-start justify-between pb-4 border-b border-border last:border-0 last:pb-0">
                <p className="text-sm font-medium text-card-foreground">{a.action}</p>
                <span className="text-xs text-muted-foreground whitespace-nowrap ml-4">{a.time}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
