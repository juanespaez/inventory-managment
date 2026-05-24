import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  useOrders,
  TableStatus,
  MenuCategory,
  OrderItem,
} from "@/contexts/OrdersContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { ArrowLeft, ShoppingCart, Receipt, CheckCircle, X, Search, Users, Minus, Plus } from "lucide-react";
import MenuItemCard from "./MenuItemCard";

// ── Seats (Recomendación #13) ─────────────────────────────────────────────
// Stored client-side per table — no schema change. Seat assignment is folded
// into the picky_note when the order is confirmed, so the chef can see it.
const SEATS_KEY = (tableId: string) => `restaurant_table_seats_${tableId}`;
const SEAT_ASSIGN_KEY = (tableId: string) => `restaurant_seat_assign_${tableId}`;

const loadSeats = (tableId: string): number => {
  try {
    const v = localStorage.getItem(SEATS_KEY(tableId));
    const n = v ? parseInt(v, 10) : 0;
    return Number.isFinite(n) && n > 0 && n <= 12 ? n : 0;
  } catch { return 0; }
};

const loadAssignments = (tableId: string): Record<string, number> => {
  try {
    const v = localStorage.getItem(SEAT_ASSIGN_KEY(tableId));
    return v ? JSON.parse(v) : {};
  } catch { return {}; }
};

// ── Category card config ───────────────────────────────────────────────────

const CATEGORY_GRADIENTS = [
  "from-amber-400 to-orange-500",
  "from-emerald-400 to-teal-600",
  "from-rose-400 to-pink-600",
  "from-sky-400 to-blue-600",
  "from-violet-400 to-purple-600",
  "from-lime-400 to-green-600",
  "from-fuchsia-400 to-pink-600",
  "from-cyan-400 to-blue-500",
];

const CATEGORY_EMOJIS: Record<string, string> = {
  entradas:      "🫓",
  bebidas:       "🥤",
  postres:       "🍮",
  carnes:        "🥩",
  pollos:        "🍗",
  pescados:      "🐟",
  ensalada:      "🥗",
  extras:        "➕",
  "plato fuerte":"🍽️",
  "platos típicos":"🍲",
  "menú infantil":"🧒",
};

const getCategoryEmoji = (name: string) =>
  CATEGORY_EMOJIS[name.toLowerCase()] ?? "🍴";

const getCategoryGradient = (index: number) =>
  CATEGORY_GRADIENTS[index % CATEGORY_GRADIENTS.length];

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

