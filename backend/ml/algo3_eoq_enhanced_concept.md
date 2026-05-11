# Algoritmo 3 — EOQ Enhanced: ¿Cuánto pedirle al proveedor?

## ¿Qué problema resuelve?

El manager no tiene un método sistemático para decidir cuánto pedir ni a quién.
Hoy lo hace por intuición: "creo que necesito 10kg de carne". El resultado es
comprar de más (pérdida por vencimiento) o de menos (quedarse sin stock en servicio).

Este algoritmo responde tres preguntas a la vez:
1. **¿Cuánto pedir?** — cantidad óptima considerando perecibilidad y capacidad
2. **¿Cuándo pedir?** — basado en los días de compra que definió el manager
3. **¿A quién comprarle?** — comparando precio histórico entre proveedores disponibles

---

## Por qué EOQ Enhanced y no EOQ clásico

El EOQ clásico (`Q* = √(2DS/H)`) asume tres cosas que en restaurantes colombianos
pequeños no se cumplen:

| Supuesto EOQ clásico | Realidad del restaurante |
|---------------------|--------------------------|
| Precio fijo siempre | El precio fluctúa — la carne puede variar 15% entre semanas |
| Demanda constante | Los viernes se vende el doble que los martes |
| Sin restricción de perecibilidad | No puedes comprar carne para 30 días |

El EOQ Enhanced ajusta los tres supuestos manteniendo la lógica central del modelo.

---

## Los cuatro inputs del algoritmo

### Input 1 — Consumo proyectado hasta el próximo día de compra

El sistema ya sabe cuánto se vende por día (viene del Algoritmo 2 — proyección Bayesiana).
Multiplica eso por los días hasta la próxima orden:

```
consumo_proyectado = consumo_diario_promedio × dias_hasta_proxima_compra
```

### Input 2 — Stock actual en todas las zonas

```
stock_total = zone_stock[Zona1] + zone_stock[Zona2]
```

Lo que ya hay en casa no hay que pedirlo. Simple.

### Input 3 — Stock de seguridad (buffer)

El EOQ clásico no lo considera. Aquí es obligatorio porque la demanda varía.

```
stock_seguridad = consumo_diario_promedio × dias_lead_time × factor_variabilidad
```

- `dias_lead_time`: cuántos días tarda en llegar el pedido después de hacerlo
- `factor_variabilidad`: qué tan irregular es la demanda (configurable por restaurante)

### Input 4 — Restricción de perecibilidad

No se puede pedir más de lo que se va a consumir antes de que el ingrediente venza:

```
max_por_perecibilidad = consumo_diario_promedio × shelf_life_days
```

Este es el techo duro. Nunca se supera, sin importar lo que diga el EOQ.

---

## La fórmula EOQ Enhanced

```
# Paso 1: Necesidad neta
necesidad_neta = consumo_proyectado + stock_seguridad - stock_actual

# Paso 2: Cantidad EOQ óptima (minimiza costo de pedido + costo de almacenamiento)
EOQ = √(2 × necesidad_neta × costo_por_pedido / costo_almacenamiento_diario)

# Paso 3: Aplicar restricción de perecibilidad
cantidad_final = min(EOQ, max_por_perecibilidad)

# Paso 4: Redondear al pack mínimo del proveedor
cantidad_final = ceil(cantidad_final / pack_size) × pack_size

# Paso 5: Verificar que no excede capacidad de almacenamiento
cantidad_final = min(cantidad_final, capacidad_disponible_zona1)
```

---

## El módulo de selección de proveedor

El sistema no scrapea precios — el manager los ingresa cuando registra cada compra.
Con el historial acumulado, el sistema puede comparar:

### Cómo funciona la comparación

Cada vez que el manager va a hacer un pedido, el sistema muestra:

```
CARNE MOLIDA — Pedido recomendado: 8.5 kg

Proveedor          Último precio    Fecha cotiz.    Total estimado
─────────────────────────────────────────────────────────────────
Distribuidora A    $18.500/kg       hace 3 días     $157.250
Carnes del Valle   $17.200/kg       hace 1 semana   $146.200  ← más económico
Frigorífico Norte  $19.100/kg       hace 2 semanas  $162.350

⚠️ Precio de Frigorífico Norte tiene 2 semanas — puede haber variado.
```

El manager decide. El sistema registra con quién compró y a qué precio.
Con el tiempo, el historial se vuelve más preciso.

### Confiabilidad del precio histórico

