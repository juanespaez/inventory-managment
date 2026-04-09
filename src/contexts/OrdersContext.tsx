import React, { createContext, useContext, useState, ReactNode } from "react";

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
  // pending cart (persists across category navigation)
  pendingCart: Record<string, PendingCartItem>;
  setPendingCartItem: (recipeId: string, patch: Partial<PendingCartItem>) => void;
  clearPendingCart: () => void;
  confirmPendingOrder: (tableId: string) => void;
  // table & order actions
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

const MENU: MenuItem[] = [
  // ── Entradas ──────────────────────────────────────────────────────────────
  {
    id: "m1", name: "Arepas con queso", price: 8000, category: "Entradas",
    emoji: "🫓",
    description: "Arepas de maíz asadas rellenas de queso costeño derretido.",
    ingredients: ["Masa de maíz", "Queso costeño", "Mantequilla", "Sal"],
    story: "Originarias de la Costa Atlántica, estas arepas se asan sobre budare de hierro y se rellenan con queso costeño que se derrite lentamente desde adentro.",
    allergens: ["Lácteos"],
    prepTime: "10 min",
    tags: ["Popular", "Vegetariano"],
  },
  {
    id: "m2", name: "Empanadas (x3)", price: 12000, category: "Entradas",
    emoji: "🥟",
    description: "Tres empanadas crujientes de papa y carne, servidas con ají.",
    ingredients: ["Masa de maíz", "Papa", "Carne molida", "Cebolla", "Ají"],
    story: "Masa de maíz amarillo frita hasta lograr una capa dorada y crujiente, rellena con guiso de papa y carne sazonado con hogao al estilo valluno.",
    allergens: [],
    prepTime: "12 min",
    tags: ["Popular"],
  },
  {
    id: "m3", name: "Patacones con hogao", price: 9500, category: "Entradas",
    emoji: "🍌",
    description: "Plátano verde frito dos veces, acompañado de hogao casero.",
    ingredients: ["Plátano verde", "Tomate", "Cebolla larga", "Aceite", "Sal"],
    story: "El plátano verde se aplana y se fríe dos veces para conseguir ese centro suave y la corteza crujiente característica del Pacífico colombiano.",
    allergens: [],
    prepTime: "15 min",
    tags: ["Vegetariano", "Sin gluten"],
  },
  // ── Plato Fuerte ──────────────────────────────────────────────────────────
  {
    id: "m4", name: "Bandeja paisa", price: 32000, category: "Plato Fuerte",
    emoji: "🍽️",
    description: "El plato insignia de Antioquia: frijoles, arroz, chicharrón, huevo, aguacate y más.",
    ingredients: ["Frijoles", "Arroz", "Chicharrón", "Carne molida", "Chorizo", "Huevo", "Aguacate", "Arepa"],
    story: "El plato símbolo de Antioquia, diseñado para los arrieros que necesitaban energía para largas jornadas. Nuestros frijoles se cocinan desde la madrugada con hogao y tocino.",
    allergens: ["Huevo"],
    prepTime: "25 min",
    tags: ["Popular", "Abundante"],
  },
  {
    id: "m5", name: "Sancocho de gallina", price: 28000, category: "Plato Fuerte",
    emoji: "🍲",
    description: "Sopa tradicional de gallina con papa, yuca y mazorca.",
    ingredients: ["Gallina", "Papa", "Yuca", "Mazorca", "Cebolla", "Cilantro", "Ajo"],
    story: "Cocinado a fuego lento durante más de dos horas con gallina criolla entera, cilantro cimarrón y guascas frescas. Se sirve con arroz blanco y aguacate aparte.",
    allergens: [],
    prepTime: "30 min",
    tags: ["Sin gluten", "Reconfortante"],
  },
  {
    id: "m6", name: "Ajiaco bogotano", price: 25000, category: "Plato Fuerte",
    emoji: "🥘",
    description: "Sopa bogotana con tres tipos de papa, pollo y guascas.",
    ingredients: ["Pollo", "Papa criolla", "Papa pastusa", "Papa sabanera", "Guascas", "Crema", "Alcaparras"],
    story: "La receta de la Sabana de Bogotá que lleva tres variedades de papa — criolla, pastusa y sabanera — para lograr el caldo espeso y las guascas secas que le dan su aroma único.",
    allergens: ["Lácteos"],
    prepTime: "30 min",
    tags: ["Sin gluten", "Bogotano"],
  },
  {
    id: "m7", name: "Arroz con pollo", price: 22000, category: "Plato Fuerte",
    emoji: "🍗",
    description: "Arroz amarillo con pollo jugoso, verduras y especias.",
    ingredients: ["Arroz", "Pollo", "Zanahoria", "Arveja", "Cúrcuma", "Cebolla", "Ajo"],
    story: "El pollo se dora primero para sellar los jugos y luego se cocina con el arroz, cúrcuma y verduras en el mismo caldero, absorbiendo todo el sabor del fondo.",
    allergens: [],
    prepTime: "20 min",
    tags: ["Sin gluten"],
  },
  // ── Postres ───────────────────────────────────────────────────────────────
  {
    id: "m11", name: "Flan de leche", price: 9000, category: "Postres",
    emoji: "🍮",
    description: "Flan casero bañado en caramelo, suave y cremoso.",
    ingredients: ["Leche condensada", "Huevos", "Leche entera", "Azúcar", "Vainilla"],
    story: "Preparado en baño maría desde la mañana, con leche condensada y vainilla natural. El caramelo se hace en sartén de cobre para un sabor más profundo y amargo.",
    allergens: ["Lácteos", "Huevo"],
    prepTime: "5 min",
    tags: ["Sin gluten", "Casero"],
  },
  {
    id: "m12", name: "Brownie con helado", price: 11000, category: "Postres",
    emoji: "🍫",
    description: "Brownie caliente de chocolate con bola de helado de vainilla.",
    ingredients: ["Chocolate oscuro", "Mantequilla", "Azúcar", "Harina", "Huevos", "Helado de vainilla"],
    story: "Horneado diariamente con chocolate oscuro al 70%, obteniendo un centro húmedo y fudgy. Se sirve caliente con una bola de helado de vainilla que se derrite sobre él.",
    allergens: ["Gluten", "Lácteos", "Huevo"],
    prepTime: "8 min",
    tags: ["Popular"],
  },
  {
    id: "m13", name: "Arroz con leche", price: 7000, category: "Postres",
    emoji: "🍚",
    description: "Postre tradicional colombiano con arroz, canela y leche.",
    ingredients: ["Arroz", "Leche entera", "Azúcar", "Canela", "Clavo"],
    story: "Receta de abuela: arroz de grano corto cocido lentamente en leche entera con una rama de canela y dos clavos de olor, revuelto a mano hasta que espese de forma natural.",
    allergens: ["Lácteos"],
    prepTime: "5 min",
    tags: ["Sin gluten", "Casero", "Vegetariano"],
  },
  // ── Bebidas ───────────────────────────────────────────────────────────────
  {
    id: "m8", name: "Jugo natural", price: 6000, category: "Bebidas",
    emoji: "🥤",
    description: "Jugo de fruta fresca del día: mango, mora, lulo o maracuyá.",
    ingredients: ["Fruta fresca", "Agua o leche", "Azúcar"],
    story: "Frutas seleccionadas cada mañana en la plaza de mercado local. Se prepara al momento y puede pedirse en agua o en leche según preferencia.",
    allergens: [],
    prepTime: "3 min",
    tags: ["Natural", "Vegetariano"],
  },
  {
    id: "m9", name: "Agua", price: 3000, category: "Bebidas",
    emoji: "💧",
    description: "Agua fría en botella.",
    ingredients: ["Agua purificada"],
    story: "Agua purificada servida bien fría en botella sellada.",
    allergens: [],
    prepTime: "1 min",
    tags: ["Sin gluten", "Vegetariano"],
  },
  {
    id: "m10", name: "Gaseosa", price: 5000, category: "Bebidas",
    emoji: "🥃",
    description: "Bebida carbonatada fría.",
    ingredients: ["Agua carbonatada", "Azúcar", "Colorante natural"],
    story: "Bebida carbonatada fría servida en lata o botella, según disponibilidad del día.",
    allergens: [],
    prepTime: "1 min",
    tags: ["Vegetariano"],
  },
];

