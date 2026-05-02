import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { api, SalesStatRow, WasteStatRow, ProviderSpendRow } from "@/lib/api";

const PIE_COLORS = [
  "hsl(var(--primary))",
  "hsl(var(--success))",
  "hsl(var(--warning))",
  "hsl(var(--destructive))",
];

const Statistics = () => {
  const [period, setPeriod] = useState("7");

  const { data: salesData = [] } = useQuery<SalesStatRow[]>({
    queryKey: ["stats-sales", period],
    queryFn: () => api.stats.sales(Number(period)),
  });

  const { data: wasteData = [] } = useQuery<WasteStatRow[]>({
    queryKey: ["stats-waste"],
    queryFn: () => api.stats.waste(),
  });

  const { data: providerSpend = [] } = useQuery<ProviderSpendRow[]>({
    queryKey: ["stats-provider-spend"],
    queryFn: () => api.stats.providerSpend(),
  });

  const maxWaste = Math.max(1, ...wasteData.map((w) => w.valor));
  const maxSpend = Math.max(1, ...providerSpend.map((p) => p.value));

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Estadísticas</h1>
          <p className="text-muted-foreground mt-1">Visión general del negocio</p>
        </div>
        <Select value={period} onValueChange={setPeriod}>
          <SelectTrigger className="w-full sm:w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="1">Último mes</SelectItem>
            <SelectItem value="3">3 meses</SelectItem>
            <SelectItem value="7">7 meses</SelectItem>
            <SelectItem value="12">Año completo</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Tabs defaultValue="ventas">
        <TabsList className="grid grid-cols-3 w-full sm:w-auto">
          <TabsTrigger value="ventas">Ventas</TabsTrigger>
          <TabsTrigger value="merma">Merma</TabsTrigger>
          <TabsTrigger value="proveedores">Proveedores</TabsTrigger>
        </TabsList>

        <TabsContent value="ventas" className="space-y-4 mt-4">
          <div className="bg-card rounded-xl border border-border p-4 md:p-6">
            <h2 className="text-lg font-semibold font-display text-card-foreground mb-4">Ventas mensuales</h2>
            {salesData.length === 0 ? (
              <p className="text-muted-foreground text-sm">No se encontraron resultados.</p>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={salesData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="mes" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                  <Tooltip formatter={(v: number) => [`$${v.toLocaleString("es-CO")}`, "Ventas"]} />
                  <Line type="monotone" dataKey="ventas" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </TabsContent>

        <TabsContent value="merma" className="space-y-4 mt-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-card rounded-xl border border-border p-4 md:p-6">
              <h2 className="text-lg font-semibold font-display text-card-foreground mb-4">Merma por categoría</h2>
              {wasteData.length === 0 ? (
                <p className="text-muted-foreground text-sm">No se encontraron resultados.</p>
              ) : (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={wasteData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="categoria" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                    <Tooltip formatter={(v: number) => [`$${v.toLocaleString("es-CO")}`, "Valor"]} />
                    <Bar dataKey="valor" fill="hsl(var(--destructive))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="bg-card rounded-xl border border-border p-4 md:p-6">
              <h2 className="text-lg font-semibold font-display text-card-foreground mb-4">Detalle por categoría</h2>
              <div className="space-y-4 mt-2">
                {wasteData.length === 0 ? (
                  <p className="text-muted-foreground text-sm">No se encontraron resultados.</p>
                ) : (
                  [...wasteData].sort((a, b) => b.valor - a.valor).map((item) => (
                    <div key={item.categoria} className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className="font-medium text-card-foreground">{item.categoria}</span>
                        <Badge variant="destructive" className="text-xs">${item.valor.toLocaleString("es-CO")}</Badge>
                      </div>
                      <div className="h-2 bg-muted rounded-full overflow-hidden">
                        <div className="h-full bg-destructive/70 rounded-full" style={{ width: `${(item.valor / maxWaste) * 100}%` }} />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="proveedores" className="space-y-4 mt-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-card rounded-xl border border-border p-4 md:p-6">
              <h2 className="text-lg font-semibold font-display text-card-foreground mb-4">Distribución de compras</h2>
              {providerSpend.length === 0 ? (
                <p className="text-muted-foreground text-sm">No se encontraron resultados.</p>
              ) : (
                <ResponsiveContainer width="100%" height={280}>
                  <PieChart>
                    <Pie
                      data={providerSpend}
                      cx="50%"
                      cy="50%"
                      outerRadius={100}
                      dataKey="value"
                      nameKey="name"
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    >
                      {providerSpend.map((_, index) => (
                        <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: number) => [`$${v.toLocaleString("es-CO")}`, ""]} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="bg-card rounded-xl border border-border p-4 md:p-6">
              <h2 className="text-lg font-semibold font-display text-card-foreground mb-4">Gasto por proveedor</h2>
              <div className="space-y-5">
                {providerSpend.length === 0 ? (
                  <p className="text-muted-foreground text-sm">No se encontraron resultados.</p>
                ) : (
                  providerSpend.map((p, index) => (
                    <div key={p.name} className="flex items-center gap-3">
                      <div className="h-3 w-3 rounded-full flex-shrink-0" style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }} />
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between text-sm mb-1">
                          <span className="font-medium text-card-foreground truncate">{p.name}</span>
                          <span className="text-muted-foreground flex-shrink-0">${p.value.toLocaleString("es-CO")}</span>
                        </div>
                        <div className="h-2 bg-muted rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${(p.value / maxSpend) * 100}%`,
                              backgroundColor: PIE_COLORS[index % PIE_COLORS.length],
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Statistics;
