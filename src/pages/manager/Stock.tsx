import { useQuery } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Package, CheckCircle } from "lucide-react";
import { api, StockSummary } from "@/lib/api";

const Stock = () => {
  const { data, isLoading } = useQuery<StockSummary>({
    queryKey: ["stock-summary"],
    queryFn: () => api.stock.summary(),
  });

  const inStock = data?.in_stock ?? [];
  const sold = data?.sold_today ?? [];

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
            inStock.map((item, i) => (
              <div key={i} className="bg-card rounded-lg border border-border p-4 flex items-center justify-between">
                <div>
                  <p className="font-medium text-card-foreground">{item.name}</p>
                  <p className="text-sm text-muted-foreground">{item.quantity.toLocaleString("es-CO")} (min: {item.min_stock})</p>
                </div>
                <span className="font-semibold text-foreground">${item.value.toLocaleString("es-CO")}</span>
              </div>
            ))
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
