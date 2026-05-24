import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, AuditEntry } from "@/lib/api";

const ENTITY_LABELS: Record<string, string> = {
  recipe: "Receta",
  recipe_ingredient: "Ingrediente",
  inventory: "Inventario",
  cost: "Costo",
  product: "Producto",
  notification: "Notificación",
};

const ACTION_COLOR: Record<string, string> = {
  DELETE: "bg-destructive/10 text-destructive",
  DEACTIVATE: "bg-warning/10 text-warning",
  UPDATE: "bg-primary/10 text-primary",
  CREATE: "bg-success/10 text-success",
};

const formatDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleString("es-CO", {
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    });
  } catch {
    return iso;
  }
};

const AuditLog = () => {
  const [entityFilter, setEntityFilter] = useState<string>("all");

  const { data: entries = [], isLoading } = useQuery<AuditEntry[]>({
    queryKey: ["audit", entityFilter],
    queryFn: () => api.audit.list({
      limit: 200,
      ...(entityFilter !== "all" ? { entity_type: entityFilter } : {}),
    }),
  });

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Auditoría</h1>
          <p className="text-muted-foreground mt-1">Registro de eliminaciones y cambios sensibles</p>
        </div>
        <Select value={entityFilter} onValueChange={setEntityFilter}>
          <SelectTrigger className="w-full sm:w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los módulos</SelectItem>
            {Object.entries(ENTITY_LABELS).map(([k, v]) => (
              <SelectItem key={k} value={k}>{v}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="bg-card rounded-xl border border-border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha y hora</TableHead>
              <TableHead>Usuario</TableHead>
              <TableHead>Acción</TableHead>
              <TableHead>Módulo</TableHead>
              <TableHead>Registro</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">Cargando...</TableCell></TableRow>
            ) : entries.length === 0 ? (
              <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">No se encontraron resultados.</TableCell></TableRow>
            ) : (
              entries.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="text-sm text-muted-foreground tabular-nums whitespace-nowrap">
                    {formatDate(e.created_at)}
                  </TableCell>
                  <TableCell>
                    <div className="text-sm font-medium">{e.username}</div>
                    {e.user_role && <div className="text-[11px] text-muted-foreground capitalize">{e.user_role}</div>}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={ACTION_COLOR[e.action] ?? "bg-muted text-muted-foreground"}>
                      {e.action}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm">{ENTITY_LABELS[e.entity_type] ?? e.entity_type}</TableCell>
                  <TableCell className="text-sm">{e.label ?? e.entity_id ?? "—"}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};

export default AuditLog;
