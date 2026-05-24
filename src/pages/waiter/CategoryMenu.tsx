import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useOrders } from "@/contexts/OrdersContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Search, ShoppingCart } from "lucide-react";
import MenuItemCard from "./MenuItemCard";

const CATEGORY_GRADIENT: Record<string, string> = {
  "entradas":       "from-amber-400 to-orange-500",
  "plato fuerte":   "from-emerald-400 to-teal-600",
  "postres":        "from-rose-400 to-pink-600",
  "bebidas":        "from-sky-400 to-blue-600",
  "carnes":         "from-red-400 to-rose-600",
  "pollos":         "from-yellow-400 to-orange-500",
  "pescados":       "from-cyan-400 to-blue-500",
  "ensalada":       "from-lime-400 to-green-600",
  "extras":         "from-violet-400 to-purple-600",
  "platos típicos": "from-emerald-400 to-teal-600",
  "menú infantil":  "from-fuchsia-400 to-pink-600",
};

export default function CategoryMenu() {
  const { tableId, category } = useParams<{ tableId: string; category: string }>();
  const navigate = useNavigate();
  const { menu, pendingCart, setPendingCartItem, confirmPendingOrder } = useOrders();

  const [search, setSearch] = useState("");

  const categoryName = decodeURIComponent(category ?? "");
  const gradient = CATEGORY_GRADIENT[categoryName.toLowerCase()] ?? "from-gray-400 to-gray-600";

  const searchTerm = search.toLowerCase().trim();

  // All items for this category
  const categoryItems = menu.filter((m) => m.category === categoryName);

  // Apply search: when searching, include items from ALL categories
  const displayItems = searchTerm
    ? menu.filter(
        (m) =>
          m.name.toLowerCase().includes(searchTerm) ||
          (m.description ?? "").toLowerCase().includes(searchTerm)
      )
    : categoryItems;

  const isSearchingGlobally = searchTerm && displayItems.some((i) => i.category !== categoryName);

  // Cart summary
  const cartCount = Object.values(pendingCart).reduce((s, v) => s + v.qty, 0);
  const cartTotal = Object.entries(pendingCart).reduce((sum, [id, v]) => {
    const item = menu.find((m) => m.id === id);
    return sum + (v.specialPrice ?? (item?.price ?? 0)) * v.qty;
  }, 0);

  return (
    <div className="animate-fade-in space-y-4">
      {/* Header */}
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate(`/waiter/table/${tableId}`)}
        >
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div className="flex items-center gap-2">
          <div
            className={`w-8 h-8 rounded-lg bg-gradient-to-br ${gradient} flex items-center justify-center text-lg`}
          >
            {categoryItems[0]?.emoji ?? "🍴"}
          </div>
          <h1 className="text-xl font-bold font-display">{categoryName}</h1>
        </div>
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Buscar plato, ingrediente…"
          className="pl-9"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          autoFocus
        />
      </div>

      {isSearchingGlobally && (
        <p className="text-xs text-muted-foreground px-1">
          Mostrando resultados de todo el menú
        </p>
      )}

      {/* Items list */}
      {displayItems.length === 0 ? (
        <p className="text-center text-muted-foreground text-sm py-10">
          Sin resultados para "{search}"
        </p>
      ) : (
        <div className="space-y-2 pb-28">
          {displayItems.map((item) => (
            <MenuItemCard
              key={item.id}
              item={item}
              entry={pendingCart[item.id] ?? { qty: 0 }}
              onUpdate={(patch) => setPendingCartItem(item.id, patch)}
              onDetail={() =>
                navigate(`/waiter/table/${tableId}/menu/${encodeURIComponent(item.category)}/item/${item.id}`)
              }
            />
          ))}
        </div>
      )}

      {/* Sticky cart footer */}
      {cartCount > 0 && (
        <div className="fixed bottom-0 right-0 left-0 bg-background border-t border-border p-4 z-10">
          <div className="max-w-2xl mx-auto flex items-center gap-3">
            <div className="flex-1 flex items-center justify-between text-sm">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <ShoppingCart className="w-4 h-4" />
                {cartCount} ítem{cartCount !== 1 ? "s" : ""}
              </span>
              <span className="font-bold">${cartTotal.toLocaleString("es-CO")}</span>
            </div>
            <Button
              className="shrink-0"
              onClick={() => {
                confirmPendingOrder(tableId!);
                navigate(`/waiter/table/${tableId}`);
              }}
            >
              Confirmar pedido
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
