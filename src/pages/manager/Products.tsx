import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { Plus, Search, Pencil, Trash2 } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, ProductRow, ProductIn, PagedResponse } from "@/lib/api";
import CategoryCombobox from "@/components/CategoryCombobox";
import { PaginationControls } from "@/components/ui/pagination-controls";

const statusColor = (s: string) => {
  if (s === "In Stock") return "bg-success/10 text-success border-success/20";
  if (s === "Low Stock") return "bg-warning/10 text-warning border-warning/20";
  return "bg-destructive/10 text-destructive border-destructive/20";
};

const statusLabel = (s: string) => {
  if (s === "In Stock") return "En stock";
  if (s === "Low Stock") return "Bajo stock";
  return "Agotado";
};

const EMPTY: ProductIn = { name: "", category: "", price_per_unit: 0, price_per_gram: 0, quantity_purchased_kg: 0, status: "active" };
const PAGE_SIZE = 20;

const Products = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ProductRow | null>(null);
  const [form, setForm] = useState<ProductIn>(EMPTY);
  const [confirmDelete, setConfirmDelete] = useState<ProductRow | null>(null);

  const { data, isLoading } = useQuery<PagedResponse<ProductRow>>({
    queryKey: ["products", page, search],
    queryFn: () => api.products.listPaged(page, PAGE_SIZE, search || undefined),
  });
  const products = data?.items ?? [];
  const productsTotal = data?.total ?? 0;

  const invalidate = () => qc.invalidateQueries({ queryKey: ["products"] });

  const create = useMutation({
    mutationFn: (data: ProductIn) => api.products.create(data),
    onSuccess: () => { invalidate(); setOpen(false); toast({ title: "Producto creado" }); },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const update = useMutation({
    mutationFn: (data: ProductIn) => api.products.update(editing!.id, data),
    onSuccess: () => { invalidate(); setOpen(false); toast({ title: "Producto actualizado" }); },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const deactivate = useMutation({
    mutationFn: (id: string) => api.products.deactivate(id),
    onSuccess: () => { invalidate(); toast({ title: "Producto desactivado" }); },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const openCreate = () => { setEditing(null); setForm(EMPTY); setOpen(true); };
  const openEdit = (p: ProductRow) => {
    setEditing(p);
    setForm({
      name: p.name,
      category: p.category ?? "",
      price_per_unit: p.price_per_unit,
      price_per_gram: p.price_per_gram,
      quantity_purchased_kg: p.quantity_purchased_kg,
      status: p.status,
    });
    setOpen(true);
  };

  const handleSubmit = () => {
    if (!form.name.trim()) return;
    editing ? update.mutate(form) : create.mutate(form);
  };

  const isPending = create.isPending || update.isPending;
  const handleSearch = (v: string) => { setSearch(v); setPage(1); };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Productos</h1>
          <p className="text-muted-foreground mt-1">Catálogo de ingredientes</p>
        </div>
        <Button onClick={openCreate}><Plus className="w-4 h-4 mr-2" />Agregar producto</Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Buscar productos..." value={search} onChange={(e) => handleSearch(e.target.value)} className="pl-10" />
      </div>

      <div className="bg-card rounded-xl border border-border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Producto</TableHead>
              <TableHead>Categoría</TableHead>
              <TableHead>Unidad</TableHead>
              <TableHead>Stock actual</TableHead>
              <TableHead>Precio/gr</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="w-20" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">Cargando...</TableCell></TableRow>
            ) : products.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">No se encontraron resultados.</TableCell></TableRow>
            ) : (
              products.map((p) => (
                <TableRow key={p.id} className="hover:bg-muted/50">
                  <TableCell className="font-medium">{p.name}</TableCell>
                  <TableCell className="text-muted-foreground">{p.category ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{p.unit_abbr ?? "—"}</TableCell>
                  <TableCell>{p.current_stock.toLocaleString("es-CO")}</TableCell>
                  <TableCell>${p.price_per_gram.toLocaleString("es-CO")}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={statusColor(p.stock_status)}>
                      {statusLabel(p.stock_status)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(p)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => setConfirmDelete(p)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <PaginationControls page={page} total={productsTotal} pageSize={PAGE_SIZE} onChange={setPage} />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar producto" : "Nuevo producto"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <label className="text-sm font-medium">Nombre *</label>
              <Input className="mt-1" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium">Categoría</label>
              <CategoryCombobox
                entityType="product"
                value={form.category ?? ""}
                onChange={(v) => setForm({ ...form, category: v })}
                className="mt-1 h-10 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium">Precio/unidad</label>
                <Input className="mt-1" type="number" min="0" step="0.01"
                  value={form.price_per_unit || ""}
                  onChange={(e) => setForm({ ...form, price_per_unit: parseFloat(e.target.value) || 0 })} />
              </div>
              <div>
                <label className="text-sm font-medium">Precio/gramo</label>
                <Input className="mt-1" type="number" min="0" step="0.0001"
                  value={form.price_per_gram || ""}
                  onChange={(e) => setForm({ ...form, price_per_gram: parseFloat(e.target.value) || 0 })} />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">Cantidad comprada (kg)</label>
              <Input className="mt-1" type="number" min="0" step="0.01"
                value={form.quantity_purchased_kg || ""}
                onChange={(e) => setForm({ ...form, quantity_purchased_kg: parseFloat(e.target.value) || 0 })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={handleSubmit} disabled={isPending || !form.name.trim()}>
              {isPending ? "Guardando..." : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog open={!!confirmDelete} onOpenChange={(v) => !v && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar producto?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará <strong>{confirmDelete?.name}</strong>. Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => { if (confirmDelete) deactivate.mutate(confirmDelete.id); setConfirmDelete(null); }}
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Products;
