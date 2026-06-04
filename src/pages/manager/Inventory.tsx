import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { Plus, Search, Pencil, Trash2 } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, InventoryRow, LotRow, NewInventoryProductIn, PagedResponse } from "@/lib/api";
import { PaginationControls } from "@/components/ui/pagination-controls";

const SUBCATEGORIES = ["Cárnicos", "Lácteos", "Verduras", "Granos", "Condimentos", "Bebidas", "Otro"];
const UNITS = ["g", "ml", "un"];

const EMPTY_NEW: NewInventoryProductIn = {
  name: "",
  subcategory: "",
  unit: "g",
  initial_quantity: 0,
  min_stock: 0,
  inventory_type: "consumable",
  provider_name: "",
};

const statusColor = (s: string) => {
  if (s === "OK") return "bg-success/10 text-success border-success/20";
  if (s === "Low") return "bg-warning/10 text-warning border-warning/20";
  return "bg-muted text-muted-foreground";
};

const PAGE_SIZE = 20;

const Inventory = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [outerTab, setOuterTab] = useState("consumable");
  const [ncTab, setNcTab] = useState<"tool" | "equipment">("tool");
  const [itemsPage, setItemsPage] = useState(1);
  const [lotsPage, setLotsPage] = useState(1);
  const [editingLot, setEditingLot] = useState<LotRow | null>(null);
  const [lotForm, setLotForm] = useState({ quantity_remaining: 0, location: "vault" });
  const [addOpen, setAddOpen] = useState(false);
  const [newProduct, setNewProduct] = useState<NewInventoryProductIn>(EMPTY_NEW);
  const [confirmDelete, setConfirmDelete] = useState<InventoryRow | null>(null);

  const activeTypeFilter = outerTab === "consumable" ? "consumable" : outerTab === "non-consumable" ? ncTab : null;

  const { data: itemsData, isLoading } = useQuery<PagedResponse<InventoryRow>>({
    queryKey: ["inventory", itemsPage, search, activeTypeFilter],
    queryFn: () => api.inventory.listPaged(itemsPage, PAGE_SIZE, search || undefined, activeTypeFilter ?? undefined),
    enabled: outerTab !== "lots",
  });
  const items = itemsData?.items ?? [];
  const itemsTotal = itemsData?.total ?? 0;

  const { data: lotsData } = useQuery<PagedResponse<LotRow>>({
    queryKey: ["inventory-lots", lotsPage, search],
    queryFn: () => api.inventory.lotsPaged(lotsPage, PAGE_SIZE, search || undefined),
    enabled: outerTab === "lots",
  });
  const lots = lotsData?.items ?? [];
  const lotsTotal = lotsData?.total ?? 0;

  const handleSearch = (v: string) => { setSearch(v); setItemsPage(1); setLotsPage(1); };
  const handleOuterTab = (v: string) => { setOuterTab(v); setItemsPage(1); };
  const handleNcTab = (v: string) => { setNcTab(v as "tool" | "equipment"); setItemsPage(1); };

  const createProduct = useMutation({
    mutationFn: (data: NewInventoryProductIn) => api.inventory.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["inventory"] });
      qc.invalidateQueries({ queryKey: ["inventory-lots"] });
      qc.invalidateQueries({ queryKey: ["stock-summary"] });
      qc.invalidateQueries({ queryKey: ["products"] });
      setAddOpen(false);
      setNewProduct(EMPTY_NEW);
      toast({ title: "Producto agregado" });
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const deleteInventory = useMutation({
    mutationFn: (id: string) => api.inventory.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["inventory"] });
      qc.invalidateQueries({ queryKey: ["inventory-lots"] });
      qc.invalidateQueries({ queryKey: ["stock-summary"] });
      toast({ title: "Producto eliminado" });
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const submitNewProduct = () => {
    if (!newProduct.name.trim() || !newProduct.subcategory) return;
    createProduct.mutate({
      ...newProduct,
      name: newProduct.name.trim(),
      provider_name: newProduct.provider_name?.trim() || undefined,
    });
  };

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

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Inventario</h1>
          <p className="text-muted-foreground mt-1">Materia prima y elementos no consumibles</p>
        </div>
        <Button onClick={() => { setNewProduct(EMPTY_NEW); setAddOpen(true); }}>
          <Plus className="w-4 h-4 mr-2" />Agregar producto
        </Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Buscar inventario..." value={search} onChange={(e) => handleSearch(e.target.value)} className="pl-10" />
      </div>

      <Tabs value={outerTab} onValueChange={handleOuterTab}>
        <TabsList>
          <TabsTrigger value="consumable">Materia Prima</TabsTrigger>
          <TabsTrigger value="non-consumable">No Consumibles</TabsTrigger>
          <TabsTrigger value="lots">Lotes</TabsTrigger>
        </TabsList>

        <TabsContent value="consumable" className="mt-4 space-y-3">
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
                  <TableHead className="w-14" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">Cargando...</TableCell></TableRow>
                ) : items.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">No se encontraron resultados.</TableCell></TableRow>
                ) : (
                  items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.name}</TableCell>
                      <TableCell>{item.vault_quantity.toLocaleString("es-CO")}</TableCell>
                      <TableCell>{item.process_quantity.toLocaleString("es-CO")}</TableCell>
                      <TableCell className="font-semibold">{item.quantity.toLocaleString("es-CO")}</TableCell>
                      <TableCell className="text-muted-foreground">{item.min_stock}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={statusColor(item.status)}>{item.status}</Badge>
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:text-destructive"
                          onClick={() => setConfirmDelete(item)}
                          aria-label="Eliminar producto"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <PaginationControls page={itemsPage} total={itemsTotal} pageSize={PAGE_SIZE} onChange={setItemsPage} />
        </TabsContent>

        <TabsContent value="non-consumable" className="mt-4">
          <Tabs value={ncTab} onValueChange={handleNcTab}>
            <TabsList>
              <TabsTrigger value="tool">Utensilios</TabsTrigger>
              <TabsTrigger value="equipment">Inmuebles</TabsTrigger>
            </TabsList>
            <TabsContent value={ncTab} className="mt-4 space-y-3">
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
                    {isLoading ? (
                      <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground">Cargando...</TableCell></TableRow>
                    ) : items.length === 0 ? (
                      <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground">No se encontraron resultados.</TableCell></TableRow>
                    ) : (
                      items.map((item) => (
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
              <PaginationControls page={itemsPage} total={itemsTotal} pageSize={PAGE_SIZE} onChange={setItemsPage} />
            </TabsContent>
          </Tabs>
        </TabsContent>

        <TabsContent value="lots" className="mt-4 space-y-3">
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
                {lots.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">No se encontraron resultados.</TableCell></TableRow>
                ) : (
                  lots.map((lot) => (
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
          <PaginationControls page={lotsPage} total={lotsTotal} pageSize={PAGE_SIZE} onChange={setLotsPage} />
        </TabsContent>
      </Tabs>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Nuevo producto</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <label className="text-sm font-medium">Nombre del producto *</label>
              <Input className="mt-1"
                value={newProduct.name}
                onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium">Subcategoría *</label>
              <Select
                value={newProduct.subcategory || ""}
                onValueChange={(v) => setNewProduct({ ...newProduct, subcategory: v })}
              >
                <SelectTrigger className="mt-1"><SelectValue placeholder="Seleccionar..." /></SelectTrigger>
                <SelectContent>
                  {SUBCATEGORIES.map((s) => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-sm font-medium">Unidad *</label>
                <Select
                  value={newProduct.unit || "g"}
                  onValueChange={(v) => setNewProduct({ ...newProduct, unit: v })}
                >
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {UNITS.map((u) => (
                      <SelectItem key={u} value={u}>{u}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium">Stock inicial *</label>
                <Input className="mt-1" type="number" min="0" step="0.01"
                  value={newProduct.initial_quantity ?? 0}
                  onChange={(e) => setNewProduct({ ...newProduct, initial_quantity: parseFloat(e.target.value) || 0 })} />
              </div>
              <div>
                <label className="text-sm font-medium">Stock mínimo *</label>
                <Input className="mt-1" type="number" min="0" step="0.01"
                  value={newProduct.min_stock ?? 0}
                  onChange={(e) => setNewProduct({ ...newProduct, min_stock: parseFloat(e.target.value) || 0 })} />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">Proveedor (opcional)</label>
              <Input className="mt-1"
                value={newProduct.provider_name ?? ""}
                onChange={(e) => setNewProduct({ ...newProduct, provider_name: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancelar</Button>
            <Button onClick={submitNewProduct} disabled={createProduct.isPending || !newProduct.name.trim() || !newProduct.subcategory}>
              {createProduct.isPending ? "Guardando..." : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!confirmDelete} onOpenChange={(v) => !v && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar producto?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará <strong>{confirmDelete?.name}</strong> y todos sus lotes. Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (confirmDelete) deleteInventory.mutate(confirmDelete.id);
                setConfirmDelete(null);
              }}
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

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
