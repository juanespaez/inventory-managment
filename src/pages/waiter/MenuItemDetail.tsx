import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useOrders, MenuCategory } from "@/contexts/OrdersContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ArrowLeft, Clock, Plus, Minus, Star, AlertTriangle, SlidersHorizontal, ShieldAlert } from "lucide-react";

const CATEGORY_GRADIENT: Record<MenuCategory, string> = {
  "Entradas":     "from-amber-400 to-orange-500",
  "Plato Fuerte": "from-emerald-400 to-teal-600",
  "Postres":      "from-rose-400 to-pink-600",
  "Bebidas":      "from-sky-400 to-blue-600",
};

const MOTIVOS = ["Cortesía", "Promoción", "Error anterior", "Cliente VIP"];

export default function MenuItemDetail() {
  const { tableId, category, itemId } = useParams<{
    tableId: string;
    category: string;
    itemId: string;
  }>();
  const navigate = useNavigate();
  const { menu, pendingCart, setPendingCartItem } = useOrders();
  const [showSpecialForm, setShowSpecialForm] = useState(false);
  const [showPickyForm, setShowPickyForm] = useState(false);
  const [showAllergyForm, setShowAllergyForm] = useState(false);

  const item = menu.find((m) => m.id === itemId);
  if (!item) return <p className="text-muted-foreground p-4">Plato no encontrado.</p>;

  const entry = pendingCart[item.id] ?? { qty: 0 };
  const gradient = CATEGORY_GRADIENT[item.category];

  const handleBack = () => {
    if (window.history.length <= 1) {
      navigate(`/waiter/table/${tableId}/menu/${category}`);
    } else {
      navigate(-1);
    }
  };

  return (
    <div className="animate-fade-in pb-28">
      {/* Header */}
      <div className="flex items-center justify-between mb-0">
        <Button variant="ghost" size="icon" onClick={handleBack}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <span className="text-xs font-medium px-2 py-1 rounded-full bg-muted text-muted-foreground mr-1">
          {item.category}
        </span>
      </div>

      {/* Hero */}
      <div
        className={`w-full h-56 bg-gradient-to-br ${gradient} flex items-center justify-center rounded-2xl`}
      >
        <span className="text-8xl drop-shadow-md select-none">{item.emoji}</span>
      </div>

      {/* Info block */}
      <div className="mt-5 space-y-4">
        {/* Name + price */}
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-2xl font-bold leading-tight">{item.name}</h1>
          <div className="shrink-0 text-right">
            {entry.specialPrice ? (
              <>
                <p className="text-xs text-muted-foreground line-through">
                  ${item.price.toLocaleString("es-CO")}
                </p>
                <p className="text-xl font-bold text-primary">
                  ${entry.specialPrice.toLocaleString("es-CO")}
                </p>
              </>
            ) : (
              <p className="text-xl font-bold text-primary">
                ${item.price.toLocaleString("es-CO")}
              </p>
            )}
          </div>
        </div>

        {/* Prep time + tags */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1 text-xs bg-muted text-muted-foreground px-2.5 py-1 rounded-full">
            <Clock className="w-3 h-3" />
            {item.prepTime}
          </span>
          {item.tags.map((tag) => (
            <span
              key={tag}
              className="text-xs bg-primary/10 text-primary font-medium px-2.5 py-1 rounded-full"
            >
              {tag}
            </span>
          ))}
        </div>

        {/* Story */}
        <p className="text-sm text-muted-foreground italic leading-relaxed">{item.story}</p>

        {/* Ingredients */}
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
            Ingredientes
          </p>
          <div className="flex flex-wrap gap-1.5">
            {item.ingredients.map((ing) => (
              <span
                key={ing}
                className="text-xs bg-muted text-muted-foreground px-2.5 py-1 rounded-full"
              >
                {ing}
              </span>
            ))}
          </div>
        </div>

        {/* Allergens */}
        {item.allergens.length > 0 && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
              Alérgenos
            </p>
            <div className="flex flex-wrap gap-1.5">
              {item.allergens.map((a) => (
                <span
                  key={a}
                  className="flex items-center gap-1 text-xs bg-amber-50 text-amber-700 border border-amber-200 px-2.5 py-1 rounded-full"
                >
                  <AlertTriangle className="w-3 h-3" />
                  {a}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Add to order */}
        <div className="border-t border-border pt-4 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Agregar al pedido
          </p>

          {/* Qty + special price row */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="icon"
                className="h-10 w-10"
                disabled={!entry.qty}
                onClick={() => setPendingCartItem(item.id, { qty: Math.max(0, entry.qty - 1) })}
              >
                <Minus className="w-4 h-4" />
              </Button>
              <span className="w-8 text-center text-lg font-bold">{entry.qty}</span>
              <Button
                variant="outline"
                size="icon"
                className="h-10 w-10"
                onClick={() => setPendingCartItem(item.id, { qty: entry.qty + 1 })}
              >
                <Plus className="w-4 h-4" />
              </Button>
            </div>

            <Button
              variant="ghost"
              size="sm"
              className={`gap-1.5 ${
                entry.specialPrice ? "text-yellow-500" : "text-muted-foreground hover:text-yellow-500"
              }`}
              onClick={() => setShowSpecialForm((v) => !v)}
            >
              <Star
                className="w-4 h-4"
                fill={entry.specialPrice ? "currentColor" : "none"}
              />
              Precio especial
            </Button>
          </div>

          {/* Special price form */}
          {showSpecialForm && (
            <div className="flex gap-2">
              <Input
                type="number"
                placeholder="Precio especial"
                className="h-9 text-sm"
                value={entry.specialPrice ?? ""}
                onChange={(e) =>
                  setPendingCartItem(item.id, {
                    specialPrice: e.target.value ? Number(e.target.value) : undefined,
                  })
                }
              />
              <Select
                value={entry.specialPriceMotivo ?? ""}
                onValueChange={(v) => setPendingCartItem(item.id, { specialPriceMotivo: v })}
              >
                <SelectTrigger className="h-9 text-xs flex-1">
                  <SelectValue placeholder="Motivo" />
                </SelectTrigger>
                <SelectContent>
                  {MOTIVOS.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Dietary options row */}
          <div className="flex items-center gap-2">
            {/* Picky eater toggle */}
            <Button
              variant="ghost"
              size="sm"
              className={`gap-1.5 ${
                entry.pickyNote ? "text-amber-500" : "text-muted-foreground hover:text-amber-500"
              }`}
              onClick={() => setShowPickyForm((v) => !v)}
            >
              <SlidersHorizontal className="w-4 h-4" />
              Preferencias
            </Button>

            {/* Allergy toggle */}
            <Button
              variant="ghost"
              size="sm"
              className={`gap-1.5 ${
                entry.allergyNote ? "text-red-500" : "text-muted-foreground hover:text-red-500"
              }`}
              onClick={() => setShowAllergyForm((v) => !v)}
            >
              <ShieldAlert className="w-4 h-4" />
              Alérgico
            </Button>
          </div>

          {/* Picky eater form */}
          {showPickyForm && (
            <div className="flex gap-2">
              <Input
                autoFocus
                placeholder="Ej: sin tomate, sin cebolla, sin picante…"
                className="h-9 text-sm"
                value={entry.pickyNote ?? ""}
                onChange={(e) =>
                  setPendingCartItem(item.id, { pickyNote: e.target.value || undefined })
                }
              />
              <Button size="sm" className="h-9 shrink-0" onClick={() => setShowPickyForm(false)}>
                Listo ✓
              </Button>
            </div>
          )}
          {!showPickyForm && entry.pickyNote && (
            <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
              📝 {entry.pickyNote}
            </p>
          )}

          {/* Allergy form */}
          {showAllergyForm && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2">
                <ShieldAlert className="w-4 h-4 text-red-500 shrink-0" />
                <Input
                  autoFocus
                  placeholder="Ej: alérgico al queso, sin lácteos…"
                  className="h-8 text-sm border-0 bg-transparent p-0 focus-visible:ring-0 text-red-700 placeholder:text-red-300"
                  value={entry.allergyNote ?? ""}
                  onChange={(e) =>
                    setPendingCartItem(item.id, { allergyNote: e.target.value || undefined })
                  }
                />
              </div>
              <Button size="sm" className="h-9 w-full bg-red-500 hover:bg-red-600 text-white" onClick={() => setShowAllergyForm(false)}>
                Listo ✓
              </Button>
            </div>
          )}
          {!showAllergyForm && entry.allergyNote && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-1.5">
              ⚠️ {entry.allergyNote}
            </p>
          )}
        </div>
      </div>

      {/* Sticky CTA */}
      {entry.qty > 0 && (
        <div className="fixed bottom-0 left-0 right-0 bg-background border-t border-border p-4 z-10">
          <div className="max-w-2xl mx-auto">
            <Button className="w-full h-12 text-base" onClick={handleBack}>
              Agregar {entry.qty} — ${((entry.specialPrice ?? item.price) * entry.qty).toLocaleString("es-CO")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
