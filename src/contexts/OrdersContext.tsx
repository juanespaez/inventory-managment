import React, { createContext, useContext, useState, useEffect, useRef, ReactNode } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { useAuth } from "./AuthContext";

export type ItemStatus = "PENDIENTE" | "EN_PREPARACION" | "LISTO" | "ENTREGADO" | "SIN_STOCK" | "CANCELADO";
export type TableStatus = "DISPONIBLE" | "ABIERTA" | "CON_PEDIDO" | "CUENTA_GENERADA" | "CERRADA";
export type MenuCategory = "Entradas" | "Plato Fuerte" | "Postres" | "Bebidas";

export interface OrderItem {
  id: string;
  recipeId: string;
  name: string;
  qty: number;
  price: number;
  status: ItemStatus;
  specialPrice?: number;
  specialPriceMotivo?: string;
  pickyNote?: string;
  allergyNote?: string;
}

export interface Order {
  id: string;
  tableId: string;
  items: OrderItem[];
  createdAt: string;
}

export interface TableData {
  id: string;
  number: number;
  status: TableStatus;
  orderId?: string;
}

export interface MenuItem {
  id: string;
  name: string;
  price: number;
  category: MenuCategory;
  description: string;
  ingredients: string[];
  emoji: string;
  story: string;
  allergens: string[];
  prepTime: string;
  tags: string[];
}

export interface PendingCartItem {
  qty: number;
  specialPrice?: number;
  specialPriceMotivo?: string;
  pickyNote?: string;
  allergyNote?: string;
}

interface ShiftRecommendation {
  day: string;
  items: { ingredient: string; qty: string }[];
}

interface OrdersContextType {
  tables: TableData[];
  orders: Order[];
  menu: MenuItem[];
  shiftConfirmed: boolean;
  shiftRecommendation: ShiftRecommendation;
  pendingCart: Record<string, PendingCartItem>;
  setPendingCartItem: (recipeId: string, patch: Partial<PendingCartItem>) => void;
  clearPendingCart: () => void;
  confirmPendingOrder: (tableId: string) => void;
  confirmShift: () => void;
  openTable: (tableId: string) => void;
  confirmOrder: (tableId: string, items: Omit<OrderItem, "id" | "status">[]) => void;
  startOrderPreparation: (orderId: string) => void;
  markOrderReady: (orderId: string) => void;
  markDelivered: (orderId: string, itemId: string) => void;
  cancelItem: (orderId: string, itemId: string) => void;
  generateBill: (tableId: string) => void;
  closeTable: (tableId: string) => void;
  closeShift: () => void;
  getOrderForTable: (tableId: string) => Order | undefined;
}

const OrdersContext = createContext<OrdersContextType | null>(null);

// eslint-disable-next-line react-refresh/only-export-components
export const useOrders = () => {
  const ctx = useContext(OrdersContext);
  if (!ctx) throw new Error("useOrders must be inside OrdersProvider");
  return ctx;
};

