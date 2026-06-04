import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { useToast } from "@/hooks/use-toast";
import { ChefHat, Plus, Search, Warehouse, FlaskConical, Pencil, Trash2, X, Eye, ChevronsUpDown, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { api, RecipeRow, RecipeIn, ProductRow, RecipeDetail, PagedResponse } from "@/lib/api";
import CategoryCombobox from "@/components/CategoryCombobox";
import { PaginationControls } from "@/components/ui/pagination-controls";

const EMPTY: RecipeIn = { name: "", portions: 1, cost_per_plate: 0, category: "" };
const PAGE_SIZE = 12;

const Recipes = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<RecipeRow | null>(null);
  const [form, setForm] = useState<RecipeIn>(EMPTY);
  const [confirmDelete, setConfirmDelete] = useState<RecipeRow | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  // Ingredient picker (only meaningful when editing an existing recipe)
  const [pickProductId, setPickProductId] = useState<string>("");
  const [pickQty, setPickQty] = useState<string>("");
  const [pickerOpen, setPickerOpen] = useState(false);
  // Inline quantity editing: key = ingredient id, value = current input string
  const [editingQty, setEditingQty] = useState<Record<string, string>>({});

  const { data: products = [] } = useQuery<ProductRow[]>({
    queryKey: ["products"],
    queryFn: () => api.products.list(),
  });

  const { data: editingDetail } = useQuery<RecipeDetail>({
    queryKey: ["recipe-detail", editing?.id],
    queryFn: () => api.recipes.get(editing!.id),
    enabled: !!editing,
  });

  const { data: viewingDetail } = useQuery<RecipeDetail>({
    queryKey: ["recipe-detail", viewingId],
    queryFn: () => api.recipes.get(viewingId!),
    enabled: !!viewingId,
  });

  const addIngredient = useMutation({
    mutationFn: ({ recipeId, product_id, quantity }: { recipeId: string; product_id: string; quantity: number }) =>
      api.recipes.addIngredient(recipeId, { product_id, quantity }),
    onSuccess: () => {
      if (editing) qc.invalidateQueries({ queryKey: ["recipe-detail", editing.id] });
      qc.invalidateQueries({ queryKey: ["recipes"] });
      setPickProductId("");
      setPickQty("");
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const removeIngredient = useMutation({
    mutationFn: ({ recipeId, ingredientId }: { recipeId: string; ingredientId: string }) =>
      api.recipes.removeIngredient(recipeId, ingredientId),
    onSuccess: () => {
      if (editing) qc.invalidateQueries({ queryKey: ["recipe-detail", editing.id] });
      qc.invalidateQueries({ queryKey: ["recipes"] });
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const updateIngredient = useMutation({
    mutationFn: ({ recipeId, ingredientId, quantity }: { recipeId: string; ingredientId: string; quantity: number }) =>
      api.recipes.updateIngredient(recipeId, ingredientId, quantity),
    onSuccess: (_data, vars) => {
      if (editing) qc.invalidateQueries({ queryKey: ["recipe-detail", editing.id] });
      setEditingQty((prev) => { const n = { ...prev }; delete n[vars.ingredientId]; return n; });
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const commitQty = (ingredientId: string, raw: string) => {
    const qty = parseFloat(raw);
    if (!editing || isNaN(qty) || qty <= 0) {
      setEditingQty((prev) => { const n = { ...prev }; delete n[ingredientId]; return n; });
      return;
    }
    updateIngredient.mutate({ recipeId: editing.id, ingredientId, quantity: qty });
  };

  const { data, isLoading } = useQuery<PagedResponse<RecipeRow>>({
    queryKey: ["recipes", page, search],
    queryFn: () => api.recipes.listPaged(page, PAGE_SIZE, search || undefined),
  });
  const recipes = data?.items ?? [];
  const recipesTotal = data?.total ?? 0;

  const invalidate = () => qc.invalidateQueries({ queryKey: ["recipes"] });

  const create = useMutation({
    mutationFn: (data: RecipeIn) => api.recipes.create(data),
    onSuccess: () => { invalidate(); setOpen(false); toast({ title: "Receta creada" }); },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const update = useMutation({
    mutationFn: (data: RecipeIn) => api.recipes.update(editing!.id, data),
    onSuccess: () => { invalidate(); setOpen(false); toast({ title: "Receta actualizada" }); },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const deleteRecipe = useMutation({
    mutationFn: (id: string) => api.recipes.delete(id),
    onSuccess: () => { invalidate(); toast({ title: "Receta eliminada" }); },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const openCreate = () => { setEditing(null); setForm(EMPTY); setOpen(true); };
  const openEdit = (r: RecipeRow) => {
    setEditing(r);
    setForm({ name: r.name, portions: r.portions, cost_per_plate: r.cost_per_plate, category: r.category ?? "" });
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
          <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Recetas</h1>
          <p className="text-muted-foreground mt-1">Porciones disponibles por bodega y proceso</p>
        </div>
        <Button onClick={openCreate}><Plus className="w-4 h-4 mr-2" />Agregar receta</Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Buscar recetas..."
          value={search}
          onChange={(e) => handleSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      {isLoading ? (
        <p className="text-muted-foreground text-sm">Cargando recetas...</p>
      ) : (
        <>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {recipes.length === 0 ? (
            <p className="text-muted-foreground text-sm col-span-full">No se encontraron resultados.</p>
          ) : (
            recipes.map((recipe) => (
              <div key={recipe.id} className="stat-card">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <ChefHat className="w-5 h-5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-card-foreground truncate">{recipe.name}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">{recipe.category ?? "Sin categoría"}</p>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setViewingId(recipe.id)} aria-label="Ver receta">
                      <Eye className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(recipe)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => setConfirmDelete(recipe)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{recipe.ingredient_count} ingredientes</span>
                  <span className="font-semibold text-foreground">
                    ${recipe.cost_per_plate.toLocaleString("es-CO")}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-muted/50 px-2 py-1.5">
                    <div className="flex items-center justify-center gap-1 text-muted-foreground mb-0.5">
                      <Warehouse className="w-3 h-3" />
                      <span className="text-[10px]">Bodega</span>
                    </div>
                    <p className="text-sm font-bold text-foreground">{recipe.vault_portions}</p>
                  </div>
                  <div className="rounded-lg bg-muted/50 px-2 py-1.5">
                    <div className="flex items-center justify-center gap-1 text-muted-foreground mb-0.5">
                      <FlaskConical className="w-3 h-3" />
                      <span className="text-[10px]">Proceso</span>
                    </div>
                    <p className="text-sm font-bold text-foreground">{recipe.process_portions}</p>
                  </div>
                  <div className="rounded-lg bg-primary/10 px-2 py-1.5">
                    <div className="flex items-center justify-center gap-1 text-primary mb-0.5">
                      <span className="text-[10px] font-medium">Total</span>
                    </div>
                    <p className="text-sm font-bold text-primary">{recipe.total_portions}</p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
        <PaginationControls page={page} total={recipesTotal} pageSize={PAGE_SIZE} onChange={setPage} />
        </>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar receta" : "Nueva receta"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <label className="text-sm font-medium">Nombre *</label>
              <Input className="mt-1" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium">Categoría</label>
              <CategoryCombobox
                entityType="recipe"
                value={form.category ?? ""}
                onChange={(v) => setForm({ ...form, category: v })}
                className="mt-1 h-10 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium">Porciones</label>
                <Input className="mt-1" type="number" min="1"
                  value={form.portions || 1}
                  onChange={(e) => setForm({ ...form, portions: parseInt(e.target.value) || 1 })} />
              </div>
              <div>
                <label className="text-sm font-medium">Costo por plato</label>
                <Input className="mt-1" type="number" min="0" step="0.01"
                  value={form.cost_per_plate || ""}
                  onChange={(e) => setForm({ ...form, cost_per_plate: parseFloat(e.target.value) || 0 })} />
              </div>
            </div>

            {/* Ingredients — only when editing an existing recipe (we need its id) */}
            {editing && (
              <div className="border-t border-border pt-3 mt-3">
                <label className="text-sm font-medium">Ingredientes</label>
                <div className="mt-2 space-y-2 max-h-40 overflow-y-auto">
                  {(editingDetail?.ingredients ?? []).length === 0 ? (
                    <p className="text-xs text-muted-foreground">Sin ingredientes todavía.</p>
                  ) : (
                    (editingDetail?.ingredients ?? []).map((ing) => (
                      <div key={ing.id} className="flex items-center gap-2 text-sm">
                        <span className="flex-1 truncate">{ing.product_name}</span>
                        {editingQty[ing.id] !== undefined ? (
                          <Input
                            autoFocus
                            className="w-20 h-6 text-xs text-right px-1"
                            type="number"
                            min="0"
                            step="0.1"
                            value={editingQty[ing.id]}
                            onChange={(e) => setEditingQty((prev) => ({ ...prev, [ing.id]: e.target.value }))}
                            onBlur={() => commitQty(ing.id, editingQty[ing.id])}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") commitQty(ing.id, editingQty[ing.id]);
                              if (e.key === "Escape") setEditingQty((prev) => { const n = { ...prev }; delete n[ing.id]; return n; });
                            }}
                          />
                        ) : (
                          <button
                            className="text-muted-foreground tabular-nums hover:text-foreground hover:underline"
                            onClick={() => setEditingQty((prev) => ({ ...prev, [ing.id]: String(ing.quantity) }))}
                            title="Clic para editar"
                          >
                            {ing.quantity} g
                          </button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-muted-foreground hover:text-destructive"
                          onClick={() => removeIngredient.mutate({ recipeId: editing.id, ingredientId: ing.id })}
                          aria-label="Quitar ingrediente"
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))
                  )}
                </div>
                <div className="mt-2 flex gap-2">
                  <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
                    <PopoverTrigger asChild>
                      <Button variant="outline" role="combobox" className="flex-1 h-9 text-sm justify-between font-normal">
                        <span className="truncate">
                          {pickProductId ? (products.find((p) => p.id === pickProductId)?.name ?? "Ingrediente") : "Ingrediente del inventario"}
                        </span>
                        <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-64 p-0" align="start">
                      <Command>
                        <CommandInput placeholder="Buscar ingrediente..." className="h-9" />
                        <CommandList>
                          <CommandEmpty>No encontrado.</CommandEmpty>
                          <CommandGroup>
                            {products.map((p) => (
                              <CommandItem
                                key={p.id}
                                value={p.name}
                                onSelect={() => { setPickProductId(p.id); setPickerOpen(false); }}
                              >
                                <Check className={cn("mr-2 h-3.5 w-3.5", pickProductId === p.id ? "opacity-100" : "opacity-0")} />
                                {p.name}
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                  <Input
                    className="w-24 h-9 text-sm"
                    type="number"
                    min="0"
                    step="0.1"
                    placeholder="g"
                    value={pickQty}
                    onChange={(e) => setPickQty(e.target.value)}
                  />
                  <Button
                    type="button"
                    size="sm"
                    className="h-9"
                    disabled={!pickProductId || !pickQty || parseFloat(pickQty) <= 0 || addIngredient.isPending}
                    onClick={() => addIngredient.mutate({
                      recipeId: editing.id,
                      product_id: pickProductId,
                      quantity: parseFloat(pickQty),
                    })}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-[11px] text-muted-foreground mt-1">Cantidad en gramos.</p>
              </div>
            )}
            {!editing && (
              <p className="text-[11px] text-muted-foreground border-t border-border pt-3">
                Guarda la receta primero para agregar ingredientes.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={handleSubmit} disabled={isPending || !form.name.trim()}>
              {isPending ? "Guardando..." : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!viewingId} onOpenChange={(v) => !v && setViewingId(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{viewingDetail?.name ?? "Receta"}</DialogTitle>
          </DialogHeader>
          {!viewingDetail ? (
            <p className="text-sm text-muted-foreground py-4">Cargando...</p>
          ) : (
            <div className="space-y-4 py-2">
              <div className="grid grid-cols-3 gap-3 text-sm">
                <div>
                  <p className="text-[11px] text-muted-foreground uppercase tracking-wider">Porciones</p>
                  <p className="font-semibold mt-0.5">{viewingDetail.portions}</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground uppercase tracking-wider">Costo / plato</p>
                  <p className="font-semibold mt-0.5">${viewingDetail.cost_per_plate.toLocaleString("es-CO")}</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground uppercase tracking-wider">Categoría</p>
                  <p className="font-semibold mt-0.5 truncate">{viewingDetail.category ?? "—"}</p>
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Ingredientes</p>
                {viewingDetail.ingredients.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No se encontraron resultados.</p>
                ) : (
                  <div className="space-y-1.5">
                    {viewingDetail.ingredients.map((ing) => (
                      <div key={ing.id} className="flex items-center justify-between text-sm border-b border-border last:border-0 pb-1.5">
                        <span>{ing.product_name}</span>
                        <span className="text-muted-foreground tabular-nums">{ing.quantity} g</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewingId(null)}>Cerrar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!confirmDelete} onOpenChange={(v) => !v && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar receta?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará <strong>{confirmDelete?.name}</strong>. Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (confirmDelete) deleteRecipe.mutate(confirmDelete.id);
                setConfirmDelete(null);
              }}
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Recipes;
