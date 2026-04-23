import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ChefHat, Plus, Search, Warehouse, FlaskConical } from "lucide-react";
import { api, RecipeRow } from "@/lib/api";

const Recipes = () => {
  const [search, setSearch] = useState("");

  const { data: recipes = [], isLoading } = useQuery<RecipeRow[]>({
    queryKey: ["recipes"],
    queryFn: () => api.recipes.list(),
  });

  const filtered = recipes.filter((r) =>
    r.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Recetas</h1>
          <p className="text-muted-foreground mt-1">Porciones disponibles por bodega y proceso</p>
        </div>
        <Button><Plus className="w-4 h-4 mr-2" />Agregar receta</Button>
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
              <div key={recipe.id} className="stat-card cursor-pointer">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <ChefHat className="w-5 h-5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-card-foreground truncate">{recipe.name}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">{recipe.category ?? "Sin categoría"}</p>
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
    </div>
  );
};

export default Recipes;
