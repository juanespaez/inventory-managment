import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { Plus, Settings2 } from "lucide-react";
import { api, CategoryRow } from "@/lib/api";

type EntityType = "recipe" | "product" | "provider" | "cost" | "inventory";

const SECTIONS: { type: EntityType; label: string; description: string }[] = [
  { type: "recipe",    label: "Recetas",     description: "Categorías para clasificar recetas" },
  { type: "product",   label: "Productos",   description: "Categorías de productos del inventario" },
  { type: "provider",  label: "Proveedores", description: "Tipos de proveedor" },
  { type: "cost",      label: "Costos",      description: "Categorías de costos directos e indirectos" },
  { type: "inventory", label: "Inventario",  description: "Subcategorías de ítems en bodega" },
];

const BusinessRules = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [newNames, setNewNames] = useState<Record<EntityType, string>>({
    recipe: "", product: "", provider: "", cost: "", inventory: "",
  });
  const [confirmDelete, setConfirmDelete] = useState<CategoryRow | null>(null);

  const { data: categories = [] } = useQuery<CategoryRow[]>({
    queryKey: ["categories"],
    queryFn: () => api.categories.list(),
  });

  const create = useMutation({
    mutationFn: (data: { name: string; entity_type: string }) => api.categories.create(data),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ["categories"] });
      setNewNames((prev) => ({ ...prev, [vars.entity_type]: "" }));
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.categories.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["categories"] }),
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const handleAdd = (entityType: EntityType) => {
    const name = newNames[entityType].trim();
    if (!name) return;
    create.mutate({ name, entity_type: entityType });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground flex items-center gap-2">
          <Settings2 className="w-7 h-7 text-primary" />
          Reglas de negocio
        </h1>
        <p className="text-muted-foreground mt-1">Administra las categorías disponibles en cada módulo</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {SECTIONS.map(({ type, label, description }) => {
          const items = categories.filter((c) => c.entity_type === type);
          return (
            <div key={type} className="bg-card rounded-xl border border-border p-5 space-y-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-semibold text-card-foreground">{label}</h2>
                  <Badge variant="secondary">{items.length}</Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
              </div>

              <div className="flex flex-wrap gap-2 min-h-[32px]">
                {items.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Sin categorías todavía.</p>
                ) : (
                  items.map((cat) => (
                    <span
                      key={cat.id}
                      className="inline-flex items-center gap-1 text-xs bg-muted px-2.5 py-1 rounded-full border border-border"
                    >
                      {cat.name}
                      <button
                        onClick={() => setConfirmDelete(cat)}
                        className="ml-0.5 text-muted-foreground hover:text-destructive transition-colors"
                        aria-label={`Eliminar ${cat.name}`}
                      >
                        ×
                      </button>
                    </span>
                  ))
                )}
              </div>

              <div className="flex gap-2">
                <Input
                  className="h-8 text-sm"
                  placeholder="Nueva categoría..."
                  value={newNames[type]}
                  onChange={(e) => setNewNames((prev) => ({ ...prev, [type]: e.target.value }))}
                  onKeyDown={(e) => e.key === "Enter" && handleAdd(type)}
                />
                <Button
                  size="sm"
                  className="h-8 px-3"
                  disabled={!newNames[type].trim() || create.isPending}
                  onClick={() => handleAdd(type)}
                >
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          );
        })}
      </div>
      <AlertDialog open={!!confirmDelete} onOpenChange={(v) => !v && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar categoría?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará <strong>{confirmDelete?.name}</strong>. Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => { if (confirmDelete) remove.mutate(confirmDelete.id); setConfirmDelete(null); }}
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default BusinessRules;