// ---------------------------------------------------------------------------
// Static fallback menu — replaced automatically once menu_items are seeded in DB
// ---------------------------------------------------------------------------
const STATIC_MENU: MenuItem[] = [
  { id: "m1", name: "Arepas con queso",    price: 8000,  category: "Entradas",     emoji: "🫓", description: "Arepas de maíz asadas rellenas de queso costeño derretido.",   ingredients: ["Masa de maíz", "Queso costeño", "Mantequilla", "Sal"],                                              story: "Originarias de la Costa Atlántica.",   allergens: ["Lácteos"],              prepTime: "10 min", tags: ["Popular", "Vegetariano"] },
  { id: "m2", name: "Empanadas (x3)",      price: 12000, category: "Entradas",     emoji: "🥟", description: "Tres empanadas crujientes de papa y carne, servidas con ají.", ingredients: ["Masa de maíz", "Papa", "Carne molida", "Cebolla", "Ají"],                                           story: "Masa de maíz amarillo frita.",         allergens: [],                       prepTime: "12 min", tags: ["Popular"] },
  { id: "m3", name: "Patacones con hogao", price: 9500,  category: "Entradas",     emoji: "🍌", description: "Plátano verde frito dos veces, acompañado de hogao casero.",   ingredients: ["Plátano verde", "Tomate", "Cebolla larga", "Aceite", "Sal"],                                        story: "Clásico del Pacífico colombiano.",     allergens: [],                       prepTime: "15 min", tags: ["Vegetariano", "Sin gluten"] },
  { id: "m4", name: "Bandeja paisa",       price: 32000, category: "Plato Fuerte", emoji: "🍽️", description: "Frijoles, arroz, chicharrón, huevo, aguacate y más.",            ingredients: ["Frijoles", "Arroz", "Chicharrón", "Carne molida", "Chorizo", "Huevo", "Aguacate", "Arepa"],    story: "El plato símbolo de Antioquia.",       allergens: ["Huevo"],                prepTime: "25 min", tags: ["Popular", "Abundante"] },
  { id: "m5", name: "Sancocho de gallina", price: 28000, category: "Plato Fuerte", emoji: "🍲", description: "Sopa tradicional de gallina con papa, yuca y mazorca.",          ingredients: ["Gallina", "Papa", "Yuca", "Mazorca", "Cebolla", "Cilantro", "Ajo"],                           story: "Cocinado a fuego lento más de 2h.",   allergens: [],                       prepTime: "30 min", tags: ["Sin gluten", "Reconfortante"] },
  { id: "m6", name: "Ajiaco bogotano",     price: 25000, category: "Plato Fuerte", emoji: "🥘", description: "Sopa bogotana con tres tipos de papa, pollo y guascas.",         ingredients: ["Pollo", "Papa criolla", "Papa pastusa", "Papa sabanera", "Guascas", "Crema", "Alcaparras"],  story: "La receta de la Sabana de Bogotá.",   allergens: ["Lácteos"],              prepTime: "30 min", tags: ["Sin gluten", "Bogotano"] },
  { id: "m7", name: "Arroz con pollo",     price: 22000, category: "Plato Fuerte", emoji: "🍗", description: "Arroz amarillo con pollo jugoso, verduras y especias.",           ingredients: ["Arroz", "Pollo", "Zanahoria", "Arveja", "Cúrcuma", "Cebolla", "Ajo"],                        story: "Pollo dorado y cocido con el arroz.",  allergens: [],                       prepTime: "20 min", tags: ["Sin gluten"] },
  { id: "m11", name: "Flan de leche",      price: 9000,  category: "Postres",      emoji: "🍮", description: "Flan casero bañado en caramelo.",                                ingredients: ["Leche condensada", "Huevos", "Leche entera", "Azúcar", "Vainilla"],                          story: "Preparado en baño maría desde la mañana.", allergens: ["Lácteos", "Huevo"], prepTime: "5 min",  tags: ["Sin gluten", "Casero"] },
  { id: "m12", name: "Brownie con helado", price: 11000, category: "Postres",      emoji: "🍫", description: "Brownie caliente con helado de vainilla.",                        ingredients: ["Chocolate oscuro", "Mantequilla", "Azúcar", "Harina", "Huevos", "Helado de vainilla"],     story: "Chocolate 70%, horneado diario.",      allergens: ["Gluten", "Lácteos", "Huevo"], prepTime: "8 min", tags: ["Popular"] },
  { id: "m13", name: "Arroz con leche",    price: 7000,  category: "Postres",      emoji: "🍚", description: "Postre tradicional con arroz, canela y leche.",                  ingredients: ["Arroz", "Leche entera", "Azúcar", "Canela", "Clavo"],                                       story: "Receta de abuela.",                    allergens: ["Lácteos"],              prepTime: "5 min",  tags: ["Sin gluten", "Casero", "Vegetariano"] },
  { id: "m8", name: "Jugo natural",        price: 6000,  category: "Bebidas",      emoji: "🥤", description: "Mango, mora, lulo o maracuyá.",                                   ingredients: ["Fruta fresca", "Agua o leche", "Azúcar"],                                                    story: "Frutas de la plaza cada mañana.",      allergens: [],                       prepTime: "3 min",  tags: ["Natural", "Vegetariano"] },
  { id: "m9", name: "Agua",               price: 3000,  category: "Bebidas",      emoji: "💧", description: "Agua fría en botella.",                                           ingredients: ["Agua purificada"],                                                                           story: "Botella sellada bien fría.",           allergens: [],                       prepTime: "1 min",  tags: ["Sin gluten", "Vegetariano"] },
  { id: "m10", name: "Gaseosa",           price: 5000,  category: "Bebidas",      emoji: "🥃", description: "Bebida carbonatada fría.",                                        ingredients: ["Agua carbonatada", "Azúcar", "Colorante natural"],                                           story: "Lata o botella según disponibilidad.", allergens: [],                       prepTime: "1 min",  tags: ["Vegetariano"] },
];

