import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { ChefHat, Plus, Search, Warehouse, FlaskConical, Pencil, Trash2 } from "lucide-react";
import { api, RecipeRow, RecipeIn } from "@/lib/api";

const EMPTY: RecipeIn = { name: "", portions: 1, cost_per_plate: 0, category: "" };

const Recipes = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<RecipeRow | null>(null);
  const [form, setForm] = useState<RecipeIn>(EMPTY);

  const { data: recipes = [], isLoading } = useQuery<RecipeRow[]>({
    queryKey: ["recipes"],
    queryFn: () => api.recipes.list(),
  });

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

  const filtered = recipes.filter((r) => r.name.toLowerCase().includes(search.toLowerCase()));
  const isPending = create.isPending || update.isPending;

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
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      {isLoading ? (
        <p className="text-muted-foreground text-sm">Cargando recetas...</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.length === 0 ? (
            <p className="text-muted-foreground text-sm col-span-full">No se encontraron resultados.</p>
          ) : (
            filtered.map((recipe) => (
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
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(recipe)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => deleteRecipe.mutate(recipe.id)}>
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
              <Input className="mt-1" value={form.category ?? ""} onChange={(e) => setForm({ ...form, category: e.target.value })} />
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
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={handleSubmit} disabled={isPending || !form.name.trim()}>
              {isPending ? "Guardando..." : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Recipes;
