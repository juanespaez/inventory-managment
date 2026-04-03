import { useState } from "react";
import { MenuItem, PendingCartItem } from "@/contexts/OrdersContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Minus, Star } from "lucide-react";

const CATEGORY_GRADIENT: Record<MenuItem["category"], string> = {
  "Entradas":     "from-amber-400 to-orange-500",
  "Plato Fuerte": "from-emerald-400 to-teal-600",
  "Postres":      "from-rose-400 to-pink-600",
  "Bebidas":      "from-sky-400 to-blue-600",
};

const MOTIVOS = ["Cortesía", "Promoción", "Error anterior", "Cliente VIP"];

interface MenuItemCardProps {
  item: MenuItem;
  entry: PendingCartItem;
  onUpdate: (patch: Partial<PendingCartItem>) => void;
  onDetail?: () => void;
}

export default function MenuItemCard({ item, entry, onUpdate, onDetail }: MenuItemCardProps) {
  const [showSpecialForm, setShowSpecialForm] = useState(false);
  const gradient = CATEGORY_GRADIENT[item.category];
  const isInCart = entry.qty > 0;

  return (
    <Card
      className={`overflow-hidden transition-shadow${
        isInCart ? "ring-2 ring-primary shadow-md" : "hover:shadow-md"
      }`}
    >
      <div
        className={`flex${onDetail ? " cursor-pointer" : ""}`}
        onClick={onDetail}
      >
        {/* Image placeholder */}
        <div
          className={`w-24 aspect-square shrink-0 bg-gradient-to-br ${gradient} flex items-center justify-center text-4xl select-none`}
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
              className={`h-6 w-6 ${
                entry.specialPrice
                  ? "text-yellow-500"
                  : "text-muted-foreground hover:text-yellow-500"
              }`}
              title="Precio especial"
              onClick={(e) => { e.stopPropagation(); setShowSpecialForm((v) => !v); }}
            >
              <Star className="w-3.5 h-3.5" fill={entry.specialPrice ? "currentColor" : "none"} />
            </Button>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                className="h-7 w-7"
                disabled={!entry.qty}
                onClick={(e) => { e.stopPropagation(); onUpdate({ qty: Math.max(0, entry.qty - 1) }); }}
              >
                <Minus className="w-3 h-3" />
              </Button>
              <span className="w-5 text-center text-sm font-semibold">{entry.qty}</span>
              <Button
                variant="outline"
                size="icon"
                className="h-7 w-7"
                onClick={(e) => { e.stopPropagation(); onUpdate({ qty: entry.qty + 1 }); }}
              >
                <Plus className="w-3 h-3" />
              </Button>
            </div>
          </div>

          {/* Precio especial inline form */}
          {showSpecialForm && (
            <div className="flex gap-2 pt-1">
              <Input
                type="number"
                placeholder="Precio especial"
                className="h-8 text-sm"
                value={entry.specialPrice ?? ""}
                onChange={(e) =>
                  onUpdate({ specialPrice: e.target.value ? Number(e.target.value) : undefined })
                }
              />
              <Select
                value={entry.specialPriceMotivo ?? ""}
                onValueChange={(v) => onUpdate({ specialPriceMotivo: v })}
              >
                <SelectTrigger className="h-8 text-xs flex-1">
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
        </CardContent>
      </div>
    </Card>
  );
}
