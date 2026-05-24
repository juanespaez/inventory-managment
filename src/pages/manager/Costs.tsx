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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { DollarSign, Plus, Trash2 } from "lucide-react";
import { api, CostCategoryRow, CostRecentRow, CostIn } from "@/lib/api";
import CategoryCombobox from "@/components/CategoryCombobox";

type CostType = "Directo" | "Indirecto";

// We piggyback the Directo/Indirecto subdivision on the category string
// so this works without a backend schema change.
const TYPE_PREFIX: Record<CostType, string> = {
  Directo: "[DIR] ",
  Indirecto: "[IND] ",
};

const detectType = (category: string): CostType | "Otro" => {
  if (category.startsWith(TYPE_PREFIX.Directo)) return "Directo";
  if (category.startsWith(TYPE_PREFIX.Indirecto)) return "Indirecto";
  return "Otro";
};

const stripTypePrefix = (category: string) => {
  if (category.startsWith(TYPE_PREFIX.Directo)) return category.slice(TYPE_PREFIX.Directo.length);
  if (category.startsWith(TYPE_PREFIX.Indirecto)) return category.slice(TYPE_PREFIX.Indirecto.length);
  return category;
};

const EMPTY: CostIn = { label: "", amount: 0, category: "", date: "" };

const Costs = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<CostIn>(EMPTY);
  const [costType, setCostType] = useState<CostType>("Directo");
  const [confirmDelete, setConfirmDelete] = useState<CostRecentRow | null>(null);

  const { data: summary = [] } = useQuery<CostCategoryRow[]>({
    queryKey: ["costs-summary"],
    queryFn: () => api.costs.summary(),
  });

  const { data: recent = [] } = useQuery<CostRecentRow[]>({
    queryKey: ["costs-recent"],
    queryFn: () => api.costs.recent(),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["costs-summary"] });
    qc.invalidateQueries({ queryKey: ["costs-recent"] });
  };

  const create = useMutation({
    mutationFn: (data: CostIn) => api.costs.create(data),
    onSuccess: () => { invalidate(); setOpen(false); setForm(EMPTY); toast({ title: "Costo registrado" }); },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const deleteCost = useMutation({
    mutationFn: (id: string) => api.costs.delete(id),
    onSuccess: () => { invalidate(); toast({ title: "Costo eliminado" }); },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const handleSubmit = () => {
    if (!form.label.trim() || !form.category.trim() || form.amount <= 0) return;
    create.mutate({
      ...form,
      category: TYPE_PREFIX[costType] + form.category.trim(),
    });
  };

  // Group summary totals by type (Directo / Indirecto / Otro)
  const typeTotals = summary.reduce<Record<string, number>>((acc, cat) => {
    const t = detectType(cat.category);
    acc[t] = (acc[t] ?? 0) + cat.total;
    return acc;
  }, {});

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Costos</h1>
          <p className="text-muted-foreground mt-1">Gastos del mes en curso</p>
        </div>
        <Button onClick={() => { setForm(EMPTY); setCostType("Directo"); setOpen(true); }}>
          <Plus className="w-4 h-4 mr-2" />Registrar costo
        </Button>
      </div>

      {/* Directo vs Indirecto totals */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="stat-card border-l-4 border-primary">
          <p className="text-xs text-muted-foreground">Costos Directos</p>
          <p className="text-2xl font-bold font-display text-foreground mt-1">
            ${(typeTotals["Directo"] ?? 0).toLocaleString("es-CO")}
          </p>
          <p className="text-[11px] text-muted-foreground mt-1">Ligados a la producción de un plato</p>
        </div>
        <div className="stat-card border-l-4 border-warning">
          <p className="text-xs text-muted-foreground">Costos Indirectos</p>
          <p className="text-2xl font-bold font-display text-foreground mt-1">
            ${(typeTotals["Indirecto"] ?? 0).toLocaleString("es-CO")}
          </p>
          <p className="text-[11px] text-muted-foreground mt-1">Gastos del negocio no atribuibles a un plato</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {summary.length === 0 ? (
          <p className="text-muted-foreground text-sm col-span-full">No se encontraron resultados.</p>
        ) : (
          summary.map((cat) => {
            const t = detectType(cat.category);
            return (
              <div key={cat.category} className="stat-card">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <DollarSign className="w-5 h-5 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs text-muted-foreground truncate">{stripTypePrefix(cat.category)}</p>
                      {t !== "Otro" && (
                        <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${t === "Directo" ? "bg-primary/10 text-primary" : "bg-warning/10 text-warning"}`}>
                          {t === "Directo" ? "DIR" : "IND"}
                        </span>
                      )}
                    </div>
                    <p className="text-xl font-bold font-display text-foreground">
                      ${cat.total.toLocaleString("es-CO")}
                    </p>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="bg-card rounded-xl border border-border p-6">
        <h2 className="text-lg font-semibold font-display text-card-foreground mb-4">Costos recientes</h2>
        <div className="space-y-1">
          {recent.length === 0 ? (
            <p className="text-muted-foreground text-sm">No se encontraron resultados.</p>
          ) : (
            recent.map((cost) => {
              const t = detectType(cost.category);
              return (
                <div key={cost.id} className="flex items-center justify-between py-3 border-b border-border last:border-0">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-card-foreground">{cost.label}</p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                      {t !== "Otro" && (
                        <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${t === "Directo" ? "bg-primary/10 text-primary" : "bg-warning/10 text-warning"}`}>
                          {t === "Directo" ? "DIR" : "IND"}
                        </span>
                      )}
                      <span>{stripTypePrefix(cost.category)} · {cost.date}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-semibold text-foreground">${cost.amount.toLocaleString("es-CO")}</span>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => setConfirmDelete(cost)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Registrar costo</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <label className="text-sm font-medium">Descripción *</label>
              <Input className="mt-1" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium">Monto *</label>
                <Input className="mt-1" type="number" min="0" step="0.01"
                  value={form.amount || ""}
                  onChange={(e) => setForm({ ...form, amount: parseFloat(e.target.value) || 0 })} />
              </div>
              <div>
                <label className="text-sm font-medium">Fecha</label>
                <Input className="mt-1" type="date"
                  value={form.date ?? ""}
                  onChange={(e) => setForm({ ...form, date: e.target.value })} />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">Tipo *</label>
              <Select value={costType} onValueChange={(v) => setCostType(v as CostType)}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Directo">Directo — ligado a un plato (insumos, merma)</SelectItem>
                  <SelectItem value="Indirecto">Indirecto — del negocio (nómina, arriendo)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium">Categoría *</label>
              <CategoryCombobox
                entityType="cost"
                value={form.category}
                onChange={(v) => setForm({ ...form, category: v })}
                className="mt-1 h-10 text-sm"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={handleSubmit} disabled={create.isPending || !form.label.trim() || !form.category.trim() || form.amount <= 0}>
              {create.isPending ? "Guardando..." : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!confirmDelete} onOpenChange={(v) => !v && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar costo?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará <strong>{confirmDelete?.label}</strong>. Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (confirmDelete) deleteCost.mutate(confirmDelete.id);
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

export default Costs;
