import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Plus, Search, Truck } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, ProviderRow } from "@/lib/api";

const Providers = () => {
  const [search, setSearch] = useState("");

  const { data: providers = [], isLoading } = useQuery<ProviderRow[]>({
    queryKey: ["providers"],
    queryFn: () => api.providers.list(),
  });

  const filtered = providers.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Proveedores</h1>
          <p className="text-muted-foreground mt-1">Gestionar proveedores</p>
        </div>
        <Button><Plus className="w-4 h-4 mr-2" />Agregar proveedor</Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Buscar proveedores..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
      </div>

      <div className="bg-card rounded-xl border border-border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Proveedor</TableHead>
              <TableHead>Categoría</TableHead>
              <TableHead className="hidden md:table-cell">Contacto</TableHead>
              <TableHead className="hidden md:table-cell">Email</TableHead>
              <TableHead className="hidden lg:table-cell">Dirección</TableHead>
              <TableHead>Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">Cargando...</TableCell></TableRow>
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">No se encontraron resultados.</TableCell></TableRow>
            ) : (
              filtered.map((provider) => (
                <TableRow key={provider.id} className="cursor-pointer hover:bg-muted/50">
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2">
                      <Truck className="w-4 h-4 text-muted-foreground hidden sm:block" />
                      {provider.name}
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{provider.category ?? "—"}</TableCell>
                  <TableCell className="hidden md:table-cell text-muted-foreground">{provider.contact ?? "—"}</TableCell>
                  <TableCell className="hidden md:table-cell text-muted-foreground">{provider.email ?? "—"}</TableCell>
                  <TableCell className="hidden lg:table-cell text-muted-foreground">{provider.address ?? "—"}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={provider.status === "active" ? "bg-success/10 text-success border-success/20" : "bg-muted text-muted-foreground"}>
                      {provider.status === "active" ? "Activo" : "Inactivo"}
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

export default Providers;
