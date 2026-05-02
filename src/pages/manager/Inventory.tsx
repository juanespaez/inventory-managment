import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, InventoryRow } from "@/lib/api";

const statusColor = (s: string) => {
  if (s === "OK") return "bg-success/10 text-success border-success/20";
  if (s === "Low") return "bg-warning/10 text-warning border-warning/20";
  return "bg-muted text-muted-foreground";
};

const Inventory = () => {
  const [search, setSearch] = useState("");

  const { data: items = [], isLoading } = useQuery<InventoryRow[]>({
    queryKey: ["inventory"],
    queryFn: () => api.inventory.list(),
  });

  const filterBy = (type: string) =>
    items
      .filter((i) => i.type === type)
      .filter((i) => i.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Inventario</h1>
          <p className="text-muted-foreground mt-1">Materia prima y elementos no consumibles</p>
        </div>
        <Button><Plus className="w-4 h-4 mr-2" />Agregar</Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Buscar inventario..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
      </div>

      <Tabs defaultValue="consumable">
        <TabsList>
          <TabsTrigger value="consumable">Materia Prima</TabsTrigger>
          <TabsTrigger value="non-consumable">No Consumibles</TabsTrigger>
        </TabsList>

        <TabsContent value="consumable" className="mt-4">
          <div className="bg-card rounded-xl border border-border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Producto</TableHead>
                  <TableHead>Bodega</TableHead>
                  <TableHead>Proceso</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Min. Stock</TableHead>
                  <TableHead>Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">Cargando...</TableCell></TableRow>
                ) : filterBy("consumable").length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">No se encontraron resultados.</TableCell></TableRow>
                ) : (
                  filterBy("consumable").map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.name}</TableCell>
                      <TableCell>{item.vault_quantity.toLocaleString("es-CO")}</TableCell>
                      <TableCell>{item.process_quantity.toLocaleString("es-CO")}</TableCell>
                      <TableCell className="font-semibold">{item.quantity.toLocaleString("es-CO")}</TableCell>
                      <TableCell className="text-muted-foreground">{item.min_stock}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={statusColor(item.status)}>{item.status}</Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="non-consumable" className="mt-4">
          <Tabs defaultValue="tool">
            <TabsList>
              <TabsTrigger value="tool">Utensilios</TabsTrigger>
              <TabsTrigger value="equipment">Inmuebles</TabsTrigger>
            </TabsList>

            {(["tool", "equipment"] as const).map((kind) => (
              <TabsContent key={kind} value={kind} className="mt-4">
                <div className="bg-card rounded-xl border border-border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Item</TableHead>
                        <TableHead>Cantidad</TableHead>
                        <TableHead>Condición</TableHead>
                        <TableHead>Estado</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filterBy(kind).length === 0 ? (
                        <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground">No se encontraron resultados.</TableCell></TableRow>
                      ) : (
                        filterBy(kind).map((item) => (
                          <TableRow key={item.id}>
                            <TableCell className="font-medium">{item.name}</TableCell>
                            <TableCell>{item.quantity}</TableCell>
                            <TableCell className="text-muted-foreground">{item.condition ?? "—"}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className={statusColor(item.status)}>{item.status}</Badge>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Inventory;