No todos los precios históricos son igual de confiables:

| Días desde última compra | Confiabilidad | Lo que muestra el sistema |
|--------------------------|---------------|---------------------------|
| 0 – 3 días | Alta | Precio directo |
| 4 – 7 días | Media | Precio + "puede haber variado" |
| 8 – 14 días | Baja | Precio + "cotizar antes de pedir" |
| 15+ días | Muy baja | Solo muestra el proveedor, sin precio |

### El insight más valioso: costo real por proveedor

Con suficiente historial el sistema puede mostrar algo más poderoso que el precio:

```
Distribuidora A:
  Precio promedio:     $18.200/kg
  Variación de precio: ±8% (estable)
  Cumplimiento días:   95% (llega cuando dice)
  Calidad implícita:   merma promedio 11% (vs 14% con Frigorífico Norte)

Carnes del Valle:
  Precio promedio:     $17.800/kg
  Variación de precio: ±18% (fluctúa mucho)
  Cumplimiento días:   78% (a veces llega tarde)
  Calidad implícita:   merma promedio 14%
```

El precio más bajo no siempre es el más barato cuando se considera la merma real.

---

## Cuándo dispara el algoritmo una alerta de pedido

El manager define días de compra en onboarding (ej: lunes y jueves).
El sistema revisa cada día si hay que hacer pedido:

```
punto_de_reorden = consumo_diario_promedio × (dias_lead_time + dias_hasta_proxima_compra)

SI stock_actual <= punto_de_reorden:
    → Alerta al manager: "Hay que pedir [ingrediente] el próximo día de compra"
    → Muestra cantidad recomendada y comparativo de proveedores

SI stock_actual <= stock_seguridad:
    → Alerta urgente: "Stock crítico — considerar pedido de emergencia"
```

### El caso del precio muy bajo fuera del día de compra

Si un proveedor ofrece un precio excepcionalmente bajo un día que no es de compra,
el sistema puede notificar al manager:

```
💡 OPORTUNIDAD: Carnes del Valle ofrece carne a $15.900/kg hoy (martes).
   Tu próximo día de compra es jueves. El ahorro adelantando el pedido: $21.250.
   ¿Quieres hacer un pedido anticipado?  [SÍ — pedir hoy]  [NO — esperar jueves]
```

Esta notificación solo aparece si el manager ingresó manualmente ese precio especial.
El sistema no la genera solo — requiere el input del manager.

---

## Lo que el algoritmo NO hace

- No contacta proveedores — eso lo hace el manager por WhatsApp o llamada
- No scrapea precios — el manager los ingresa manualmente
- No garantiza el precio histórico — solo lo muestra como referencia
- No reemplaza el criterio del manager — genera una recomendación, no una orden

---

## Tablas del modelo de datos que usa

| Tabla | Campo | Uso |
|-------|-------|-----|
| `purchases` | `cost`, `supplier`, `qty_g`, `received_at` | Historial de precios por proveedor |
| `zone_stock` | `qty_g` | Stock actual para calcular necesidad neta |
| `recipe_ingredients` | `qty_g_net`, `waste_pct` | Consumo por plato para proyección |
| `order_items` | `qty` | Historial de ventas para demanda promedio |
| `shifts` | `started_at` | Contexto temporal de las ventas |

### Tablas nuevas necesarias

| Tabla | Para qué | Campos clave |
|-------|----------|-------------|
| `suppliers` | Catálogo de proveedores | id, name, contact, lead_time_days, min_order_g, pack_size_g |
| `purchase_orders` | Pedidos recomendados por el algoritmo | id, ingredient_id, supplier_id, qty_g_recommended, qty_g_confirmed, order_date, expected_delivery |
| `supplier_prices` | Historial de precios por proveedor | id, supplier_id, ingredient_id, price_per_g, recorded_at |

---

## Parámetros configurables por restaurante

| Parámetro | Default | Descripción |
|-----------|---------|-------------|
| `purchase_days` | [0, 3] | Días de compra (0=lunes, 3=jueves) |
| `safety_factor` | 1.5 | Multiplicador del stock de seguridad |
| `ordering_cost` | 15000 | Costo fijo por pedido en COP (tiempo del manager) |
| `holding_cost_pct` | 0.02 | Costo de almacenamiento diario (% del valor) |
| `price_validity_days` | 7 | Días antes de marcar precio como no confiable |
| `opportunity_threshold_pct` | 10 | % de ahorro mínimo para alertar pedido anticipado |
