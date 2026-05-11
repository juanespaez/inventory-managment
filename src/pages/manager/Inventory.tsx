import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Search, Pencil } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, InventoryRow, LotRow } from "@/lib/api";

const statusColor = (s: string) => {
  if (s === "OK") return "bg-success/10 text-success border-success/20";
  if (s === "Low") return "bg-warning/10 text-warning border-warning/20";
  return "bg-muted text-muted-foreground";
};

const Inventory = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [editingLot, setEditingLot] = useState<LotRow | null>(null);
  const [lotForm, setLotForm] = useState({ quantity_remaining: 0, location: "vault" });

  const { data: items = [], isLoading } = useQuery<InventoryRow[]>({
    queryKey: ["inventory"],
    queryFn: () => api.inventory.list(),
  });

  const { data: lots = [] } = useQuery<LotRow[]>({
    queryKey: ["inventory-lots"],
    queryFn: () => api.inventory.lots(),
  });

  const updateLot = useMutation({
    mutationFn: (data: { quantity_remaining: number; location?: string }) =>
      api.inventory.updateLot(editingLot!.id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["inventory"] });
      qc.invalidateQueries({ queryKey: ["inventory-lots"] });
      setEditingLot(null);
      toast({ title: "Lote actualizado" });
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const openLotEdit = (lot: LotRow) => {
    setEditingLot(lot);
    setLotForm({ quantity_remaining: lot.quantity_remaining, location: lot.location });
  };

  const filterBy = (type: string) =>
    items
      .filter((i) => i.type === type)
      .filter((i) => i.name.toLowerCase().includes(search.toLowerCase()));

  const filteredLots = lots.filter((l) =>
    l.product.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Inventario</h1>
          <p className="text-muted-foreground mt-1">Materia prima y elementos no consumibles</p>
        </div>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Buscar inventario..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
      </div>

      <Tabs defaultValue="consumable">
        <TabsList>
          <TabsTrigger value="consumable">Materia Prima</TabsTrigger>
          <TabsTrigger value="non-consumable">No Consumibles</TabsTrigger>
          <TabsTrigger value="lots">Lotes</TabsTrigger>
        </TabsList>

        <TabsContent value="consumable" className="mt-4">
          <div className="bg-card rounded-xl border border-border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Producto</TableHead>
                  <TableHead>Bodega</TableHead>
                  <TableHead>Proceso</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Min. Stock</TableHead>
                  <TableHead>Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">Cargando...</TableCell></TableRow>
                ) : filterBy("consumable").length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">No se encontraron resultados.</TableCell></TableRow>
                ) : (
                  filterBy("consumable").map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.name}</TableCell>
                      <TableCell>{item.vault_quantity.toLocaleString("es-CO")}</TableCell>
                      <TableCell>{item.process_quantity.toLocaleString("es-CO")}</TableCell>
                      <TableCell className="font-semibold">{item.quantity.toLocaleString("es-CO")}</TableCell>
                      <TableCell className="text-muted-foreground">{item.min_stock}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={statusColor(item.status)}>{item.status}</Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="non-consumable" className="mt-4">
          <Tabs defaultValue="tool">
            <TabsList>
              <TabsTrigger value="tool">Utensilios</TabsTrigger>
              <TabsTrigger value="equipment">Inmuebles</TabsTrigger>
            </TabsList>

            {(["tool", "equipment"] as const).map((kind) => (
              <TabsContent key={kind} value={kind} className="mt-4">
                <div className="bg-card rounded-xl border border-border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Item</TableHead>
                        <TableHead>Cantidad</TableHead>
                        <TableHead>Condición</TableHead>
                        <TableHead>Estado</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filterBy(kind).length === 0 ? (
                        <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground">No se encontraron resultados.</TableCell></TableRow>
                      ) : (
                        filterBy(kind).map((item) => (
                          <TableRow key={item.id}>
                            <TableCell className="font-medium">{item.name}</TableCell>
                            <TableCell>{item.quantity}</TableCell>
                            <TableCell className="text-muted-foreground">{item.condition ?? "—"}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className={statusColor(item.status)}>{item.status}</Badge>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </TabsContent>

        <TabsContent value="lots" className="mt-4">
          <div className="bg-card rounded-xl border border-border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Producto</TableHead>
                  <TableHead>Ubicación</TableHead>
                  <TableHead className="text-right">Cantidad</TableHead>
                  <TableHead className="text-right">Costo unit.</TableHead>
                  <TableHead>Recibido</TableHead>
                  <TableHead className="w-14" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLots.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">No se encontraron resultados.</TableCell></TableRow>
                ) : (
                  filteredLots.map((lot) => (
                    <TableRow key={lot.id} className="hover:bg-muted/50">
                      <TableCell className="font-medium">{lot.product}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={lot.location === "vault" ? "bg-primary/10 text-primary border-primary/20" : "bg-warning/10 text-warning border-warning/20"}>
                          {lot.location === "vault" ? "Bodega" : "Proceso"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-semibold">{lot.quantity_remaining.toLocaleString("es-CO")}</TableCell>
                      <TableCell className="text-right text-muted-foreground">${lot.unit_cost.toLocaleString("es-CO")}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(lot.received_at).toLocaleDateString("es-CO")}
                      </TableCell>
                      <TableCell>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openLotEdit(lot)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={!!editingLot} onOpenChange={(v) => !v && setEditingLot(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Editar lote — {editingLot?.product}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <label className="text-sm font-medium">Cantidad restante</label>
              <Input className="mt-1" type="number" min="0" step="0.01"
                value={lotForm.quantity_remaining}
                onChange={(e) => setLotForm({ ...lotForm, quantity_remaining: parseFloat(e.target.value) || 0 })} />
            </div>
            <div>
              <label className="text-sm font-medium">Ubicación</label>
              <Select value={lotForm.location} onValueChange={(v) => setLotForm({ ...lotForm, location: v })}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="vault">Bodega</SelectItem>
                  <SelectItem value="process">Proceso</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingLot(null)}>Cancelar</Button>
            <Button onClick={() => updateLot.mutate(lotForm)} disabled={updateLot.isPending}>
              {updateLot.isPending ? "Guardando..." : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Inventory;
