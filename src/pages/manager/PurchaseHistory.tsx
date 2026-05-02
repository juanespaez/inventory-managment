import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Search, Package, TrendingUp } from "lucide-react";
import { api, PurchaseRow, ProviderSummary } from "@/lib/api";

const statusVariant: Record<string, "default" | "secondary" | "destructive"> = {
  pagado: "default",
  pendiente: "secondary",
  cancelado: "destructive",
};

const PurchaseHistory = () => {
  const [search, setSearch] = useState("");
  const [selectedProvider, setSelectedProvider] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");

  const { data: purchases = [], isLoading } = useQuery<PurchaseRow[]>({
    queryKey: ["purchases"],
    queryFn: () => api.purchases.list(),
  });

  const { data: summaries = [] } = useQuery<ProviderSummary[]>({
    queryKey: ["provider-summary"],
    queryFn: () => api.purchases.providerSummary(),
  });

  const filtered = purchases.filter((p) => {
    const matchSearch =
      p.product.toLowerCase().includes(search.toLowerCase()) ||
      (p.provider ?? "").toLowerCase().includes(search.toLowerCase());
    const matchProvider = selectedProvider === "all" || p.provider === selectedProvider;
    const matchStatus = selectedStatus === "all" || p.status === selectedStatus;
    return matchSearch && matchProvider && matchStatus;
  });

  const totalFiltered = filtered.reduce((sum, p) => sum + p.total, 0);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Historial de compras</h1>
          <p className="text-muted-foreground mt-1">Registro de compras por proveedor</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {summaries.map((prov) => (
          <div
            key={prov.provider_id}
            onClick={() => setSelectedProvider(selectedProvider === prov.name ? "all" : prov.name)}
            className={`stat-card cursor-pointer transition-all border-2 ${
              selectedProvider === prov.name ? "border-primary" : "border-transparent"
            }`}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-muted-foreground">{prov.name}</p>
                <p className="text-2xl font-bold font-display text-foreground mt-1">
                  ${prov.total_amount.toLocaleString("es-CO")}
                </p>
              </div>
              <div className="p-2 rounded-lg bg-primary/10">
                <Package className="w-5 h-5 text-primary" />
              </div>
            </div>
            <div className="mt-3 flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-success" />
              <span className="text-xs font-medium text-success">{prov.total_purchases} compras</span>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-card rounded-xl border border-border p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por producto o proveedor..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={selectedProvider} onValueChange={setSelectedProvider}>
            <SelectTrigger className="w-full sm:w-52">
              <SelectValue placeholder="Proveedor" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los proveedores</SelectItem>
              {summaries.map((p) => (
                <SelectItem key={p.provider_id} value={p.name}>{p.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={selectedStatus} onValueChange={setSelectedStatus}>
            <SelectTrigger className="w-full sm:w-40">
              <SelectValue placeholder="Estado" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="pagado">Pagado</SelectItem>
              <SelectItem value="pendiente">Pendiente</SelectItem>
              <SelectItem value="cancelado">Cancelado</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="bg-card rounded-xl border border-border overflow-hidden">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <p className="text-sm text-muted-foreground">{filtered.length} registros</p>
          <p className="font-semibold text-card-foreground">
            Total: <span className="text-primary">${totalFiltered.toLocaleString("es-CO")}</span>
          </p>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Proveedor</TableHead>
                <TableHead>Producto</TableHead>
                <TableHead className="text-right">Cantidad</TableHead>
                <TableHead className="text-right">P. Unit.</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Estado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">Cargando...</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">No se encontraron resultados.</TableCell></TableRow>
              ) : (
                filtered.map((p) => (
                  <TableRow key={p.id} className="hover:bg-muted/50">
                    <TableCell className="text-sm text-muted-foreground">{p.date}</TableCell>
                    <TableCell className="font-medium text-sm">{p.provider ?? "—"}</TableCell>
                    <TableCell className="text-sm">{p.product}</TableCell>
                    <TableCell className="text-right text-sm">{p.quantity.toLocaleString("es-CO")}</TableCell>
                    <TableCell className="text-right text-sm">${p.unit_price.toLocaleString("es-CO")}</TableCell>
                    <TableCell className="text-right font-semibold">${p.total.toLocaleString("es-CO")}</TableCell>
                    <TableCell>
                      <Badge variant={statusVariant[p.status] ?? "secondary"}>{p.status}</Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
};

export default PurchaseHistory;
