import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Search, Package, TrendingUp, Plus } from "lucide-react";
import { api, PurchaseRow, ProviderSummary, PurchaseIn, PagedResponse } from "@/lib/api";
import { PaginationControls } from "@/components/ui/pagination-controls";

const statusVariant: Record<string, "default" | "secondary" | "destructive"> = {
  pagado: "default",
  pendiente: "secondary",
  cancelado: "destructive",
};

const EMPTY_FORM: PurchaseIn = { product_id: "", provider_id: "", quantity: 0, unit_price: 0, status: "pendiente", date: "" };
const PAGE_SIZE = 20;

const PurchaseHistory = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [selectedProvider, setSelectedProvider] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<PurchaseIn>(EMPTY_FORM);

  const { data, isLoading } = useQuery<PagedResponse<PurchaseRow>>({
    queryKey: ["purchases", page, search, selectedProvider, selectedStatus],
    queryFn: () => api.purchases.listPaged(page, PAGE_SIZE, {
      search: search || undefined,
      provider_id: selectedProvider !== "all" ? selectedProvider : undefined,
      status: selectedStatus !== "all" ? selectedStatus : undefined,
    }),
  });
  const purchases = data?.items ?? [];
  const purchasesTotal = data?.total ?? 0;

  const { data: summaries = [] } = useQuery<ProviderSummary[]>({
    queryKey: ["provider-summary"],
    queryFn: () => api.purchases.providerSummary(),
  });

  const { data: providers = [] } = useQuery({
    queryKey: ["providers"],
    queryFn: () => api.providers.list(),
    enabled: open,
  });

  const { data: products = [] } = useQuery({
    queryKey: ["products"],
    queryFn: () => api.products.list(),
    enabled: open,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["purchases"] });
    qc.invalidateQueries({ queryKey: ["provider-summary"] });
    qc.invalidateQueries({ queryKey: ["inventory"] });
  };

  const create = useMutation({
    mutationFn: (data: PurchaseIn) => api.purchases.create(data),
    onSuccess: () => { invalidate(); setOpen(false); setForm(EMPTY_FORM); toast({ title: "Compra registrada" }); },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.purchases.updateStatus(id, status),
    onSuccess: () => { invalidate(); toast({ title: "Estado actualizado" }); },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const pageTotal = purchases.reduce((sum, p) => sum + p.total, 0);

  const handleSearch = (v: string) => { setSearch(v); setPage(1); };
  const handleProviderChange = (v: string) => { setSelectedProvider(v); setPage(1); };
  const handleStatusChange = (v: string) => { setSelectedStatus(v); setPage(1); };

  const handleSubmit = () => {
    if (!form.product_id || form.quantity <= 0 || form.unit_price <= 0) return;
    create.mutate({ ...form, provider_id: form.provider_id || undefined });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Historial de compras</h1>
          <p className="text-muted-foreground mt-1">Registro de compras por proveedor</p>
        </div>
        <Button onClick={() => { setForm(EMPTY_FORM); setOpen(true); }}>
          <Plus className="w-4 h-4 mr-2" />Nueva compra
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {summaries.map((prov) => (
          <div
            key={prov.provider_id}
            onClick={() => handleProviderChange(selectedProvider === prov.provider_id ? "all" : prov.provider_id)}
            className={`stat-card cursor-pointer transition-all border-2 ${
              selectedProvider === prov.provider_id ? "border-primary" : "border-transparent"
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
              onChange={(e) => handleSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={selectedProvider} onValueChange={handleProviderChange}>
            <SelectTrigger className="w-full sm:w-52">
              <SelectValue placeholder="Proveedor" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los proveedores</SelectItem>
              {summaries.map((p) => (
                <SelectItem key={p.provider_id} value={p.provider_id}>{p.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={selectedStatus} onValueChange={handleStatusChange}>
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
          <p className="text-sm text-muted-foreground">{purchasesTotal} registros</p>
          <p className="font-semibold text-card-foreground">
            Total página: <span className="text-primary">${pageTotal.toLocaleString("es-CO")}</span>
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
              ) : purchases.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">No se encontraron resultados.</TableCell></TableRow>
              ) : (
                purchases.map((p) => (
                  <TableRow key={p.id} className="hover:bg-muted/50">
                    <TableCell className="text-sm text-muted-foreground">{p.date}</TableCell>
                    <TableCell className="font-medium text-sm">{p.provider ?? "—"}</TableCell>
                    <TableCell className="text-sm">{p.product}</TableCell>
                    <TableCell className="text-right text-sm">{p.quantity.toLocaleString("es-CO")}</TableCell>
                    <TableCell className="text-right text-sm">${p.unit_price.toLocaleString("es-CO")}</TableCell>
                    <TableCell className="text-right font-semibold">${p.total.toLocaleString("es-CO")}</TableCell>
                    <TableCell>
                      {p.status === "pendiente" ? (
                        <div className="flex items-center gap-1">
                          <Badge variant="secondary">pendiente</Badge>
                          <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={() => updateStatus.mutate({ id: p.id, status: "pagado" })}>
                            Pagar
                          </Button>
                        </div>
                      ) : (
                        <Badge variant={statusVariant[p.status] ?? "secondary"}>{p.status}</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
      <PaginationControls page={page} total={purchasesTotal} pageSize={PAGE_SIZE} onChange={setPage} />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Nueva compra</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <label className="text-sm font-medium">Producto *</label>
              <Select value={form.product_id} onValueChange={(v) => setForm({ ...form, product_id: v })}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Seleccionar producto" />
                </SelectTrigger>
                <SelectContent>
                  {products.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium">Proveedor</label>
              <Select value={form.provider_id ?? ""} onValueChange={(v) => setForm({ ...form, provider_id: v })}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Seleccionar proveedor" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Sin proveedor</SelectItem>
                  {providers.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium">Cantidad *</label>
                <Input className="mt-1" type="number" min="0" step="0.01"
                  value={form.quantity || ""}
                  onChange={(e) => setForm({ ...form, quantity: parseFloat(e.target.value) || 0 })} />
              </div>
              <div>
                <label className="text-sm font-medium">Precio unitario *</label>
                <Input className="mt-1" type="number" min="0" step="0.01"
                  value={form.unit_price || ""}
                  onChange={(e) => setForm({ ...form, unit_price: parseFloat(e.target.value) || 0 })} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium">Fecha</label>
                <Input className="mt-1" type="date"
                  value={form.date ?? ""}
                  onChange={(e) => setForm({ ...form, date: e.target.value })} />
              </div>
              <div>
                <label className="text-sm font-medium">Estado</label>
                <Select value={form.status ?? "pendiente"} onValueChange={(v) => setForm({ ...form, status: v })}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pendiente">Pendiente</SelectItem>
                    <SelectItem value="pagado">Pagado</SelectItem>
                    <SelectItem value="cancelado">Cancelado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {form.quantity > 0 && form.unit_price > 0 && (
              <p className="text-sm text-muted-foreground">
                Total: <span className="font-semibold text-foreground">${(form.quantity * form.unit_price).toLocaleString("es-CO")}</span>
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={handleSubmit} disabled={create.isPending || !form.product_id || form.quantity <= 0 || form.unit_price <= 0}>
              {create.isPending ? "Guardando..." : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PurchaseHistory;
