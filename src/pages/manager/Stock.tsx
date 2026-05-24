import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Package, CheckCircle, Pencil } from "lucide-react";
import { api, StockSummary } from "@/lib/api";

const Stock = () => {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data, isLoading } = useQuery<StockSummary>({
    queryKey: ["stock-summary"],
    queryFn: () => api.stock.summary(),
  });

  const inStock = data?.in_stock ?? [];
  const sold = data?.sold_today ?? [];

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftValue, setDraftValue] = useState<string>("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingId && inputRef.current) inputRef.current.select();
  }, [editingId]);

  const updateMinStock = useMutation({
    mutationFn: ({ id, min_stock }: { id: string; min_stock: number }) =>
      api.inventory.updateMinStock(id, min_stock),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["stock-summary"] });
      qc.invalidateQueries({ queryKey: ["inventory"] });
      toast({ title: "Stock mínimo actualizado" });
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const startEdit = (id: string, currentValue: number) => {
    setEditingId(id);
    setDraftValue(String(currentValue));
  };

  const commit = () => {
    if (!editingId) return;
    const value = parseFloat(draftValue);
    if (!isNaN(value) && value >= 0) {
      updateMinStock.mutate({ id: editingId, min_stock: value });
    }
    setEditingId(null);
  };

  const cancel = () => {
    setEditingId(null);
    setDraftValue("");
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Stock</h1>
        <p className="text-muted-foreground mt-1">Inventario disponible y vendidos hoy</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="stat-card">
          <div className="flex items-center gap-2">
            <Package className="w-5 h-5 text-success" />
            <span className="text-sm text-muted-foreground">En stock</span>
          </div>
          <p className="text-2xl font-bold font-display text-foreground mt-2">{inStock.length} items</p>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-primary" />
            <span className="text-sm text-muted-foreground">Vendidos hoy</span>
          </div>
          <p className="text-2xl font-bold font-display text-foreground mt-2">{sold.length} items</p>
        </div>
      </div>

      <Tabs defaultValue="in-stock">
        <TabsList>
          <TabsTrigger value="in-stock">En stock</TabsTrigger>
          <TabsTrigger value="sold">Vendidos hoy</TabsTrigger>
        </TabsList>

        <TabsContent value="in-stock" className="mt-4 space-y-3">
          {isLoading ? (
            <p className="text-muted-foreground text-sm">Cargando...</p>
          ) : inStock.length === 0 ? (
            <p className="text-muted-foreground text-sm">No se encontraron resultados.</p>
          ) : (
            inStock.map((item) => {
              const isEditing = editingId === item.inventory_id;
              return (
                <div
                  key={item.inventory_id}
                  className="bg-card rounded-lg border border-border p-4 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-card-foreground">{item.name}</p>
                    <p className="text-sm text-muted-foreground flex items-center gap-2 flex-wrap">
                      <span>{item.quantity.toLocaleString("es-CO")}</span>
                      <span className="text-muted-foreground/70">·</span>
                      <span>min:</span>
                      {isEditing ? (
                        <>
                          <Input
                            ref={inputRef}
                            type="number"
                            min="0"
                            step="0.01"
                            className="h-7 w-24 text-sm"
                            value={draftValue}
                            onChange={(e) => setDraftValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") commit();
                              if (e.key === "Escape") cancel();
                            }}
                            onBlur={commit}
                            autoFocus
                          />
                          <span className="text-[11px] text-muted-foreground">Enter para guardar</span>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startEdit(item.inventory_id, item.min_stock)}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-muted text-foreground"
                          aria-label="Editar stock mínimo"
                        >
                          <span className={item.quantity < item.min_stock ? "text-destructive font-medium" : ""}>
                            {item.min_stock}
                          </span>
                          <Pencil className="w-3 h-3 text-muted-foreground" />
                        </button>
                      )}
                    </p>
                  </div>
                  <span className="font-semibold text-foreground shrink-0">
                    ${item.value.toLocaleString("es-CO")}
                  </span>
                </div>
              );
            })
          )}
        </TabsContent>

        <TabsContent value="sold" className="mt-4 space-y-3">
          {isLoading ? (
            <p className="text-muted-foreground text-sm">Cargando...</p>
          ) : sold.length === 0 ? (
            <p className="text-muted-foreground text-sm">No se encontraron resultados.</p>
          ) : (
            sold.map((item, i) => (
              <div key={i} className="bg-card rounded-lg border border-border p-4 flex items-center justify-between">
                <div>
                  <p className="font-medium text-card-foreground">{item.name}</p>
                  <p className="text-sm text-muted-foreground">{item.qty} unidades</p>
                </div>
                <span className="font-semibold text-success">${item.revenue.toLocaleString("es-CO")}</span>
              </div>
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Stock;