export default function TableDetail() {
  const { tableId } = useParams<{ tableId: string }>();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const {
    tables,
    menu,
    pendingCart,
    confirmPendingOrder,
    clearPendingCart,
    openTable,
    getOrderForTable,
    markDelivered,
    cancelItem,
    generateBill,
    closeTable,
    setPendingCartItem,
  } = useOrders();

  // Seats — recommendation feature
  const [seatCount, setSeatCount] = useState<number>(() => tableId ? loadSeats(tableId) : 0);
  const [seatAssignments, setSeatAssignments] = useState<Record<string, number>>(
    () => tableId ? loadAssignments(tableId) : {}
  );

  useEffect(() => {
    if (!tableId) return;
    if (seatCount > 0) localStorage.setItem(SEATS_KEY(tableId), String(seatCount));
    else localStorage.removeItem(SEATS_KEY(tableId));
  }, [seatCount, tableId]);

  useEffect(() => {
    if (!tableId) return;
    localStorage.setItem(SEAT_ASSIGN_KEY(tableId), JSON.stringify(seatAssignments));
  }, [seatAssignments, tableId]);

  const assignSeat = (recipeId: string, seat: number | null) => {
    setSeatAssignments((prev) => {
      const next = { ...prev };
      if (seat === null) delete next[recipeId];
      else next[recipeId] = seat;
      return next;
    });
  };

  const table = tables.find((t) => t.id === tableId);
  if (!table) return <p className="text-muted-foreground">Mesa no encontrada.</p>;

  const order = getOrderForTable(table.id);
  const cfg = TABLE_STATUS[table.status];

  // Pending cart summary
  const cartCount = Object.values(pendingCart).reduce((s, v) => s + v.qty, 0);
  const cartTotal = Object.entries(pendingCart).reduce((sum, [id, v]) => {
    const item = menu.find((m) => m.id === id);
    return sum + (v.specialPrice ?? (item?.price ?? 0)) * v.qty;
  }, 0);

  const activeOrderItems = order?.items.filter((i) => i.status !== "CANCELADO") ?? [];
  const orderTotal = activeOrderItems.reduce(
    (sum, i) => sum + (i.specialPrice ?? i.price) * i.qty,
    0
  );
  const allDone = !!order && order.items.every(
    (i) => i.status === "ENTREGADO" || i.status === "CANCELADO"
  );

  const searchTerm = search.toLowerCase().trim();
  const searchResults = searchTerm
    ? menu.filter(
        (m) =>
          m.name.toLowerCase().includes(searchTerm) ||
          (m.description ?? "").toLowerCase().includes(searchTerm)
      )
    : [];

  const handleCloseTable = () => {
    closeTable(table.id);
    setSeatCount(0);
    setSeatAssignments({});
    navigate("/waiter");
  };

  // Confirm the cart, folding seat info into picky_note so the kitchen sees it.
  const handleConfirmCart = () => {
    Object.entries(pendingCart).forEach(([id, entry]) => {
      const seat = seatAssignments[id];
      if (!seat) return;
      const existing = entry.pickyNote ?? "";
      // Avoid double-stamping when re-confirming
      if (existing.includes(`Silla ${seat}`)) return;
      const tag = `Silla ${seat}`;
      const merged = existing ? `${tag} · ${existing}` : tag;
      setPendingCartItem(id, { pickyNote: merged });
    });
    setSeatAssignments({});
    confirmPendingOrder(table.id);
  };

  return (
    <div className="animate-fade-in space-y-5">
      {/* Header */}
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => navigate("/waiter")}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <h1 className="text-xl font-bold font-display">Mesa {table.number}</h1>
        <span className={`text-xs font-medium px-2 py-1 rounded-full ml-auto ${cfg.color}`}>
          {cfg.label}
        </span>
      </div>

      {/* DISPONIBLE — open table */}
      {table.status === "DISPONIBLE" && (
        <div className="py-8 flex flex-col items-center gap-6">
          <p className="text-muted-foreground text-sm">Mesa libre</p>

          {/* People picker */}
          <div className="flex flex-col items-center gap-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Users className="w-4 h-4" />
              <span>¿Cuántas personas?</span>
            </div>
            <div className="flex items-center gap-4">
              <Button
                variant="outline"
                size="icon"
                className="h-10 w-10"
                disabled={seatCount <= 1}
                onClick={() => setSeatCount((n) => Math.max(1, n - 1))}
              >
                <Minus className="w-4 h-4" />
              </Button>
              <span className="w-10 text-center text-2xl font-bold tabular-nums">{seatCount || 1}</span>
              <Button
                variant="outline"
                size="icon"
                className="h-10 w-10"
                disabled={seatCount >= 12}
                onClick={() => setSeatCount((n) => Math.min(12, (n || 1) + 1))}
              >
                <Plus className="w-4 h-4" />
              </Button>
            </div>
          </div>

          <Button
            className="w-full max-w-xs"
            onClick={() => {
              if (seatCount === 0) setSeatCount(1);
              openTable(table.id);
            }}
          >
            Abrir mesa
          </Button>
        </div>
      )}

      {/* CERRADA */}
      {table.status === "CERRADA" && (
        <div className="py-8 text-center text-muted-foreground text-sm">Mesa cerrada</div>
      )}

      {/* ACTIVE TABLE — category grid */}
      {(table.status === "ABIERTA" ||
        table.status === "CON_PEDIDO" ||
        table.status === "CUENTA_GENERADA") && (
        <>
          {/* Comensales — visual seats around the table */}
          <section className="rounded-xl border border-border bg-card p-3 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-muted-foreground" />
                <h2 className="text-sm font-semibold">Comensales</h2>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  className="h-7 w-7"
                  disabled={seatCount <= 0}
                  onClick={() => setSeatCount((n) => Math.max(0, n - 1))}
                  aria-label="Quitar silla"
                >
                  <Minus className="w-3 h-3" />
                </Button>
                <span className="w-7 text-center text-sm font-bold tabular-nums">{seatCount}</span>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-7 w-7"
                  disabled={seatCount >= 12}
                  onClick={() => setSeatCount((n) => Math.min(12, n + 1))}
                  aria-label="Agregar silla"
                >
                  <Plus className="w-3 h-3" />
                </Button>
              </div>
            </div>
            {seatCount > 0 && (
              <div className="flex flex-wrap gap-2 justify-center">
                {Array.from({ length: seatCount }).map((_, idx) => {
                  const seatNumber = idx + 1;
                  const itemsHere = Object.entries(seatAssignments).filter(([, s]) => s === seatNumber).length;
                  return (
                    <div
                      key={seatNumber}
                      className={`flex flex-col items-center justify-center w-14 h-14 rounded-full border-2 ${
                        itemsHere > 0 ? "border-primary bg-primary/10" : "border-muted bg-muted/30"
                      }`}
                      title={`Silla ${seatNumber}`}
                    >
                      <span className="text-sm font-bold">{seatNumber}</span>
                      {itemsHere > 0 && (
                        <span className="text-[10px] text-primary font-medium">{itemsHere} ítem{itemsHere !== 1 ? "s" : ""}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            {seatCount === 0 && (
              <p className="text-xs text-muted-foreground text-center">Indica cuántos comensales hay para asignar platos por silla.</p>
            )}
          </section>

          {/* Search bar */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Buscar plato, ingrediente…"
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {/* Search results */}
          {searchTerm && (
            <section className="space-y-2">
              {searchResults.length === 0 ? (
                <p className="text-center text-muted-foreground text-sm py-6">
                  Sin resultados para "{search}"
                </p>
              ) : (
                <div className="space-y-2">
                  {searchResults.map((item) => (
                    <MenuItemCard
                      key={item.id}
                      item={item}
                      entry={pendingCart[item.id] ?? { qty: 0 }}
                      onUpdate={(patch) => setPendingCartItem(item.id, patch)}
                      onDetail={() =>
                        navigate(`/waiter/table/${table.id}/menu/${encodeURIComponent(item.category)}/item/${item.id}`)
                      }
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Category cards 2×2 */}
          {!searchTerm && <section>
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              Agregar al pedido
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {[...new Set(menu.map((m) => m.category))].map((catName, idx) => {
                const itemsInCart = Object.entries(pendingCart)
                  .filter(([id, v]) => {
                    const menuItem = menu.find((m) => m.id === id);
                    return menuItem?.category === catName && v.qty > 0;
                  })
                  .reduce((sum, [, v]) => sum + v.qty, 0);

                return (
                  <button
                    key={catName}
                    onClick={() =>
                      navigate(`/waiter/table/${table.id}/menu/${encodeURIComponent(catName)}`)
                    }
                    className={`relative flex flex-col items-center justify-center gap-3 rounded-2xl bg-gradient-to-br ${getCategoryGradient(idx)} min-h-[270px] p-5 text-white shadow-md hover:shadow-xl hover:scale-[1.02] active:scale-[0.98] transition-all select-none cursor-pointer`}
                  >
                    {itemsInCart > 0 && (
                      <span className="absolute top-3 right-3 bg-white text-gray-900 text-xs font-bold px-2 py-0.5 rounded-full shadow">
                        {itemsInCart}
                      </span>
                    )}
                    <span className="text-6xl drop-shadow-sm leading-none">{getCategoryEmoji(catName)}</span>
                    <div className="text-center">
                      <p className="font-bold text-lg leading-tight drop-shadow-sm">{catName}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>}

          {/* Pending cart summary */}
          {cartCount > 0 && (
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  <ShoppingCart className="w-4 h-4" />
                  Por confirmar
                  <span className="bg-primary text-primary-foreground text-xs font-bold px-1.5 py-0.5 rounded-full">
                    {cartCount}
                  </span>
                </h2>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs text-muted-foreground h-7"
                  onClick={clearPendingCart}
                >
                  Vaciar
                </Button>
              </div>
              <div className="flex items-center justify-between py-2 px-3 bg-muted rounded-lg">
                <span className="text-sm text-muted-foreground">
                  {cartCount} ítem{cartCount !== 1 ? "s" : ""}
                </span>
                <span className="font-bold">${cartTotal.toLocaleString("es-CO")}</span>
              </div>

              {/* Per-item seat assignment (only when seats are set up) */}
              {seatCount > 0 && (
                <div className="space-y-1.5 border border-dashed border-border rounded-lg p-2">
                  <p className="text-xs font-medium text-muted-foreground">Asignar a silla</p>
                  {Object.entries(pendingCart).filter(([, v]) => v.qty > 0).map(([id]) => {
                    const item = menu.find((m) => m.id === id);
                    if (!item) return null;
                    const assigned = seatAssignments[id] ?? 0;
                    return (
                      <div key={id} className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate flex-1">{item.name}</span>
                        <select
                          className="h-7 rounded-md border border-input bg-background px-1.5 text-xs"
                          value={assigned}
                          onChange={(e) => {
                            const v = parseInt(e.target.value, 10);
                            assignSeat(id, v > 0 ? v : null);
                          }}
                        >
                          <option value={0}>—</option>
                          {Array.from({ length: seatCount }).map((_, i) => (
                            <option key={i + 1} value={i + 1}>Silla {i + 1}</option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>
              )}

              <Button
                className="w-full"
                onClick={handleConfirmCart}
              >
                Confirmar pedido
              </Button>
            </section>
          )}

          {/* Active order */}
          {order && activeOrderItems.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                Pedido activo
              </h2>
              <div className="space-y-2">
                {order.items.map((item) => {
                  const sc = ITEM_STATUS[item.status];
                  const isCancelled = item.status === "CANCELADO";
                  return (
                    <Card key={item.id}>
                      <CardContent className="p-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <p
                              className={`font-medium text-sm ${
                                isCancelled ? "line-through text-muted-foreground" : ""
                              }`}
                            >
                              {item.name} ×{item.qty}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {item.specialPrice ? (
                                <>
                                  <span className="line-through">
                                    ${item.price.toLocaleString("es-CO")}
                                  </span>
                                  {" → "}${item.specialPrice.toLocaleString("es-CO")}
                                  {item.specialPriceMotivo && (
                                    <span className="text-yellow-600">
                                      {" "}({item.specialPriceMotivo})
                                    </span>
                                  )}
                                </>
                              ) : (
                                `$${item.price.toLocaleString("es-CO")}`
                              )}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={`text-xs font-medium px-2 py-0.5 rounded-full ${sc.badgeClass}`}
                            >
                              {sc.label}
                            </span>
                            {item.status === "LISTO" && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-xs border-green-300 text-green-700 hover:bg-green-50"
                                onClick={() => markDelivered(order.id, item.id)}
                              >
                                Entregar
                              </Button>
                            )}
                            {item.status === "PENDIENTE" && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                                onClick={() => cancelItem(order.id, item.id)}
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
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => generateBill(table.id)}
                  >
                    <Receipt className="w-4 h-4 mr-2" />
                    Generar cuenta
                  </Button>
                )}
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button className="w-full" disabled={!allDone}>
                      <CheckCircle className="w-4 h-4 mr-2" />
                      Cerrar mesa
                      {!allDone && (
                        <span className="ml-1 text-xs opacity-60 font-normal">
                          (entregar todos primero)
                        </span>
                      )}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>¿Cerrar mesa {table.number}?</AlertDialogTitle>
                      <AlertDialogDescription>
                        El pago se registra como confirmado. La mesa quedará disponible de inmediato.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                      <AlertDialogAction onClick={handleCloseTable}>Confirmar</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
