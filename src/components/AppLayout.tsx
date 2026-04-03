import { NavLink } from "@/components/NavLink";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  LayoutDashboard,
  ChefHat,
  DollarSign,
  Package,
  Bell,
  Warehouse,
  Truck,
  BarChart3,
  Calculator,
  ShoppingCart,
  LogOut,
  UtensilsCrossed,
  Menu,
  History,
  BarChart2,
  Upload,
  Flame,
  ClipboardList,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Outlet } from "react-router-dom";

const managerNavItems = [
  { title: "Dashboard",          url: "/dashboard",        icon: LayoutDashboard },
  { title: "Recipes",            url: "/recipes",           icon: ChefHat },
  { title: "Costs",              url: "/costs",             icon: DollarSign },
  { title: "Products",           url: "/products",          icon: Package },
  { title: "Notifications",      url: "/notifications",     icon: Bell },
  { title: "Inventory",          url: "/inventory",         icon: Warehouse },
  { title: "Providers",          url: "/providers",         icon: Truck },
  { title: "Stock",              url: "/stock",             icon: BarChart3 },
  { title: "Plate Calculator",   url: "/plate-calculator",  icon: Calculator },
  { title: "Sales",              url: "/sales",             icon: ShoppingCart },
  { title: "Providers History",  url: "/purchase-history",  icon: History },
  { title: "Statistics",         url: "/statistics",        icon: BarChart2 },
  { title: "Upload Data",        url: "/data-upload",       icon: Upload },
  { title: "Cocina",             url: "/chef",              icon: Flame },
  { title: "Pedidos",            url: "/waiter",            icon: ClipboardList },
];

const chefNavItems = [
  { title: "Cocina", url: "/chef", icon: Flame },
];

const waiterNavItems = [
  { title: "Pedidos", url: "/waiter", icon: ClipboardList },
];

function AppSidebarContent() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const sidebar = useSidebar();
  const collapsed = sidebar.state === "collapsed";

  const navItems =
    user?.role === "chef"
      ? chefNavItems
      : user?.role === "waiter"
      ? waiterNavItems
      : managerNavItems;

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
      <Sidebar className="border-r-0" collapsible="icon">
        <div className="flex items-center gap-3 p-4 border-b border-sidebar-border">
          <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-primary shrink-0">
            <UtensilsCrossed className="w-5 h-5 text-primary-foreground" />
          </div>
          {!collapsed && (
              <div className="overflow-hidden">
                <h2 className="text-sm font-bold font-display text-sidebar-foreground truncate">RestaurantOS</h2>
                <p className="text-xs text-sidebar-foreground/60 truncate capitalize">{user?.role}</p>
              </div>
          )}
        </div>

        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel className="text-sidebar-foreground/40 text-xs uppercase tracking-wider">
              {!collapsed && "Menu"}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {navItems.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton asChild tooltip={item.title}>
                        <NavLink
                            to={item.url}
                            end
                            className="text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent"
                            activeClassName="bg-sidebar-accent text-sidebar-primary font-medium"
                        >
                          <item.icon className="w-4 h-4" />
                          <span>{item.title}</span>
                        </NavLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <div className="mt-auto p-3 border-t border-sidebar-border">
          <Button
              variant="ghost"
              onClick={handleLogout}
              className="w-full justify-start text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent"
          >
            <LogOut className="w-4 h-4 mr-2" />
            {!collapsed && "Sign Out"}
          </Button>
        </div>
      </Sidebar>
  );
}

const AppLayout = () => {
  return (
      <SidebarProvider>
        <div className="min-h-screen flex w-full">
          <AppSidebarContent />
          <div className="flex-1 flex flex-col min-w-0">
            <header className="h-14 border-b border-border bg-card flex items-center px-4 shrink-0">
              <SidebarTrigger>
                <Menu className="w-5 h-5" />
              </SidebarTrigger>
            </header>
            <main className="flex-1 p-4 md:p-6 overflow-auto">
              <Outlet />
            </main>
          </div>
        </div>
      </SidebarProvider>
  );
};

export default AppLayout;