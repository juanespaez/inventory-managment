import React, { createContext, useContext, useState, ReactNode } from "react";

export type ItemStatus = "PENDIENTE" | "EN_PREPARACION" | "LISTO" | "ENTREGADO" | "SIN_STOCK" | "CANCELADO";
export type TableStatus = "DISPONIBLE" | "ABIERTA" | "CON_PEDIDO" | "CUENTA_GENERADA" | "CERRADA";

export interface OrderItem {
  id: string;
  recipeId: string;
  name: string;
  qty: number;
  price: number;
  status: ItemStatus;
  specialPrice?: number;
  specialPriceMotivo?: string;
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
  category: "Entradas" | "Platos Principales" | "Bebidas";
  description: string;
  ingredients: string[];
  emoji: string;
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

export const useOrders = () => {
  const ctx = useContext(OrdersContext);
  if (!ctx) throw new Error("useOrders must be inside OrdersProvider");
  return ctx;
};

const MENU: MenuItem[] = [
  {
    id: "m1", name: "Arepas con queso", price: 8000, category: "Entradas",
    emoji: "🫓",
    description: "Arepas de maíz asadas rellenas de queso costeño derretido.",
    ingredients: ["Masa de maíz", "Queso costeño", "Mantequilla", "Sal"],
  },
  {
    id: "m2", name: "Empanadas (x3)", price: 12000, category: "Entradas",
    emoji: "🥟",
    description: "Tres empanadas crujientes de papa y carne, servidas con ají.",
    ingredients: ["Masa de maíz", "Papa", "Carne molida", "Cebolla", "Ají"],
  },
  {
    id: "m3", name: "Patacones con hogao", price: 9500, category: "Entradas",
    emoji: "🍌",
    description: "Plátano verde frito dos veces, acompañado de hogao casero.",
    ingredients: ["Plátano verde", "Tomate", "Cebolla larga", "Aceite", "Sal"],
  },
  {
    id: "m4", name: "Bandeja paisa", price: 32000, category: "Platos Principales",
    emoji: "🍽️",
    description: "El plato insignia de Antioquia: frijoles, arroz, chicharrón, huevo, aguacate y más.",
    ingredients: ["Frijoles", "Arroz", "Chicharrón", "Carne molida", "Chorizo", "Huevo", "Aguacate", "Arepa"],
  },
  {
    id: "m5", name: "Sancocho de gallina", price: 28000, category: "Platos Principales",
    emoji: "🍲",
    description: "Sopa tradicional de gallina con papa, yuca y mazorca.",
    ingredients: ["Gallina", "Papa", "Yuca", "Mazorca", "Cebolla", "Cilantro", "Ajo"],
  },
  {
    id: "m6", name: "Ajiaco bogotano", price: 25000, category: "Platos Principales",
    emoji: "🥘",
    description: "Sopa bogotana con tres tipos de papa, pollo y guascas.",
    ingredients: ["Pollo", "Papa criolla", "Papa pastusa", "Papa sabanera", "Guascas", "Crema", "Alcaparras"],
  },
  {
    id: "m7", name: "Arroz con pollo", price: 22000, category: "Platos Principales",
    emoji: "🍗",
    description: "Arroz amarillo con pollo jugoso, verduras y especias.",
    ingredients: ["Arroz", "Pollo", "Zanahoria", "Arveja", "Cúrcuma", "Cebolla", "Ajo"],
  },
  {
    id: "m8", name: "Jugo natural", price: 6000, category: "Bebidas",
    emoji: "🥤",
    description: "Jugo de fruta fresca del día: mango, mora, lulo o maracuyá.",
    ingredients: ["Fruta fresca", "Agua o leche", "Azúcar"],
  },
  {
    id: "m9", name: "Agua", price: 3000, category: "Bebidas",
    emoji: "💧",
    description: "Agua fría en botella.",
    ingredients: ["Agua purificada"],
  },
  {
    id: "m10", name: "Gaseosa", price: 5000, category: "Bebidas",
    emoji: "🥃",
    description: "Bebida carbonatada fría.",
    ingredients: ["Agua carbonatada", "Azúcar", "Colorante natural"],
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

  const getOrderForTable = (tableId: string): Order | undefined => {
    const table = tables.find((t) => t.id === tableId);
    if (!table?.orderId) return undefined;
    return orders.find((o) => o.id === table.orderId);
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

  const startOrderPreparation = (orderId: string) => {
    updateItemStatus(orderId, (i) => i.status === "PENDIENTE", "EN_PREPARACION");
  };

  const markOrderReady = (orderId: string) => {
    updateItemStatus(orderId, (i) => i.status === "EN_PREPARACION", "LISTO");
  };

  const markDelivered = (orderId: string, itemId: string) => {
    updateItemStatus(orderId, (i) => i.id === itemId, "ENTREGADO");
  };

  const cancelItem = (orderId: string, itemId: string) => {
    updateItemStatus(orderId, (i) => i.id === itemId, "CANCELADO");
  };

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

  const closeShift = () => {
    setShiftConfirmed(false);
  };

  return (
    <OrdersContext.Provider
      value={{
        tables,
        orders,
        menu: MENU,
        shiftConfirmed,
        shiftRecommendation: SHIFT_RECOMMENDATION,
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
