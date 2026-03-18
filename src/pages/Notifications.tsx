import { useState } from "react";
import { Bell, AlertTriangle, Info, CheckCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const typeConfig = {
  warning: { icon: AlertTriangle, color: "text-warning", bg: "bg-warning/10" },
  error: { icon: AlertTriangle, color: "text-destructive", bg: "bg-destructive/10" },
  info: { icon: Info, color: "text-primary", bg: "bg-primary/10" },
  success: { icon: CheckCircle, color: "text-success", bg: "bg-success/10" },
};

const Notifications = () => {
  const [notifications, setNotifications] = useState([
    { id: 1, type: "warning", title: "Low Stock Alert", message: "Olive Oil is below minimum threshold (2L remaining)", time: "5 min ago", read: false },
    { id: 2, type: "warning", title: "Low Stock Alert", message: "Mozzarella running low (3kg remaining)", time: "1 hour ago", read: false },
    { id: 3, type: "error", title: "Out of Stock", message: "Salmon Fillet is out of stock. Reorder needed.", time: "2 hours ago", read: false },
    { id: 4, type: "info", title: "Order Received", message: "Fresh Foods Co. delivery confirmed for tomorrow", time: "3 hours ago", read: true },
    { id: 5, type: "success", title: "Inventory Updated", message: "50kg Tomatoes added to inventory", time: "5 hours ago", read: true },
    { id: 6, type: "info", title: "New Recipe Added", message: "Pasta Carbonara recipe created by Admin", time: "Yesterday", read: true },
  ]);

  const markAsRead = (id: number) => {
    setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const deleteNotification = (id: number) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  return (
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">
              Notifications
            </h1>
            <p className="text-muted-foreground mt-1">
              Stay updated on inventory changes
            </p>
          </div>

          <Badge
              variant="outline"
              className="bg-primary/10 text-primary border-primary/20"
          >
            {notifications.filter((n) => !n.read).length} unread
          </Badge>
        </div>

        {/* List */}
        <div className="space-y-3">
          {notifications.map((notif) => {
            const config = typeConfig[notif.type as keyof typeof typeConfig];
            const Icon = config.icon;

            return (
                <DropdownMenu key={notif.id}>
                  <DropdownMenuTrigger asChild>
                    <div
                        className={`bg-card rounded-xl border p-4 flex items-start gap-4 transition-all cursor-pointer ${
                            notif.read
                                ? "border-border opacity-70"
                                : "border-primary/20 shadow-sm"
                        }`}
                    >
                      {/* Icon */}
                      <div className={`p-2 rounded-lg ${config.bg} shrink-0`}>
                        <Icon className={`w-4 h-4 ${config.color}`} />
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-semibold text-card-foreground">
                            {notif.title}
                          </h3>
                          <span className="text-xs text-muted-foreground whitespace-nowrap">
                        {notif.time}
                      </span>
                        </div>
                        <p className="text-sm text-muted-foreground mt-0.5">
                          {notif.message}
                        </p>
                      </div>
                    </div>
                  </DropdownMenuTrigger>

                  {/* Actions */}
                  <DropdownMenuContent>
                    {!notif.read && (
                        <DropdownMenuItem onClick={() => markAsRead(notif.id)}>
                          Mark as done
                        </DropdownMenuItem>
                    )}
                    <DropdownMenuItem
                        onClick={() => deleteNotification(notif.id)}
                        className="text-destructive"
                    >
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
            );
          })}
        </div>
      </div>
  );
};

export default Notifications;
