import { useNavigate } from "react-router-dom";
import { useOrders, TableData, Order, TableStatus } from "@/contexts/OrdersContext";
import { Card, CardContent } from "@/components/ui/card";
import { ClipboardList } from "lucide-react";

const TABLE_STATUS: Record<TableStatus, { label: string; color: string }> = {
  DISPONIBLE:      { label: "Disponible",     color: "bg-green-100 text-green-800" },
  ABIERTA:         { label: "Abierta",         color: "bg-blue-100 text-blue-800" },
  CON_PEDIDO:      { label: "Con pedido",      color: "bg-orange-100 text-orange-800" },
  CUENTA_GENERADA: { label: "Cuenta generada", color: "bg-yellow-100 text-yellow-800" },
  CERRADA:         { label: "Cerrada",         color: "bg-gray-100 text-gray-600" },
};

function getOrderSummary(table: TableData, orders: Order[]) {
  if (!table.orderId) return null;
  const order = orders.find((o) => o.id === table.orderId);
  if (!order) return null;
  const activeItems = order.items.filter((i) => i.status !== "CANCELADO");
  const total = activeItems.reduce((sum, i) => sum + (i.specialPrice ?? i.price) * i.qty, 0);
  return { count: activeItems.length, total };
}

export default function Waiter() {
  const navigate = useNavigate();
  const { tables, orders } = useOrders();

  return (
    <div className="animate-fade-in space-y-4">
      <div className="flex items-center gap-3">
        <ClipboardList className="w-6 h-6" />
        <h1 className="text-2xl font-bold font-display">Mesas</h1>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {tables.map((table) => {
          const cfg = TABLE_STATUS[table.status];
          const summary = getOrderSummary(table, orders);
          return (
            <Card
              key={table.id}
              className="cursor-pointer hover:shadow-md transition-shadow select-none"
              onClick={() => navigate(`/waiter/table/${table.id}`)}
            >
              <CardContent className="pt-4 pb-3 space-y-2">
                <div className="flex items-start justify-between gap-1">
                  <span className="font-bold text-xl">Mesa {table.number}</span>
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full shrink-0 ${cfg.color}`}>
                    {cfg.label}
                  </span>
                </div>
                {summary ? (
                  <div className="text-sm text-muted-foreground flex justify-between">
                    <span>{summary.count} ítem{summary.count !== 1 ? "s" : ""}</span>
                    <span className="font-medium text-foreground">
                      ${summary.total.toLocaleString("es-CO")}
                    </span>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">—</p>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
