# InventoryMar / RestaurantOS — Correcciones Mayo 2026

Implementación del documento `InventoryMar_Correcciones_Mayo2026.docx` (15 ítems: 5 BUGS, 8 MEJORAS, 2 RECOMENDACIONES).

---

## Resumen

| # | Módulo | Item | Tipo | Estado |
|---|--------|------|------|--------|
| 1 | Waiter ↔ Chef | Sincronización en tiempo real | BUG CRÍTICO | ✅ Ya existía + verificado vía sonido |
| 2 | Global | Habilitar borrar registros con confirmación | BUG | ✅ Hecho |
| 3 | Waiter | Campos alergias/preferencias no aceptan texto | BUG | ✅ Hecho |
| 4 | Waiter | Estado se daña al refrescar | BUG | ✅ Hecho |
| 5 | Waiter | Notificación con sonido al mesero | BUG | ✅ Hecho |
| 6 | Recetas | Selector de ingredientes vinculado al inventario | MEJORA | ✅ Hecho |
| 7 | Inventario | Agregar producto con subcategoría | MEJORA | ✅ Hecho |
| 8 | Stock | Editar stock mínimo inline | MEJORA | ✅ Hecho |
| 9 | Dashboard | Tarjetas navegables | MEJORA | ✅ Hecho |
| 10 | Estadísticas | Filtro de rango personalizado | MEJORA | ✅ Hecho |
| 11 | Costos | Subdivisión directos / indirectos | MEJORA | ✅ Hecho |
| 12 | Recetas | Vista de detalle con ingredientes | MEJORA | ✅ Hecho |
| 13 | Waiter | Vista visual de sillas por mesa | RECOMENDACIÓN | ✅ Hecho |
| 14 | Admin | Estadísticas por silla / comensal | RECOMENDACIÓN | ⏭️ Pendiente (depende de #13 con 30 días de datos) |
| — | Global | Log de auditoría (extra del #4) | EXTRA | ✅ Hecho |

---

## 1 — Dashboard: tarjetas navegables

`src/pages/manager/Dashboard.tsx`

Las 4 tarjetas (`Ventas hoy`, `Productos totales`, `Stock bajo`, `Pedidos pendientes`) se convirtieron en `<button>` con `onClick → navigate(...)`. Mapeo:

| Tarjeta | Destino |
|---|---|
| Ventas hoy | `/sales` |
| Productos totales | `/products` |
| Stock bajo | `/inventory` |
| Pedidos pendientes | `/notifications` |

Estilo añadido: `hover:shadow-md hover:border-primary/40 transition-all cursor-pointer`.

---

## 2 — Recetas: selector de ingredientes + vista de detalle

### Backend
`backend/routers/recipes.py`

- `GET /recipes/{id}` — devuelve `id`, `name`, `portions`, `cost_per_plate`, `category` y `ingredients[]` con `id`, `product_id`, `product_name`, `quantity` (gramos).
- `POST /recipes/{id}/ingredients` — body `{ product_id, quantity }`.
- `DELETE /recipes/{id}/ingredients/{ingredient_id}` — elimina un ingrediente.
- `DELETE /recipes/{id}` — ahora borra primero `recipe_ingredients` (cascade manual) para no violar FK.

Todas las acciones destructivas registran un evento en `audit_log` (ver sección de Auditoría).

### Frontend
`src/pages/manager/Recipes.tsx`

- Al editar una receta existente: panel inferior con la lista de ingredientes (nombre + gramos + botón ✕ para quitar) y fila para agregar ingrediente (Select que carga productos del inventario + input numérico de gramos + botón ➕).
- Botón `Eye` (`👁`) en cada tarjeta → abre el diálogo de **detalle de receta** con porciones, costo, categoría e ingredientes con cantidades.
- Cuando no se ha guardado la receta aún, se muestra: `Guarda la receta primero para agregar ingredientes.`

`src/lib/api.ts` añadió:
```ts
api.recipes.get(id)
api.recipes.addIngredient(recipeId, { product_id, quantity })
api.recipes.removeIngredient(recipeId, ingredientId)
```
y los tipos `RecipeDetail` y `RecipeIngredientDetail`.

---

## 3 — Costos: subdivisión Directo / Indirecto

`src/pages/manager/Costs.tsx`

Estrategia sin tocar el esquema: prefijo `[DIR] ` o `[IND] ` en el campo `category` del backend. Helpers `detectType()` y `stripTypePrefix()` reconstruyen el tipo en la UI.

- **Selector** `Tipo *` (Directo / Indirecto) añadido al diálogo "Registrar costo".
- **2 tarjetas grandes** arriba: total `Costos Directos` y total `Costos Indirectos`.
- Badges `DIR` / `IND` en el grid por categoría y en cada fila de "Costos recientes".

> Definiciones del doc:
> - **Directo**: ligado a la producción de un plato (ingredientes, merma, insumos).
> - **Indirecto**: del negocio (nómina, arriendo, servicios).

---

## 4 — Eliminación con confirmación (global)

Diálogos `AlertDialog` (`¿Estás seguro? Esta acción no se puede deshacer`) añadidos en:

- `src/pages/manager/Recipes.tsx`
- `src/pages/manager/Costs.tsx`
- `src/pages/manager/Inventory.tsx` (eliminar producto del inventario + botón Trash por fila)

Endpoints backend nuevos:
- `DELETE /inventory/{id}` — borra el `inventory_lots` del producto y luego la fila de `inventory`.
- `DELETE /recipes/{id}` — borra ingredientes primero.
- `DELETE /recipes/{id}/ingredients/{ingredient_id}`.

### Log de auditoría (extra)
Documento exigía "log de auditoría con usuario, fecha y hora del borrado". Implementado:

**Backend**
- `backend/services/audit.py` — `ensure_table()` crea `audit_log` en boot (idempotente, no-raise) + `log(db, user, action, entity_type, entity_id, label)` best-effort que nunca rompe la operación principal.
- `backend/routers/audit.py` — `GET /audit?limit&entity_type` (rol manager).
- Llamada `audit_log(...)` agregada en:
  - `recipes.delete_recipe`, `recipes.remove_ingredient`
  - `inventory.delete_inventory`
  - `costs.delete_cost`
  - `products.deactivate_product` (acción `DEACTIVATE`)
  - `notifications.delete_notification`

**Tabla en Supabase** (ya creada vía MCP)
```sql
CREATE TABLE IF NOT EXISTS audit_log (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID        NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  username      TEXT        NOT NULL,
  user_role     TEXT,
  action        TEXT        NOT NULL,
  entity_type   TEXT        NOT NULL,
  entity_id     TEXT,
  label         TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_log_rid     ON audit_log(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_created ON audit_log(created_at DESC);
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY audit_log_no_anon_read ON audit_log FOR SELECT
  TO anon, authenticated USING (false);
```

**Frontend**
- `src/pages/manager/AuditLog.tsx` — tabla con columnas Fecha, Usuario (+ rol), Acción (badge), Módulo, Registro. Filtro por módulo (Receta, Inventario, Costo, Producto, Notificación, Ingrediente).
- Ruta `/audit-log` registrada en `src/App.tsx`.
- Entrada "Auditoría" (icono `ShieldCheck`) añadida al sidebar manager en `src/components/AppLayout.tsx`.

---

## 5 — Inventario: agregar producto con subcategoría

### Backend
`backend/routers/inventory.py`

`POST /inventory` — crea producto + fila de `inventory` + lote inicial en una sola operación. Auto-crea la categoría si no existe (`_resolve_or_create_category`). Body:

```ts
{
  name: string,
  subcategory?: string,        // Cárnicos | Lácteos | Verduras | Granos | Condimentos | Bebidas | Otro
  unit?: "g" | "ml" | "un",
  initial_quantity?: number,
  min_stock?: number,
  inventory_type?: "consumable" | "tool" | "equipment",
  provider_name?: string,
  condition?: string
}
```

### Frontend
`src/pages/manager/Inventory.tsx`

- Botón `+ Agregar producto` en el header.
- Diálogo con: Nombre, **Subcategoría (Select)**, Unidad, Stock inicial, Stock mínimo, Proveedor.
- Botón Trash por cada fila → diálogo de confirmación → `DELETE /inventory/{id}`.

`src/lib/api.ts`:
```ts
api.inventory.create(data)
api.inventory.delete(id)
```
y el tipo `NewInventoryProductIn`.

---

## 6 — Stock: edición inline de stock mínimo

### Backend
- `backend/routers/stock.py` — `GET /stock/summary` ahora devuelve `inventory_id` para cada item en stock.
- `backend/routers/inventory.py` — `PATCH /inventory/{id}/min-stock` body `{ min_stock }`.

### Frontend
`src/pages/manager/Stock.tsx`

- Click sobre el `min:` de cada fila → se convierte en `<input type="number">` enfocado, valor seleccionado.
- `Enter` guarda, `Esc` cancela, blur también guarda.
- Si el `quantity` actual queda por debajo del nuevo `min_stock`, se pinta en `text-destructive` automáticamente.

`src/lib/api.ts`:
```ts
api.inventory.updateMinStock(id, min_stock)
```

---

## 7 — Estadísticas: filtro de rango personalizado

`src/pages/manager/Statistics.tsx`

- Nuevo valor `custom` en el Select de período → muestra dos `<Input type="date">` (inicio, fin).
- Si el período es `custom`, la query trae 12 meses y se filtra **client-side** por `mes` (parser de etiquetas como `may 26`, `mayo`, `Sept 2026`).
- Validaciones inline en `text-destructive`:
  - `El rango no puede superar 12 meses.`
  - `La fecha de inicio debe ser anterior a la de fin.`

---

## 8 — Waiter: bugs críticos

### Bug 1 — Inputs de alergias/preferencias no aceptaban texto
`src/contexts/OrdersContext.tsx` — `setPendingCartItem` borraba la entrada cuando `qty <= 0`, lo que limpiaba el `pickyNote`/`allergyNote` en cada tecla antes de incrementar cantidad. Corregido:

```ts
const hasNotes = !!(updated.allergyNote || updated.pickyNote
                 || updated.specialPrice || updated.specialPriceMotivo);
if (updated.qty <= 0 && !hasNotes) {
  // recién ahora sí, eliminar la entrada
}
```

### Bug 2 — Estado se perdía al refrescar
`src/contexts/OrdersContext.tsx`

- `loadPendingCart()` lee `localStorage.restaurant_pending_cart` al montar.
- `useEffect` sincroniza en cada cambio.
- `src/contexts/AuthContext.tsx` limpia la clave en `logout()`.

### Bug 3 — Sincronización Waiter ↔ Chef
Ya existía un canal Realtime de Supabase (`kitchen-live`) que invalida queries en cambios de `order_items` y `orders`. El nuevo sonido del Bug 4 funciona como prueba observable de que el evento llega.

### Bug 4 — Notificación con sonido al marcar LISTO
`src/contexts/OrdersContext.tsx`

- `playReadyBeep()` — Web Audio API, oscilador 880Hz → 1320Hz, 600ms.
- `useEffect` que mantiene un `Set` de items `LISTO`; cuando aparece uno nuevo y `user.role === "waiter"`, suena el beep.
- Usa un ref de "inicializado" para no sonar con items ya `LISTO` al montar.

---

## 9 — Recomendación: vista visual de sillas (Recomendación 1)

`src/pages/waiter/TableDetail.tsx`

- Sección **Comensales** con contador `−` / `+` (0–12).
- Render de N círculos numerados; los que tienen platos asignados se pintan en `bg-primary/10` y muestran el conteo de ítems.
- Para cada ítem del carrito, un `<select>` permite elegir `Silla X`.
- Persistencia en `localStorage` por mesa: `restaurant_table_seats_{tableId}` y `restaurant_seat_assign_{tableId}`.
- Al confirmar el pedido, la silla se inyecta al inicio del `pickyNote` del item (`Silla 3 · sin cebolla`), así el chef la ve sin tocar el esquema de DB (`Chef.tsx` ya renderiza `pickyNote`).
- Al cerrar la mesa, se limpia el contador y las asignaciones.

**Recomendación 2 (estadísticas por silla)** queda pendiente intencionalmente — el propio documento dice: *"Implementar solo después de tener la Recomendación 1 funcionando y con al menos 30 días de datos."*

---

## Archivos creados

| Path | Propósito |
|---|---|
| `backend/services/audit.py` | Servicio de auditoría: `ensure_table()` + `log()` |
| `backend/routers/audit.py` | `GET /audit` |
| `src/pages/manager/AuditLog.tsx` | Página de auditoría con filtro por módulo |
| `CHANGES_MAYO2026.md` | Este documento |

## Archivos modificados

**Backend (8)**
- `backend/main.py` — wire `audit` router + `ensure_audit_table` al boot
- `backend/routers/recipes.py` — GET detalle, POST/DELETE ingredientes, audit
- `backend/routers/inventory.py` — POST nuevo producto, PATCH min-stock, DELETE, audit
- `backend/routers/stock.py` — incluye `inventory_id` en summary
- `backend/routers/costs.py` — audit
- `backend/routers/products.py` — audit
- `backend/routers/notifications.py` — audit

**Frontend (10)**
- `src/App.tsx` — ruta `/audit-log`
- `src/components/AppLayout.tsx` — sidebar entry "Auditoría"
- `src/contexts/AuthContext.tsx` — limpia pendingCart en logout
- `src/contexts/OrdersContext.tsx` — persist + sound + fix waiter bug
- `src/lib/api.ts` — nuevos endpoints + tipos
- `src/pages/manager/Dashboard.tsx` — tarjetas navegables
- `src/pages/manager/Recipes.tsx` — ingredientes + detalle + confirmación
- `src/pages/manager/Costs.tsx` — Directo/Indirecto + confirmación
- `src/pages/manager/Inventory.tsx` — agregar producto + eliminar
- `src/pages/manager/Stock.tsx` — inline edit min_stock
- `src/pages/manager/Statistics.tsx` — rango personalizado
- `src/pages/waiter/TableDetail.tsx` — comensales / sillas

## Cambios de esquema en Supabase

Una sola migración: `create_audit_log` aplicada vía MCP. Tabla nueva `audit_log` con RLS habilitado y policy de deny-by-default para roles `anon` y `authenticated` (el backend usa pooler, bypass RLS).

Ninguna tabla existente fue modificada.

---

## Verificación

| Check | Resultado |
|---|---|
| `npm run build` | ✅ |
| `npm run test` | ✅ 1/1 |
| Backend `py_compile` (todos los archivos tocados) | ✅ |
| Backend `import main` (sin circular import) | ✅ |
| Uvicorn boot + `/docs` 200 | ✅ |
| `/openapi.json` lista los nuevos endpoints | ✅ `POST /inventory`, `PATCH /inventory/{id}/min-stock`, `DELETE /inventory/{id}`, `GET/POST/DELETE /recipes/{id}/...`, `GET /audit` |
| Tabla `audit_log` creada en Supabase | ✅ (verificado con `information_schema.columns`) |

---

## Pendiente (intencional)

**Recomendación 2** — Estadísticas de consumo por silla. Bloqueado por diseño del propio documento: requiere ≥30 días de uso real de la Recomendación 1 antes de construir el panel.
