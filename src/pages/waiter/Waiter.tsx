import { useState } from "react";
import {
  useOrders,
  TableData,
  Order,
  MenuItem,
  OrderItem,
  TableStatus,
} from "@/contexts/OrdersContext.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs.tsx";
import { Input } from "@/components/ui/input.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
import {
  ArrowLeft,
  ClipboardList,
  Plus,
  Minus,
  Star,
  X,
  CheckCircle,
  Receipt,
  Search,
} from "lucide-react";

// ── Status display config ──────────────────────────────────────────────────

const TABLE_STATUS: Record<TableStatus, { label: string; color: string }> = {
  DISPONIBLE:      { label: "Disponible",     color: "bg-green-100 text-green-800" },
  ABIERTA:         { label: "Abierta",         color: "bg-blue-100 text-blue-800" },
  CON_PEDIDO:      { label: "Con pedido",      color: "bg-orange-100 text-orange-800" },
  CUENTA_GENERADA: { label: "Cuenta generada", color: "bg-yellow-100 text-yellow-800" },
  CERRADA:         { label: "Cerrada",         color: "bg-gray-100 text-gray-600" },
};

const ITEM_STATUS: Record<OrderItem["status"], { label: string; badgeClass: string }> = {
  PENDIENTE:      { label: "Pendiente",  badgeClass: "bg-gray-100 text-gray-700" },
  EN_PREPARACION: { label: "En prep.",   badgeClass: "bg-orange-100 text-orange-700" },
  LISTO:          { label: "Listo",      badgeClass: "bg-green-100 text-green-800" },
  ENTREGADO:      { label: "Entregado",  badgeClass: "bg-blue-100 text-blue-800" },
  SIN_STOCK:      { label: "Sin stock",  badgeClass: "bg-red-100 text-red-800" },
  CANCELADO:      { label: "Cancelado",  badgeClass: "bg-gray-100 text-gray-400" },
};

const CATEGORY_GRADIENT: Record<MenuItem["category"], string> = {
  "Entradas":         "from-amber-400 to-orange-500",
  "Platos Principales": "from-emerald-400 to-teal-600",
  "Bebidas":          "from-sky-400 to-blue-600",
};

const MOTIVOS_ESPECIALES = ["Cortesía", "Promoción", "Error anterior", "Cliente VIP"];

// ── Cart types ─────────────────────────────────────────────────────────────

interface CartEntry {
  qty: number;
  specialPrice?: number;
  specialPriceMotivo?: string;
  showSpecialForm: boolean;
}

// ── Tables Grid ────────────────────────────────────────────────────────────

