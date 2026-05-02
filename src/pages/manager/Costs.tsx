import { useQuery } from "@tanstack/react-query";
import { DollarSign } from "lucide-react";
import { api, CostCategoryRow, CostRecentRow } from "@/lib/api";

const Costs = () => {
  const { data: summary = [] } = useQuery<CostCategoryRow[]>({
    queryKey: ["costs-summary"],
    queryFn: () => api.costs.summary(),
  });

  const { data: recent = [] } = useQuery<CostRecentRow[]>({
    queryKey: ["costs-recent"],
    queryFn: () => api.costs.recent(),
  });

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Costos</h1>
        <p className="text-muted-foreground mt-1">Gastos del mes en curso</p>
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
        <div className="space-y-3">
          {recent.length === 0 ? (
            <p className="text-muted-foreground text-sm">No se encontraron resultados.</p>
          ) : (
            recent.map((cost) => (
              <div key={cost.id} className="flex items-center justify-between py-3 border-b border-border last:border-0">
                <div>
                  <p className="text-sm font-medium text-card-foreground">{cost.label}</p>
                  <p className="text-xs text-muted-foreground">{cost.category} · {cost.date}</p>
                </div>
                <span className="font-semibold text-foreground">${cost.amount.toLocaleString("es-CO")}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default Costs;