const SHIFT_RECOMMENDATION: ShiftRecommendation = {
  day: "viernes noche",
  items: [
    { ingredient: "Carne molida", qty: "2 kg" },
    { ingredient: "Papa", qty: "1.5 kg" },
    { ingredient: "Frijoles", qty: "800 g" },
  ],
};

const INITIAL_ORDERS: Order[] = [
  {
    id: "ord1",
    tableId: "t2",
    createdAt: new Date(Date.now() - 12 * 60000).toISOString(),
    items: [
      { id: "oi1", recipeId: "m1", name: "Arepas con queso", qty: 2, price: 8000, status: "EN_PREPARACION" },
      { id: "oi2", recipeId: "m8", name: "Jugo natural", qty: 1, price: 6000, status: "PENDIENTE" },
    ],
  },
  {
    id: "ord2",
    tableId: "t5",
    createdAt: new Date(Date.now() - 45 * 60000).toISOString(),
    items: [
      { id: "oi3", recipeId: "m4", name: "Bandeja paisa", qty: 1, price: 32000, status: "LISTO" },
      { id: "oi4", recipeId: "m9", name: "Agua", qty: 2, price: 3000, status: "ENTREGADO" },
    ],
  },
];

const INITIAL_TABLES: TableData[] = [
  { id: "t1", number: 1, status: "DISPONIBLE" },
  { id: "t2", number: 2, status: "CON_PEDIDO", orderId: "ord1" },
  { id: "t3", number: 3, status: "DISPONIBLE" },
  { id: "t4", number: 4, status: "ABIERTA" },
  { id: "t5", number: 5, status: "CUENTA_GENERADA", orderId: "ord2" },
  { id: "t6", number: 6, status: "CERRADA" },
];

