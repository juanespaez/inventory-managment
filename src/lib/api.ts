const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? "http://localhost:8000";

function getToken(): string | null {
  return localStorage.getItem("api_token");
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "ngrok-skip-browser-warning": "true",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers ?? {}),
    },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text);
  }
  if (res.status === 204 || res.headers.get("content-length") === "0") {
    return undefined as unknown as T;
  }
  return res.json() as Promise<T>;
}

export interface PagedResponse<T> {
  items: T[];
  total: number;
}

function pagedQs(page: number, pageSize: number, extra?: Record<string, string | undefined>): string {
  const qs = new URLSearchParams({ limit: String(pageSize), offset: String((page - 1) * pageSize) });
  if (extra) Object.entries(extra).forEach(([k, v]) => { if (v) qs.set(k, v); });
  return qs.toString();
}

export const api = {
  auth: {
    login: (username: string, password: string) =>
      request<{ token: string; username: string; role: string; restaurant_id: string; display_name: string }>(
        "/auth/login",
        { method: "POST", body: JSON.stringify({ username, password }) }
      ),
    logout: () => request<void>("/auth/logout", { method: "POST" }),
  },

  tables: {
    list: () => request<TableRow[]>("/tables"),
    updateStatus: (id: string, status: string) =>
      request<TableRow>(`/tables/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }),
  },

  orders: {
    listActive: () => request<OrderRow[]>("/orders"),
    create: (table_id: string, items: NewOrderItem[]) =>
      request<OrderRow>("/orders", { method: "POST", body: JSON.stringify({ table_id, items }) }),
    close: (orderId: string) =>
      request<{ ok: boolean }>(`/orders/${orderId}/close`, { method: "POST" }),
    updateItemStatus: (itemId: string, status: string) =>
      request<{ id: string; status: string }>(`/orders/items/${itemId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    bulkUpdateItemsStatus: (orderId: string, fromStatus: string, toStatus: string) =>
      request<{ ok: boolean }>(`/orders/${orderId}/items/bulk?from_status=${fromStatus}`, {
        method: "PATCH",
        body: JSON.stringify({ status: toStatus }),
      }),
  },

  menu: {
    list: () => request<MenuItemRow[]>("/menu"),
  },

  dashboard: {
    stats: () => request<DashboardStats>("/dashboard/stats"),
    activity: () => request<ActivityItem[]>("/dashboard/activity"),
  },

  sales: {
    list: (date?: string) =>
      request<SaleRow[]>(`/sales${date ? `?date=${date}` : ""}`),
  },

  stock: {
    summary: () => request<StockSummary>("/stock/summary"),
    summaryPaged: (page: number, pageSize: number, search?: string) =>
      request<StockSummaryPaged>(`/stock/summary?${pagedQs(page, pageSize, { search })}`),
  },

  providers: {
    list: () => request<ProviderRow[]>("/providers"),
    listPaged: (page: number, pageSize: number, search?: string) =>
      request<PagedResponse<ProviderRow>>(`/providers?${pagedQs(page, pageSize, { search })}`),
    create: (data: ProviderIn) =>
      request<ProviderRow>("/providers", { method: "POST", body: JSON.stringify(data) }),
    update: (id: string, data: ProviderIn) =>
      request<ProviderRow>(`/providers/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    deactivate: (id: string) =>
      request<void>(`/providers/${id}`, { method: "DELETE" }),
  },

  purchases: {
    listPaged: (page: number, pageSize: number, filters?: { provider_id?: string; status?: string; search?: string }) =>
      request<PagedResponse<PurchaseRow>>(`/purchases?${pagedQs(page, pageSize, filters)}`),
    list: (filters?: { provider_id?: string; status?: string }) => {
      const params = new URLSearchParams();
      if (filters?.provider_id) params.set("provider_id", filters.provider_id);
      if (filters?.status) params.set("status", filters.status);
      const qs = params.toString();
      return request<PurchaseRow[]>(`/purchases${qs ? `?${qs}` : ""}`);
    },
    providerSummary: () => request<ProviderSummary[]>("/purchases/provider-summary"),
    create: (data: PurchaseIn) =>
      request<PurchaseRow>("/purchases", { method: "POST", body: JSON.stringify(data) }),
    updateStatus: (id: string, status: string) =>
      request<{ id: string; status: string }>(`/purchases/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
  },

  notifications: {
    list: () => request<NotificationRow[]>("/notifications"),
    create: (data: { type: string; title: string; message: string }) =>
      request<NotificationRow>("/notifications", { method: "POST", body: JSON.stringify(data) }),
    markRead: (id: string) =>
      request<{ id: string; read: boolean }>(`/notifications/${id}/read`, { method: "PATCH" }),
    delete: (id: string) =>
      request<void>(`/notifications/${id}`, { method: "DELETE" }),
  },

  recipes: {
    list: () => request<RecipeRow[]>("/recipes"),
    listPaged: (page: number, pageSize: number, search?: string) =>
      request<PagedResponse<RecipeRow>>(`/recipes?${pagedQs(page, pageSize, { search })}`),
    get: (id: string) => request<RecipeDetail>(`/recipes/${id}`),
    create: (data: RecipeIn) =>
      request<{ id: string }>("/recipes", { method: "POST", body: JSON.stringify(data) }),
    update: (id: string, data: RecipeIn) =>
      request<{ id: string }>(`/recipes/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    delete: (id: string) =>
      request<void>(`/recipes/${id}`, { method: "DELETE" }),
    addIngredient: (recipeId: string, data: { product_id: string; quantity: number }) =>
      request<{ id: string }>(`/recipes/${recipeId}/ingredients`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    removeIngredient: (recipeId: string, ingredientId: string) =>
      request<void>(`/recipes/${recipeId}/ingredients/${ingredientId}`, { method: "DELETE" }),
    updateIngredient: (recipeId: string, ingredientId: string, quantity: number) =>
      request<{ id: string }>(`/recipes/${recipeId}/ingredients/${ingredientId}`, {
        method: "PATCH",
        body: JSON.stringify({ quantity }),
      }),
  },

  inventory: {
    list: () => request<InventoryRow[]>("/inventory"),
    listPaged: (page: number, pageSize: number, search?: string, type_filter?: string) =>
      request<PagedResponse<InventoryRow>>(`/inventory?${pagedQs(page, pageSize, { search, type_filter })}`),
    lots: () => request<LotRow[]>("/inventory/lots"),
    lotsPaged: (page: number, pageSize: number, search?: string) =>
      request<PagedResponse<LotRow>>(`/inventory/lots?${pagedQs(page, pageSize, { search })}`),
    create: (data: NewInventoryProductIn) =>
      request<{ id: string; product_id: string }>("/inventory", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    updateLot: (id: string, data: { quantity_remaining: number; location?: string }) =>
      request<LotRow>(`/inventory/lots/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    update: (id: string, quantity: number) =>
      request<{ id: string; quantity: number }>(`/inventory/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ quantity }),
      }),
    updateMinStock: (id: string, min_stock: number) =>
      request<{ id: string; min_stock: number }>(`/inventory/${id}/min-stock`, {
        method: "PATCH",
        body: JSON.stringify({ min_stock }),
      }),
    delete: (id: string) =>
      request<void>(`/inventory/${id}`, { method: "DELETE" }),
  },

  stats: {
    sales: (months?: number) =>
      request<SalesStatRow[]>(`/stats/sales${months ? `?months=${months}` : ""}`),
    waste: () => request<WasteStatRow[]>("/stats/waste"),
    providerSpend: () => request<ProviderSpendRow[]>("/stats/provider-spend"),
  },

  products: {
    list: () => request<ProductRow[]>("/products"),
    listPaged: (page: number, pageSize: number, search?: string) =>
      request<PagedResponse<ProductRow>>(`/products?${pagedQs(page, pageSize, { search })}`),
    create: (data: ProductIn) =>
      request<{ id: string }>("/products", { method: "POST", body: JSON.stringify(data) }),
    update: (id: string, data: ProductIn) =>
      request<{ id: string }>(`/products/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    deactivate: (id: string) =>
      request<void>(`/products/${id}`, { method: "DELETE" }),
  },

  costs: {
    summary: () => request<CostCategoryRow[]>("/costs/summary"),
    recent: () => request<CostRecentRow[]>("/costs/recent"),
    create: (data: CostIn) =>
      request<{ id: string; date: string }>("/costs", { method: "POST", body: JSON.stringify(data) }),
    delete: (id: string) =>
      request<void>(`/costs/${id}`, { method: "DELETE" }),
  },

  plateCalculator: {
    list: () => request<PlateRow[]>("/plate-calculator"),
  },

  imports: {
    products: async (file: File): Promise<ImportResult> => {
      const token = getToken();
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`${BASE_URL}/import/products`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: fd,
      });
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
    purchases: async (file: File): Promise<ImportResult> => {
      const token = getToken();
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`${BASE_URL}/import/purchases`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: fd,
      });
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
    logs: () => request<ImportLogRow[]>("/import/logs"),
  },

  recommend: {
    shift: (req: { shift: string; day_of_week: number }) =>
      request<ShiftRecommendationResponse>("/recommend/shift", { method: "POST", body: JSON.stringify(req) }),
    reorder: (req: { product_id: string }) =>
      request("/recommend/reorder", { method: "POST", body: JSON.stringify(req) }),
    eod: () => request(`/recommend/eod`),
  },

  audit: {
    list: (params: { limit?: number; entity_type?: string } = {}) => {
      const qs = new URLSearchParams();
      if (params.limit != null) qs.set("limit", String(params.limit));
      if (params.entity_type) qs.set("entity_type", params.entity_type);
      const q = qs.toString();
      return request<AuditEntry[]>(`/audit${q ? `?${q}` : ""}`);
    },
  },

  categories: {
    list: (entity_type?: string) => {
      const q = entity_type ? `?entity_type=${entity_type}` : "";
      return request<CategoryRow[]>(`/categories${q}`);
    },
    create: (data: { name: string; entity_type: string }) =>
      request<CategoryRow>("/categories", { method: "POST", body: JSON.stringify(data) }),
    delete: (id: string) =>
      request<void>(`/categories/${id}`, { method: "DELETE" }),
  },
};

export interface AuditEntry {
  id: string;
  username: string;
  user_role: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  label: string | null;
  created_at: string;
}

// ── API response types ────────────────────────────────────────────────────────

export interface TableRow {
  id: string;
  number: number;
  status: string;
  order_id: string | null;
}

export interface OrderItemRow {
  id: string;
  menu_item_id: string;
  name: string;
  qty: number;
  price: number;
  status: string;
  special_price: number | null;
  special_price_reason: string | null;
  picky_note: string | null;
  allergy_note: string | null;
}

export interface OrderRow {
  id: string;
  table_id: string;
  created_at: string;
  items: OrderItemRow[];
}

export interface NewOrderItem {
  menu_item_id: string;
  qty: number;
  special_price?: number;
  special_price_reason?: string;
  picky_note?: string;
  allergy_note?: string;
}

export interface MenuItemRow {
  id: string;
  name: string;
  price: number;
  category: string;
  emoji: string | null;
  description: string | null;
  story: string | null;
  allergens: string[];
  prep_time: number | null;
  tags: string[];
  image_url: string | null;
}

export interface DashboardStats {
  today_revenue: number;
  low_stock_count: number;
  total_products: number;
  pending_orders: number;
}

export interface ActivityItem {
  action: string;
  time: string;
}

export interface SaleRow {
  id: string;
  item: string;
  qty: number;
  unit_price: number;
  total: number;
  time: string;
}

export interface StockItem {
  inventory_id: string;
  name: string;
  quantity: number;
  min_stock: number;
  value: number;
}

export interface SoldItem {
  name: string;
  qty: number;
  revenue: number;
}

export interface StockSummary {
  in_stock: StockItem[];
  sold_today: SoldItem[];
}

export interface StockSummaryPaged {
  in_stock: PagedResponse<StockItem>;
  sold_today: SoldItem[];
}

export interface ProviderRow {
  id: string;
  name: string;
  contact: string | null;
  email: string | null;
  address: string | null;
  category: string | null;
  status: string;
  created_at: string;
}

export interface ProviderIn {
  name: string;
  contact?: string;
  email?: string;
  address?: string;
  category?: string;
  status?: string;
}

export interface PurchaseRow {
  id: string;
  date: string;
  provider: string | null;
  product: string;
  quantity: number;
  unit_price: number;
  total: number;
  status: string;
  created_at: string;
}

export interface PurchaseIn {
  provider_id?: string;
  product_id: string;
  quantity: number;
  unit_price: number;
  status?: string;
  date?: string;
}

export interface ProviderSummary {
  provider_id: string;
  name: string;
  total_purchases: number;
  total_amount: number;
}

export interface NotificationRow {
  id: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  created_at: string;
}

export interface RecipeRow {
  id: string;
  name: string;
  portions: number;
  cost_per_plate: number;
  category: string | null;
  ingredient_count: number;
  vault_portions: number;
  process_portions: number;
  total_portions: number;
}

export interface InventoryRow {
  id: string;
  product_id: string;
  name: string;
  quantity: number;
  vault_quantity: number;
  process_quantity: number;
  weighted_avg_cost: number;
  min_stock: number;
  type: string;
  condition: string | null;
  status: string;
}

export interface LotRow {
  id: string;
  product: string;
  quantity_remaining: number;
  unit_cost: number;
  location: string;
  received_at: string;
  source_purchase_id: string | null;
}

export interface SalesStatRow {
  mes: string;
  ventas: number;
}

export interface WasteStatRow {
  categoria: string;
  valor: number;
}

export interface ProviderSpendRow {
  name: string;
  value: number;
}

export interface ProductRow {
  id: string;
  name: string;
  category: string | null;
  unit_name: string | null;
  unit_abbr: string | null;
  price_per_unit: number;
  price_per_gram: number;
  quantity_purchased_kg: number;
  current_stock: number;
  min_stock: number | null;
  status: string;
  stock_status: string;
}

export interface CostCategoryRow {
  category: string;
  total: number;
}

export interface CostRecentRow {
  id: string;
  label: string;
  amount: number;
  category: string;
  date: string;
}

export interface PlateRow {
  id: string;
  recipe: string;
  available: number;
  limiting_ingredient: string;
  limiting_stock: number;
  cost_per_plate: number;
}

export interface ProductIn {
  name: string;
  category?: string;
  price_per_unit?: number;
  price_per_gram?: number;
  quantity_purchased_kg?: number;
  status?: string;
}

export interface RecipeIn {
  name: string;
  portions?: number;
  cost_per_plate?: number;
  category?: string;
}

export interface RecipeIngredientDetail {
  id: string;
  product_id: string;
  product_name: string;
  quantity: number;
}

export interface RecipeDetail {
  id: string;
  name: string;
  portions: number;
  cost_per_plate: number;
  category: string | null;
  ingredients: RecipeIngredientDetail[];
}

export interface NewInventoryProductIn {
  name: string;
  subcategory?: string;
  unit?: string;
  initial_quantity?: number;
  min_stock?: number;
  inventory_type?: "consumable" | "tool" | "equipment";
  provider_name?: string;
  condition?: string;
}

export interface CostIn {
  label: string;
  amount: number;
  category: string;
  date?: string;
}

export interface ImportError {
  row: number;
  error: string;
}

export interface ImportResult {
  id: string;
  file_name: string;
  rows_imported: number;
  errors: ImportError[];
  imported_at: string;
}

export interface ImportLogRow {
  id: string;
  file_name: string;
  rows_imported: number;
  errors: ImportError[];
  imported_at: string;
}

export interface ShiftRecommendationResponse {
  shift: string;
  day_of_week: number;
  ingredients: { ingredient: string; qty_g: number }[];
}

export interface CategoryRow {
  id: string;
  name: string;
  entity_type: string;
}
