import { useQuery } from "@tanstack/react-query";
import { ShoppingCart, TrendingUp, DollarSign } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, SaleRow } from "@/lib/api";

const Sales = () => {
  const { data: sales = [], isLoading } = useQuery<SaleRow[]>({
    queryKey: ["sales"],
    queryFn: () => api.sales.list(),
  });

  const totalRevenue = sales.reduce((sum, s) => sum + s.total, 0);
  const totalItems = sales.reduce((sum, s) => sum + s.qty, 0);
  const avgOrder = sales.length > 0 ? totalRevenue / sales.length : 0;

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Ventas</h1>
        <p className="text-muted-foreground mt-1">Registro de ventas e ingresos diarios</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="stat-card">
          <div className="flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-success" />
            <span className="text-sm text-muted-foreground">Ingresos de hoy</span>
          </div>
          <p className="text-2xl font-bold font-display text-foreground mt-2">${totalRevenue.toLocaleString("es-CO")}</p>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-primary" />
            <span className="text-sm text-muted-foreground">Items vendidos</span>
          </div>
          <p className="text-2xl font-bold font-display text-foreground mt-2">{totalItems}</p>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-warning" />
            <span className="text-sm text-muted-foreground">Pedido promedio</span>
          </div>
          <p className="text-2xl font-bold font-display text-foreground mt-2">${avgOrder.toLocaleString("es-CO", { maximumFractionDigits: 0 })}</p>
        </div>
      </div>

      <div className="bg-card rounded-xl border border-border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ID</TableHead>
              <TableHead>Item</TableHead>
              <TableHead>Cantidad</TableHead>
              <TableHead>Precio</TableHead>
              <TableHead>Total</TableHead>
              <TableHead>Hora</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">Cargando...</TableCell></TableRow>
            ) : sales.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">No se encontraron resultados.</TableCell></TableRow>
            ) : (
              sales.map((sale) => (
                <TableRow key={sale.id}>
                  <TableCell className="text-muted-foreground">{sale.id.slice(0, 8)}</TableCell>
                  <TableCell className="font-medium">{sale.item}</TableCell>
                  <TableCell>{sale.qty}</TableCell>
                  <TableCell className="text-muted-foreground">${sale.unit_price.toLocaleString("es-CO")}</TableCell>
                  <TableCell className="font-semibold">${sale.total.toLocaleString("es-CO")}</TableCell>
                  <TableCell className="text-muted-foreground">{sale.time}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};

export default Sales;