function TablesGrid({
  tables,
  orders,
  onSelectTable,
}: {
  tables: TableData[];
  orders: Order[];
  onSelectTable: (id: string) => void;
}) {
  const getOrderSummary = (table: TableData) => {
    if (!table.orderId) return null;
    const order = orders.find((o) => o.id === table.orderId);
    if (!order) return null;
    const activeItems = order.items.filter((i) => i.status !== "CANCELADO");
    const total = activeItems.reduce((sum, i) => sum + (i.specialPrice ?? i.price) * i.qty, 0);
    return { count: activeItems.length, total };
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <ClipboardList className="w-6 h-6" />
        <h1 className="text-2xl font-bold font-display">Mesas</h1>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {tables.map((table) => {
          const cfg = TABLE_STATUS[table.status];
          const summary = getOrderSummary(table);
          return (
            <Card
              key={table.id}
              className="cursor-pointer hover:shadow-md transition-shadow select-none"
              onClick={() => onSelectTable(table.id)}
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

// ── Menu Item Card (modern) ────────────────────────────────────────────────

function MenuItemCard({
  item,
  entry,
  onUpdateCart,
}: {
  item: MenuItem;
  entry: CartEntry;
  onUpdateCart: (patch: Partial<CartEntry>) => void;
}) {
  const gradient = CATEGORY_GRADIENT[item.category];
  const isInCart = entry.qty > 0;

  return (
    <Card className={`overflow-hidden transition-shadow ${isInCart ? "ring-2 ring-primary shadow-md" : "hover:shadow-md"}`}>
      <div className="flex">
        {/* Image placeholder */}
        <div
          className={`w-24 shrink-0 bg-gradient-to-br ${gradient} flex items-center justify-center text-4xl select-none`}
        >
          {item.emoji}
        </div>

        {/* Content */}
        <CardContent className="flex-1 p-3 min-w-0 space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-semibold text-sm leading-tight">{item.name}</p>
              <p className="text-xs text-muted-foreground leading-snug mt-0.5 line-clamp-2">
                {item.description}
              </p>
            </div>
            {/* Price */}
            <div className="shrink-0 text-right">
              {entry.specialPrice ? (
                <>
                  <p className="text-xs text-muted-foreground line-through">
                    ${item.price.toLocaleString("es-CO")}
                  </p>
                  <p className="text-sm font-bold text-primary">
                    ${entry.specialPrice.toLocaleString("es-CO")}
                  </p>
                </>
              ) : (
                <p className="text-sm font-bold">${item.price.toLocaleString("es-CO")}</p>
              )}
            </div>
          </div>

          {/* Ingredients */}
          <div className="flex flex-wrap gap-1">
            {item.ingredients.slice(0, 4).map((ing) => (
              <span
                key={ing}
                className="text-xs bg-muted text-muted-foreground px-1.5 py-0.5 rounded-full"
              >
                {ing}
              </span>
            ))}
            {item.ingredients.length > 4 && (
              <span className="text-xs text-muted-foreground px-1 py-0.5">
                +{item.ingredients.length - 4}
              </span>
            )}
          </div>

          {/* Controls */}
          <div className="flex items-center justify-between pt-0.5">
            <Button
              variant="ghost"
              size="icon"
              className={`h-6 w-6 ${entry.specialPrice ? "text-yellow-500" : "text-muted-foreground hover:text-yellow-500"}`}
              title="Precio especial"
              onClick={() => onUpdateCart({ showSpecialForm: !entry.showSpecialForm })}
            >
              <Star className="w-3.5 h-3.5" fill={entry.specialPrice ? "currentColor" : "none"} />
            </Button>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                className="h-7 w-7"
                disabled={!entry.qty}
                onClick={() => onUpdateCart({ qty: Math.max(0, entry.qty - 1) })}
              >
                <Minus className="w-3 h-3" />
              </Button>
              <span className="w-5 text-center text-sm font-semibold">{entry.qty}</span>
              <Button
                variant="outline"
                size="icon"
                className="h-7 w-7"
                onClick={() => onUpdateCart({ qty: entry.qty + 1 })}
              >
                <Plus className="w-3 h-3" />
              </Button>
            </div>
          </div>

          {/* Precio especial inline form */}
          {entry.showSpecialForm && (
            <div className="flex gap-2 pt-1">
              <Input
                type="number"
                placeholder="Precio especial"
                className="h-8 text-sm"
                value={entry.specialPrice ?? ""}
                onChange={(e) =>
                  onUpdateCart({ specialPrice: e.target.value ? Number(e.target.value) : undefined })
                }
              />
              <Select
                value={entry.specialPriceMotivo ?? ""}
                onValueChange={(v) => onUpdateCart({ specialPriceMotivo: v })}
              >
                <SelectTrigger className="h-8 text-xs flex-1">
                  <SelectValue placeholder="Motivo" />
                </SelectTrigger>
                <SelectContent>
                  {MOTIVOS_ESPECIALES.map((m) => (
                    <SelectItem key={m} value={m}>{m}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </CardContent>
      </div>
    </Card>
  );
}

// ── Table Detail ───────────────────────────────────────────────────────────

function TableDetail({
  table,
  order,
  menu,
  onBack,
  onOpenTable,
  onConfirmOrder,
  onMarkDelivered,
  onCancelItem,
  onGenerateBill,
  onCloseTable,
}: {
  table: TableData;
  order: Order | undefined;
  menu: MenuItem[];
  onBack: () => void;
  onOpenTable: (id: string) => void;
  onConfirmOrder: (tableId: string, items: Omit<OrderItem, "id" | "status">[]) => void;
  onMarkDelivered: (orderId: string, itemId: string) => void;
  onCancelItem: (orderId: string, itemId: string) => void;
  onGenerateBill: (tableId: string) => void;
  onCloseTable: (tableId: string) => void;
}) {
  const hasActiveOrder = !!order && order.items.some((i) => i.status !== "CANCELADO");
  const [activeTab, setActiveTab] = useState<string>(hasActiveOrder ? "activo" : "nuevo");
  const [cart, setCart] = useState<Record<string, CartEntry>>({});
  const [search, setSearch] = useState("");

  const categories = ["Entradas", "Platos Principales", "Bebidas"] as const;

  const updateCart = (itemId: string, patch: Partial<CartEntry>) => {
    setCart((prev) => ({
      ...prev,
      [itemId]: { showSpecialForm: false, qty: 0, ...(prev[itemId] ?? {}), ...patch },
    }));
  };

  const searchTerm = search.toLowerCase().trim();
  const filteredMenu = searchTerm
    ? menu.filter(
        (m) =>
          m.name.toLowerCase().includes(searchTerm) ||
          m.description.toLowerCase().includes(searchTerm) ||
          m.ingredients.some((ing) => ing.toLowerCase().includes(searchTerm))
      )
    : menu;

  const cartCount = Object.values(cart).reduce((s, v) => s + v.qty, 0);
  const cartTotal = Object.entries(cart).reduce((sum, [id, v]) => {
    if (!v.qty) return sum;
    const item = menu.find((m) => m.id === id)!;
    return sum + (v.specialPrice ?? item.price) * v.qty;
  }, 0);

  const handleConfirmOrder = () => {
    const items = Object.entries(cart)
      .filter(([, v]) => v.qty > 0)
      .map(([itemId, v]) => {
        const menuItem = menu.find((m) => m.id === itemId)!;
        return {
          recipeId: itemId,
          name: menuItem.name,
          qty: v.qty,
          price: menuItem.price,
          ...(v.specialPrice ? { specialPrice: v.specialPrice } : {}),
          ...(v.specialPriceMotivo ? { specialPriceMotivo: v.specialPriceMotivo } : {}),
        };
      });
    onConfirmOrder(table.id, items);
    setCart({});
    setSearch("");
    setActiveTab("activo");
  };

  const handleCloseTable = () => {
    onCloseTable(table.id);
    onBack();
  };

  const allDone =
    !!order && order.items.every((i) => i.status === "ENTREGADO" || i.status === "CANCELADO");

  const orderTotal = order
    ? order.items
        .filter((i) => i.status !== "CANCELADO")
        .reduce((sum, i) => sum + (i.specialPrice ?? i.price) * i.qty, 0)
    : 0;

  const cfg = TABLE_STATUS[table.status];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={onBack}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <h1 className="text-xl font-bold font-display">Mesa {table.number}</h1>
        <span className={`text-xs font-medium px-2 py-1 rounded-full ml-auto ${cfg.color}`}>
          {cfg.label}
        </span>
      </div>

      {/* DISPONIBLE */}
      {table.status === "DISPONIBLE" && (
        <div className="py-8 flex flex-col items-center gap-4">
          <p className="text-muted-foreground text-sm">Mesa libre</p>
          <Button className="w-full max-w-xs" onClick={() => onOpenTable(table.id)}>
            Abrir mesa
          </Button>
        </div>
      )}

      {/* CERRADA */}
      {table.status === "CERRADA" && (
        <div className="py-8 text-center text-muted-foreground text-sm">Mesa cerrada</div>
      )}

      {/* ABIERTA / CON_PEDIDO / CUENTA_GENERADA */}
      {(table.status === "ABIERTA" ||
        table.status === "CON_PEDIDO" ||
        table.status === "CUENTA_GENERADA") && (
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="w-full">
            <TabsTrigger value="nuevo" className="flex-1">Nuevo Pedido</TabsTrigger>
            <TabsTrigger value="activo" className="flex-1" disabled={!hasActiveOrder}>
              Pedido Activo
            </TabsTrigger>
          </TabsList>

          {/* ── Nuevo Pedido ── */}
          <TabsContent value="nuevo" className="space-y-4 mt-3">
            {/* Search bar */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Buscar plato, descripción o ingrediente…"
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {filteredMenu.length === 0 ? (
              <p className="text-center text-muted-foreground text-sm py-8">
                Sin resultados para "{search}"
              </p>
            ) : searchTerm ? (
              /* Search results — flat list */
              <div className="space-y-2">
                {filteredMenu.map((item) => (
                  <MenuItemCard
                    key={item.id}
                    item={item}
                    entry={cart[item.id] ?? { qty: 0, showSpecialForm: false }}
                    onUpdateCart={(patch) => updateCart(item.id, patch)}
                  />
                ))}
              </div>
            ) : (
              /* Grouped by category */
              <div className="space-y-5">
                {categories.map((cat) => {
                  const items = menu.filter((m) => m.category === cat);
                  return (
                    <div key={cat}>
                      <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                        {cat}
                      </h3>
                      <div className="space-y-2">
                        {items.map((item) => (
                          <MenuItemCard
                            key={item.id}
                            item={item}
                            entry={cart[item.id] ?? { qty: 0, showSpecialForm: false }}
                            onUpdateCart={(patch) => updateCart(item.id, patch)}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Sticky confirm bar */}
            <div className="sticky bottom-0 bg-background pt-3 pb-2 border-t border-border">
              <div className="flex items-center justify-between mb-2 text-sm">
                <span className="text-muted-foreground">
                  {cartCount} ítem{cartCount !== 1 ? "s" : ""}
                </span>
                <span className="font-bold">${cartTotal.toLocaleString("es-CO")}</span>
              </div>
              <Button className="w-full" size="lg" disabled={cartCount === 0} onClick={handleConfirmOrder}>
                Confirmar Pedido
              </Button>
            </div>
          </TabsContent>

          {/* ── Pedido Activo ── */}
          <TabsContent value="activo" className="space-y-3 mt-3">
            {!order ? (
              <p className="text-muted-foreground text-sm">No hay pedido activo</p>
            ) : (
              <>
                <div className="space-y-2">
                  {order.items.map((item) => {
                    const sc = ITEM_STATUS[item.status];
                    const isCancelled = item.status === "CANCELADO";
                    return (
                      <Card key={item.id}>
                        <CardContent className="p-3">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <p className={`font-medium text-sm ${isCancelled ? "line-through text-muted-foreground" : ""}`}>
                                {item.name} ×{item.qty}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {item.specialPrice ? (
                                  <>
                                    <span className="line-through">${item.price.toLocaleString("es-CO")}</span>
                                    {" → "}${item.specialPrice.toLocaleString("es-CO")}
                                    {item.specialPriceMotivo && (
                                      <span className="text-yellow-600"> ({item.specialPriceMotivo})</span>
                                    )}
                                  </>
                                ) : (
                                  `$${item.price.toLocaleString("es-CO")}`
                                )}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${sc.badgeClass}`}>
                                {sc.label}
                              </span>
                              {item.status === "LISTO" && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 px-2 text-xs border-green-300 text-green-700 hover:bg-green-50"
                                  onClick={() => onMarkDelivered(order.id, item.id)}
                                >
                                  Entregar
                                </Button>
                              )}
                              {item.status === "PENDIENTE" && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                                  onClick={() => onCancelItem(order.id, item.id)}
                                >
                                  <X className="w-3.5 h-3.5" />
                                </Button>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between py-2 border-t border-border">
                  <span className="font-semibold text-sm">Total</span>
                  <span className="font-bold text-lg">${orderTotal.toLocaleString("es-CO")}</span>
                </div>

                <div className="flex flex-col gap-2">
                  {table.status === "CON_PEDIDO" && (
                    <Button variant="outline" className="w-full" onClick={() => onGenerateBill(table.id)}>
                      <Receipt className="w-4 h-4 mr-2" />
                      Generar cuenta
                    </Button>
                  )}
                  <Button className="w-full" disabled={!allDone} onClick={handleCloseTable}>
                    <CheckCircle className="w-4 h-4 mr-2" />
                    Cerrar mesa
                    {!allDone && (
                      <span className="ml-1 text-xs opacity-60 font-normal">
                        (entregar todos los ítems primero)
                      </span>
                    )}
                  </Button>
                </div>
              </>
            )}
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}

// ── Main Waiter page ───────────────────────────────────────────────────────

export default function Waiter() {
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const {
    tables,
    orders,
    menu,
    openTable,
    confirmOrder,
    markDelivered,
    cancelItem,
    generateBill,
    closeTable,
    getOrderForTable,
  } = useOrders();

  const liveTable = selectedTableId ? tables.find((t) => t.id === selectedTableId) ?? null : null;

  return (
    <div className="animate-fade-in">
      {liveTable ? (
        <TableDetail
          key={liveTable.id}
          table={liveTable}
          order={getOrderForTable(liveTable.id)}
          menu={menu}
          onBack={() => setSelectedTableId(null)}
          onOpenTable={openTable}
          onConfirmOrder={confirmOrder}
          onMarkDelivered={markDelivered}
          onCancelItem={cancelItem}
          onGenerateBill={generateBill}
          onCloseTable={closeTable}
        />
      ) : (
        <TablesGrid tables={tables} orders={orders} onSelectTable={setSelectedTableId} />
      )}
    </div>
  );
}
