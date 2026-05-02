import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Plus, Search } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, ProductRow } from "@/lib/api";

const statusColor = (s: string) => {
  if (s === "In Stock") return "bg-success/10 text-success border-success/20";
  if (s === "Low Stock") return "bg-warning/10 text-warning border-warning/20";
  return "bg-destructive/10 text-destructive border-destructive/20";
};

const statusLabel = (s: string) => {
  if (s === "In Stock") return "En stock";
  if (s === "Low Stock") return "Bajo stock";
  return "Agotado";
};

const Products = () => {
  const [search, setSearch] = useState("");

  const { data: products = [], isLoading } = useQuery<ProductRow[]>({
    queryKey: ["products"],
    queryFn: () => api.products.list(),
  });

  const filtered = products.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Productos</h1>
          <p className="text-muted-foreground mt-1">Catálogo de ingredientes</p>
        </div>
        <Button><Plus className="w-4 h-4 mr-2" />Agregar producto</Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Buscar productos..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
      </div>

      <div className="bg-card rounded-xl border border-border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Producto</TableHead>
              <TableHead>Categoría</TableHead>
              <TableHead>Unidad</TableHead>
              <TableHead>Stock actual</TableHead>
              <TableHead>Precio/gr</TableHead>
              <TableHead>Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">Cargando...</TableCell></TableRow>
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">No se encontraron resultados.</TableCell></TableRow>
            ) : (
              filtered.map((p) => (
                <TableRow key={p.id} className="hover:bg-muted/50">
                  <TableCell className="font-medium">{p.name}</TableCell>
                  <TableCell className="text-muted-foreground">{p.category ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{p.unit_abbr ?? "—"}</TableCell>
                  <TableCell>{p.current_stock.toLocaleString("es-CO")}</TableCell>
                  <TableCell>${p.price_per_gram.toLocaleString("es-CO")}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={statusColor(p.stock_status)}>
                      {statusLabel(p.stock_status)}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};

export default Products;