let orderCounter = 3;
let itemCounter = 5;

export const OrdersProvider = ({ children }: { children: ReactNode }) => {
  const [tables, setTables] = useState<TableData[]>(INITIAL_TABLES);
  const [orders, setOrders] = useState<Order[]>(INITIAL_ORDERS);
  const [shiftConfirmed, setShiftConfirmed] = useState(false);
  const [pendingCart, setPendingCart] = useState<Record<string, PendingCartItem>>({});

  const getOrderForTable = (tableId: string): Order | undefined => {
    const table = tables.find((t) => t.id === tableId);
    if (!table?.orderId) return undefined;
    return orders.find((o) => o.id === table.orderId);
  };

  const setPendingCartItem = (recipeId: string, patch: Partial<PendingCartItem>) => {
    setPendingCart((prev) => {
      const current = prev[recipeId] ?? { qty: 0 };
      const updated = { ...current, ...patch };
      if (updated.qty <= 0) {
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
        const menuItem = MENU.find((m) => m.id === recipeId)!;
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

  const openTable = (tableId: string) => {
    setTables((prev) =>
      prev.map((t) => (t.id === tableId && t.status === "DISPONIBLE" ? { ...t, status: "ABIERTA" } : t))
    );
  };

  const confirmOrder = (tableId: string, items: Omit<OrderItem, "id" | "status">[]) => {
    const newOrder: Order = {
      id: `ord${orderCounter++}`,
      tableId,
      createdAt: new Date().toISOString(),
      items: items.map((item) => ({ ...item, id: `oi${itemCounter++}`, status: "PENDIENTE" })),
    };
    setOrders((prev) => [...prev, newOrder]);
    setTables((prev) =>
      prev.map((t) => (t.id === tableId ? { ...t, status: "CON_PEDIDO", orderId: newOrder.id } : t))
    );
  };

  const updateItemStatus = (
    orderId: string,
    predicate: (item: OrderItem) => boolean,
    newStatus: ItemStatus
  ) => {
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? { ...o, items: o.items.map((i) => (predicate(i) ? { ...i, status: newStatus } : i)) }
          : o
      )
    );
  };

  const startOrderPreparation = (orderId: string) =>
    updateItemStatus(orderId, (i) => i.status === "PENDIENTE", "EN_PREPARACION");

  const markOrderReady = (orderId: string) =>
    updateItemStatus(orderId, (i) => i.status === "EN_PREPARACION", "LISTO");

  const markDelivered = (orderId: string, itemId: string) =>
    updateItemStatus(orderId, (i) => i.id === itemId, "ENTREGADO");

  const cancelItem = (orderId: string, itemId: string) =>
    updateItemStatus(orderId, (i) => i.id === itemId, "CANCELADO");

  const generateBill = (tableId: string) => {
    setTables((prev) =>
      prev.map((t) => (t.id === tableId ? { ...t, status: "CUENTA_GENERADA" } : t))
    );
  };

  const closeTable = (tableId: string) => {
    setTables((prev) =>
      prev.map((t) => (t.id === tableId ? { ...t, status: "DISPONIBLE", orderId: undefined } : t))
    );
  };

  const closeShift = () => setShiftConfirmed(false);

  return (
    <OrdersContext.Provider
      value={{
        tables,
        orders,
        menu: MENU,
        shiftConfirmed,
        shiftRecommendation: SHIFT_RECOMMENDATION,
        pendingCart,
        setPendingCartItem,
        clearPendingCart,
        confirmPendingOrder,
        confirmShift,
        openTable,
        confirmOrder,
        startOrderPreparation,
        markOrderReady,
        markDelivered,
        cancelItem,
        generateBill,
        closeTable,
        closeShift,
        getOrderForTable,
      }}
    >
      {children}
    </OrdersContext.Provider>
  );
};
