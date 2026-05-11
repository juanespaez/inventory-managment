import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { DollarSign, Plus, Trash2 } from "lucide-react";
import { api, CostCategoryRow, CostRecentRow, CostIn } from "@/lib/api";

const EMPTY: CostIn = { label: "", amount: 0, category: "", date: "" };

const Costs = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<CostIn>(EMPTY);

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
    create.mutate(form);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Costos</h1>
          <p className="text-muted-foreground mt-1">Gastos del mes en curso</p>
        </div>
        <Button onClick={() => { setForm(EMPTY); setOpen(true); }}>
          <Plus className="w-4 h-4 mr-2" />Registrar costo
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {summary.length === 0 ? (
          <p className="text-muted-foreground text-sm col-span-full">No se encontraron resultados.</p>
        ) : (
          summary.map((cat) => (
            <div key={cat.category} className="stat-card">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <DollarSign className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{cat.category}</p>
                  <p className="text-xl font-bold font-display text-foreground">
                    ${cat.total.toLocaleString("es-CO")}
                  </p>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="bg-card rounded-xl border border-border p-6">
        <h2 className="text-lg font-semibold font-display text-card-foreground mb-4">Costos recientes</h2>
        <div className="space-y-1">
          {recent.length === 0 ? (
            <p className="text-muted-foreground text-sm">No se encontraron resultados.</p>
          ) : (
            recent.map((cost) => (
              <div key={cost.id} className="flex items-center justify-between py-3 border-b border-border last:border-0">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-card-foreground">{cost.label}</p>
                  <p className="text-xs text-muted-foreground">{cost.category} · {cost.date}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-semibold text-foreground">${cost.amount.toLocaleString("es-CO")}</span>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => deleteCost.mutate(cost.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))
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
              <label className="text-sm font-medium">Categoría *</label>
              <Input className="mt-1" placeholder="Ej: Insumos, Servicios, Nómina..."
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })} />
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
    </div>
  );
};

export default Costs;
