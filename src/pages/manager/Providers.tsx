import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Plus, Search, Truck, Pencil, Trash2 } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, ProviderRow, ProviderIn, PagedResponse } from "@/lib/api";
import CategoryCombobox from "@/components/CategoryCombobox";
import { PaginationControls } from "@/components/ui/pagination-controls";

const EMPTY: ProviderIn = { name: "", contact: "", email: "", address: "", category: "", status: "active" };
const PAGE_SIZE = 20;

const Providers = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ProviderRow | null>(null);
  const [form, setForm] = useState<ProviderIn>(EMPTY);
  const [confirmDelete, setConfirmDelete] = useState<ProviderRow | null>(null);

  const { data, isLoading } = useQuery<PagedResponse<ProviderRow>>({
    queryKey: ["providers", page, search],
    queryFn: () => api.providers.listPaged(page, PAGE_SIZE, search || undefined),
  });
  const providers = data?.items ?? [];
  const providersTotal = data?.total ?? 0;

  const invalidate = () => qc.invalidateQueries({ queryKey: ["providers"] });

  const create = useMutation({
    mutationFn: (data: ProviderIn) => api.providers.create(data),
    onSuccess: () => { invalidate(); setOpen(false); toast({ title: "Proveedor creado" }); },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const update = useMutation({
    mutationFn: (data: ProviderIn) => api.providers.update(editing!.id, data),
    onSuccess: () => { invalidate(); setOpen(false); toast({ title: "Proveedor actualizado" }); },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const deactivate = useMutation({
    mutationFn: (id: string) => api.providers.deactivate(id),
    onSuccess: () => { invalidate(); toast({ title: "Proveedor desactivado" }); },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const openCreate = () => { setEditing(null); setForm(EMPTY); setOpen(true); };
  const openEdit = (p: ProviderRow) => {
    setEditing(p);
    setForm({ name: p.name, contact: p.contact ?? "", email: p.email ?? "", address: p.address ?? "", category: p.category ?? "", status: p.status });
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
          <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Proveedores</h1>
          <p className="text-muted-foreground mt-1">Gestionar proveedores</p>
        </div>
        <Button onClick={openCreate}><Plus className="w-4 h-4 mr-2" />Agregar proveedor</Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Buscar proveedores..." value={search} onChange={(e) => handleSearch(e.target.value)} className="pl-10" />
      </div>

      <div className="bg-card rounded-xl border border-border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Proveedor</TableHead>
              <TableHead>Categoría</TableHead>
              <TableHead className="hidden md:table-cell">Contacto</TableHead>
              <TableHead className="hidden md:table-cell">Email</TableHead>
              <TableHead className="hidden lg:table-cell">Dirección</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="w-20" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">Cargando...</TableCell></TableRow>
            ) : providers.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">No se encontraron resultados.</TableCell></TableRow>
            ) : (
              providers.map((provider) => (
                <TableRow key={provider.id} className="hover:bg-muted/50">
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2">
                      <Truck className="w-4 h-4 text-muted-foreground hidden sm:block" />
                      {provider.name}
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{provider.category ?? "—"}</TableCell>
                  <TableCell className="hidden md:table-cell text-muted-foreground">{provider.contact ?? "—"}</TableCell>
                  <TableCell className="hidden md:table-cell text-muted-foreground">{provider.email ?? "—"}</TableCell>
                  <TableCell className="hidden lg:table-cell text-muted-foreground">{provider.address ?? "—"}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={provider.status === "active" ? "bg-success/10 text-success border-success/20" : "bg-muted text-muted-foreground"}>
                      {provider.status === "active" ? "Activo" : "Inactivo"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(provider)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => setConfirmDelete(provider)}>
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
      <PaginationControls page={page} total={providersTotal} pageSize={PAGE_SIZE} onChange={setPage} />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar proveedor" : "Nuevo proveedor"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <label className="text-sm font-medium">Nombre *</label>
              <Input className="mt-1" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium">Categoría</label>
              <CategoryCombobox
                entityType="provider"
                value={form.category ?? ""}
                onChange={(v) => setForm({ ...form, category: v })}
                className="mt-1 h-10 text-sm"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Contacto</label>
              <Input className="mt-1" value={form.contact ?? ""} onChange={(e) => setForm({ ...form, contact: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium">Email</label>
              <Input className="mt-1" type="email" value={form.email ?? ""} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium">Dirección</label>
              <Input className="mt-1" value={form.address ?? ""} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium">Estado</label>
              <Select value={form.status ?? "active"} onValueChange={(v) => setForm({ ...form, status: v })}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Activo</SelectItem>
                  <SelectItem value="inactive">Inactivo</SelectItem>
                </SelectContent>
              </Select>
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
            <AlertDialogTitle>¿Eliminar proveedor?</AlertDialogTitle>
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

export default Providers;
