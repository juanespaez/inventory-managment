import { useQuery } from "@tanstack/react-query";
import { Calculator, ChefHat } from "lucide-react";
import { api, PlateRow } from "@/lib/api";

const PlateCalculator = () => {
  const { data: plates = [], isLoading } = useQuery<PlateRow[]>({
    queryKey: ["plate-calculator"],
    queryFn: () => api.plateCalculator.list(),
  });

  const totalPlates = plates.reduce((sum, p) => sum + p.available, 0);

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Calculadora de platos</h1>
        <p className="text-muted-foreground mt-1">Estima porciones disponibles según el inventario actual</p>
      </div>

      <div className="stat-card inline-flex items-center gap-3">
        <Calculator className="w-5 h-5 text-primary" />
        <div>
          <p className="text-sm text-muted-foreground">Total de platos disponibles</p>
          <p className="text-2xl font-bold font-display text-foreground">{totalPlates} platos</p>
        </div>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground text-sm">Cargando...</p>
      ) : plates.length === 0 ? (
        <p className="text-muted-foreground text-sm">No se encontraron resultados.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {plates.map((plate) => (
            <div key={plate.id} className="stat-card">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <ChefHat className="w-5 h-5 text-primary" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-card-foreground">{plate.recipe}</h3>
                  <p className="text-2xl font-bold font-display text-foreground mt-1">
                    {plate.available} <span className="text-sm font-normal text-muted-foreground">platos</span>
                  </p>
                </div>
              </div>
              <div className="mt-3 pt-3 border-t border-border">
                <p className="text-xs text-muted-foreground">Limitante:</p>
                <p className={`text-sm font-medium ${plate.available === 0 ? "text-destructive" : "text-card-foreground"}`}>
                  {plate.limiting_ingredient || "—"}
                  {plate.limiting_stock > 0 && ` (${plate.limiting_stock.toLocaleString("es-CO")} disponibles)`}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Costo: ${plate.cost_per_plate.toLocaleString("es-CO")}/plato
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default PlateCalculator;
