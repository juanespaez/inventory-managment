import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Info, CheckCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { api, NotificationRow } from "@/lib/api";

const typeConfig = {
  warning: { icon: AlertTriangle, color: "text-warning", bg: "bg-warning/10" },
  error: { icon: AlertTriangle, color: "text-destructive", bg: "bg-destructive/10" },
  info: { icon: Info, color: "text-primary", bg: "bg-primary/10" },
  success: { icon: CheckCircle, color: "text-success", bg: "bg-success/10" },
};

const Notifications = () => {
  const qc = useQueryClient();
  const [confirmDelete, setConfirmDelete] = useState<NotificationRow | null>(null);

  const { data: notifications = [] } = useQuery<NotificationRow[]>({
    queryKey: ["notifications"],
    queryFn: () => api.notifications.list(),
  });

  const markRead = useMutation({
    mutationFn: (id: string) => api.notifications.markRead(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.notifications.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Notificaciones</h1>
          <p className="text-muted-foreground mt-1">Mantente al tanto de cambios en el inventario</p>
        </div>

        <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20">
          {unreadCount} sin leer
        </Badge>
      </div>

      <div className="space-y-3">
        {notifications.length === 0 ? (
          <p className="text-muted-foreground text-sm">No se encontraron resultados.</p>
        ) : (
          notifications.map((notif) => {
            const config = typeConfig[notif.type as keyof typeof typeConfig] ?? typeConfig.info;
            const Icon = config.icon;

            return (
              <DropdownMenu key={notif.id}>
                <DropdownMenuTrigger asChild>
                  <div
                    className={`bg-card rounded-xl border p-4 flex items-start gap-4 transition-all cursor-pointer ${
                      notif.read ? "border-border opacity-70" : "border-primary/20 shadow-sm"
                    }`}
                  >
                    <div className={`p-2 rounded-lg ${config.bg} shrink-0`}>
                      <Icon className={`w-4 h-4 ${config.color}`} />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-card-foreground">{notif.title}</h3>
                        <span className="text-xs text-muted-foreground whitespace-nowrap">
                          {new Date(notif.created_at).toLocaleString("es-CO", { dateStyle: "short", timeStyle: "short" })}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground mt-0.5">{notif.message}</p>
                    </div>
                  </div>
                </DropdownMenuTrigger>

                <DropdownMenuContent>
                  {!notif.read && (
                    <DropdownMenuItem onClick={() => markRead.mutate(notif.id)}>
                      Marcar como leída
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onClick={() => setConfirmDelete(notif)} className="text-destructive">
                    Eliminar
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            );
          })
        )}
      </div>
      <AlertDialog open={!!confirmDelete} onOpenChange={(v) => !v && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar notificación?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará <strong>{confirmDelete?.title}</strong>. Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => { if (confirmDelete) remove.mutate(confirmDelete.id); setConfirmDelete(null); }}
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Notifications;