const DAYS_ES = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------
const PENDING_CART_KEY = "restaurant_pending_cart";

const loadPendingCart = (): Record<string, PendingCartItem> => {
  try {
    const saved = localStorage.getItem(PENDING_CART_KEY);
    return saved ? JSON.parse(saved) : {};
  } catch {
    return {};
  }
};

const playReadyBeep = () => {
  try {
    const AudioCtx = (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext);
    const ctx = new AudioCtx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(880, ctx.currentTime);
    o.frequency.setValueAtTime(1320, ctx.currentTime + 0.18);
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.65);
  } catch {
    // audio not available — ignore
  }
};

export const OrdersProvider = ({ children }: { children: ReactNode }) => {
  const { user, isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const [shiftConfirmed, setShiftConfirmed] = useState(false);
  const [pendingCart, setPendingCart] = useState<Record<string, PendingCartItem>>(loadPendingCart);

  // Persist pending cart so refresh doesn't lose waiter's in-progress order
  useEffect(() => {
    try {
      localStorage.setItem(PENDING_CART_KEY, JSON.stringify(pendingCart));
    } catch {
      // storage full or unavailable — ignore
    }
  }, [pendingCart]);

  const enabled = isAuthenticated;

  // ── Reads ─────────────────────────────────────────────────────────────────

  const { data: rawTables = [] } = useQuery({
    queryKey: ["tables"],
    enabled,
    queryFn: api.tables.list,
  });

  const { data: rawOrders = [] } = useQuery({
    queryKey: ["orders"],
    enabled,
    queryFn: api.orders.listActive,
  });

  const { data: dbMenu = [] } = useQuery({
    queryKey: ["menu"],
    enabled,
    queryFn: api.menu.list,
  });

  const { data: shiftData } = useQuery({
    queryKey: ["shift-recommendation"],
    enabled: enabled && !!user,
    staleTime: 10 * 60 * 1000,
    queryFn: () =>
      api.recommend.shift({
        shift: "turno",
        day_of_week: new Date().getDay(),
      }),
  });

  // ── Shape mapping ─────────────────────────────────────────────────────────

  const tables: TableData[] = rawTables.map((t) => ({
    id: t.id,
    number: t.number,
    status: t.status as TableStatus,
    orderId: t.order_id ?? undefined,
  }));

  const orders: Order[] = rawOrders.map((o) => ({
    id: o.id,
    tableId: o.table_id,
    createdAt: o.created_at,
    items: o.items.map((i) => ({
      id: i.id,
      recipeId: i.menu_item_id,
      name: i.name,
      qty: i.qty,
      price: i.price,
      status: i.status as ItemStatus,
      ...(i.special_price != null ? { specialPrice: i.special_price } : {}),
      ...(i.special_price_reason ? { specialPriceMotivo: i.special_price_reason } : {}),
      ...(i.picky_note ? { pickyNote: i.picky_note } : {}),
      ...(i.allergy_note ? { allergyNote: i.allergy_note } : {}),
    })),
  }));

  const menu: MenuItem[] =
    dbMenu.length > 0
      ? dbMenu.map((m) => ({
          id: m.id,
          name: m.name,
          price: m.price,
          category: m.category as MenuCategory,
          emoji: m.emoji ?? "",
          description: m.description ?? "",
          ingredients: [],
          story: m.story ?? "",
          allergens: m.allergens,
          prepTime: m.prep_time ? `${m.prep_time} min` : "",
          tags: m.tags,
        }))
      : STATIC_MENU;

  const shiftIngredients = shiftData?.ingredients ?? [];
  const shiftRecommendation: ShiftRecommendation = {
    day: DAYS_ES[new Date().getDay()],
    items: shiftIngredients.map((i) => ({ ingredient: i.ingredient, qty: `${i.qty_g} g` })),
  };
  // Auto-confirm the banner when there's no shift data (no recipes seeded yet)
  useEffect(() => {
    if (shiftData !== undefined && shiftIngredients.length === 0) {
      setShiftConfirmed(true);
    }
  }, [shiftData, shiftIngredients.length]);

  const invalidateTables = () => queryClient.invalidateQueries({ queryKey: ["tables"] });
  const invalidateOrders = () => queryClient.invalidateQueries({ queryKey: ["orders"] });
  const invalidateAll = () => { invalidateTables(); invalidateOrders(); };

  // ── Waiter notification: beep when a kitchen item becomes LISTO ───────────
  const readyItemsRef = useRef<Set<string>>(new Set());
  const readyInitedRef = useRef(false);
  useEffect(() => {
    const currentReady = new Set<string>();
    orders.forEach((o) => o.items.forEach((i) => { if (i.status === "LISTO") currentReady.add(i.id); }));

    if (!readyInitedRef.current) {
      // First snapshot — don't beep for items that were already ready when we mounted
      readyItemsRef.current = currentReady;
      readyInitedRef.current = true;
      return;
    }

    let hasNew = false;
    currentReady.forEach((id) => {
      if (!readyItemsRef.current.has(id)) hasNew = true;
    });
    readyItemsRef.current = currentReady;

    if (hasNew && user?.role === "waiter") playReadyBeep();
  }, [orders, user?.role]);

  // ── Real-time kitchen channel ─────────────────────────────────────────────
  useEffect(() => {
    if (!isAuthenticated) return;
    const channel = supabase
      .channel("kitchen-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "order_items" }, () => {
        invalidateOrders();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => {
        invalidateAll();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [isAuthenticated]);

  // ── Mutations ─────────────────────────────────────────────────────────────

  const patchTable = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.tables.updateStatus(id, status),
    onSuccess: invalidateTables,
  });

  const createOrderMut = useMutation({
    mutationFn: ({ tableId, items }: { tableId: string; items: Omit<OrderItem, "id" | "status">[] }) =>
      api.orders.create(
        tableId,
        items.map((i) => ({
          menu_item_id: i.recipeId,
          qty: i.qty,
          ...(i.specialPrice != null ? { special_price: i.specialPrice } : {}),
          ...(i.specialPriceMotivo ? { special_price_reason: i.specialPriceMotivo } : {}),
          ...(i.pickyNote ? { picky_note: i.pickyNote } : {}),
          ...(i.allergyNote ? { allergy_note: i.allergyNote } : {}),
        }))
      ),
    onSuccess: invalidateAll,
  });

  const closeOrderMut = useMutation({
    mutationFn: (orderId: string) => api.orders.close(orderId),
    onSuccess: invalidateAll,
  });

  const updateItemMut = useMutation({
    mutationFn: ({ itemId, status }: { itemId: string; status: string }) =>
      api.orders.updateItemStatus(itemId, status),
    onSuccess: invalidateOrders,
  });

  const bulkUpdateMut = useMutation({
    mutationFn: ({ orderId, from, to }: { orderId: string; from: string; to: string }) =>
      api.orders.bulkUpdateItemsStatus(orderId, from, to),
    onSuccess: invalidateOrders,
  });

  // ── Actions (same interface as before) ───────────────────────────────────

  const setPendingCartItem = (recipeId: string, patch: Partial<PendingCartItem>) => {
    setPendingCart((prev) => {
      const current = prev[recipeId] ?? { qty: 0 };
      const updated = { ...current, ...patch };
      const hasNotes = !!(updated.allergyNote || updated.pickyNote || updated.specialPrice || updated.specialPriceMotivo);
      // Only drop the entry when qty is 0 AND there are no notes — otherwise typing
      // allergies/preferences before incrementing qty would clear the field on every keystroke.
      if (updated.qty <= 0 && !hasNotes) {
        const { [recipeId]: _, ...rest } = prev;
        return rest;
      }
      return { ...prev, [recipeId]: updated };
    });
  };

  const clearPendingCart = () => setPendingCart({});

  const confirmPendingOrder = (tableId: string) => {
    const items = Object.entries(pendingCart)
      .filter(([, v]) => v.qty > 0)
      .map(([recipeId, v]) => {
        const menuItem = menu.find((m) => m.id === recipeId)!;
        return {
          recipeId,
          name: menuItem.name,
          qty: v.qty,
          price: menuItem.price,
          ...(v.specialPrice ? { specialPrice: v.specialPrice } : {}),
          ...(v.specialPriceMotivo ? { specialPriceMotivo: v.specialPriceMotivo } : {}),
          ...(v.pickyNote ? { pickyNote: v.pickyNote } : {}),
          ...(v.allergyNote ? { allergyNote: v.allergyNote } : {}),
        };
      });
    if (items.length === 0) return;
    confirmOrder(tableId, items);
    clearPendingCart();
  };

  const confirmShift = () => setShiftConfirmed(true);
  const closeShift = () => setShiftConfirmed(false);

  const openTable = (tableId: string) => patchTable.mutate({ id: tableId, status: "ABIERTA" });
  const generateBill = (tableId: string) => patchTable.mutate({ id: tableId, status: "CUENTA_GENERADA" });

  const closeTable = (tableId: string) => {
    const order = orders.find((o) => o.tableId === tableId);
    if (order) closeOrderMut.mutate(order.id);
    else patchTable.mutate({ id: tableId, status: "DISPONIBLE" });
  };

  const confirmOrder = (tableId: string, items: Omit<OrderItem, "id" | "status">[]) =>
    createOrderMut.mutate({ tableId, items });

  const startOrderPreparation = (orderId: string) =>
    bulkUpdateMut.mutate({ orderId, from: "PENDIENTE", to: "EN_PREPARACION" });

  const markOrderReady = (orderId: string) =>
    bulkUpdateMut.mutate({ orderId, from: "EN_PREPARACION", to: "LISTO" });

  const markDelivered = (_orderId: string, itemId: string) =>
    updateItemMut.mutate({ itemId, status: "ENTREGADO" });

  const cancelItem = (_orderId: string, itemId: string) =>
    updateItemMut.mutate({ itemId, status: "CANCELADO" });

  const getOrderForTable = (tableId: string): Order | undefined =>
    orders.find((o) => o.tableId === tableId);

  return (
    <OrdersContext.Provider
      value={{
        tables, orders, menu,
        shiftConfirmed, shiftRecommendation,
        pendingCart, setPendingCartItem, clearPendingCart, confirmPendingOrder,
        confirmShift, openTable, confirmOrder, startOrderPreparation,
        markOrderReady, markDelivered, cancelItem, generateBill, closeTable,
        closeShift, getOrderForTable,
      }}
    >
      {children}
    </OrdersContext.Provider>
  );
};
