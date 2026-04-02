import { LayoutDashboard, Package, ChefHat, ShoppingCart, Bell, Warehouse, TrendingUp, TrendingDown } from "lucide-react";

const stats = [
  { label: "Total Products", value: "248", icon: Package, trend: "+12%" },
  { label: "Active Recipes", value: "64", icon: ChefHat, trend: "+3%" },
  { label: "Today's Sales", value: "$2,450", icon: ShoppingCart, trend: "+8%" },
  { label: "Low Stock Items", value: "7", icon: Warehouse, trend: "-2", negative: true },
  { label: "Pending Orders", value: "12", icon: Bell, trend: "+5" },
  { label: "Monthly Revenue", value: "$48,200", icon: TrendingUp, trend: "+15%" },
];

const recentActivity = [
  { action: "Stock updated", item: "Tomatoes - 50kg added", time: "2 min ago" },
  { action: "New order", item: "Provider: Fresh Foods Co.", time: "15 min ago" },
  { action: "Recipe modified", item: "Pasta Carbonara", time: "1 hour ago" },
  { action: "Sale recorded", item: "Table 5 - $125.00", time: "2 hours ago" },
  { action: "Low stock alert", item: "Olive Oil - 2L remaining", time: "3 hours ago" },
];

const Dashboard = () => {
  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Dashboard</h1>
        <p className="text-muted-foreground mt-1">Welcome back, Admin</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {stats.map((stat) => (
          <div key={stat.label} className="stat-card">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-muted-foreground">{stat.label}</p>
                <p className="text-2xl font-bold font-display text-foreground mt-1">{stat.value}</p>
              </div>
              <div className="p-2 rounded-lg bg-primary/10">
                <stat.icon className="w-5 h-5 text-primary" />
              </div>
            </div>
            <div className="mt-3 flex items-center gap-1">
              {stat.negative ? (
                <TrendingDown className="w-3 h-3 text-destructive" />
              ) : (
                <TrendingUp className="w-3 h-3 text-success" />
              )}
              <span className={`text-xs font-medium ${stat.negative ? "text-destructive" : "text-success"}`}>
                {stat.trend}
              </span>
              <span className="text-xs text-muted-foreground ml-1">vs last week</span>
            </div>
          </div>
        ))}
      </div>

      {/* Recent Activity */}
      <div className="bg-card rounded-xl border border-border p-6">
        <h2 className="text-lg font-semibold font-display text-card-foreground mb-4">Recent Activity</h2>
        <div className="space-y-4">
          {recentActivity.map((activity, i) => (
            <div key={i} className="flex items-start justify-between pb-4 border-b border-border last:border-0 last:pb-0">
              <div>
                <p className="text-sm font-medium text-card-foreground">{activity.action}</p>
                <p className="text-sm text-muted-foreground">{activity.item}</p>
              </div>
              <span className="text-xs text-muted-foreground whitespace-nowrap ml-4">{activity.time}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
