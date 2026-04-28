# Algoritmo 2 — Recomendación de Producción (Production Recommendation Algorithm)

## ¿Qué problema resuelve?

El cocinero no sabe cuánto sacar de bodega a preparación. Si saca poco, se queda corto
en servicio. Si saca mucho, el producto se daña o queda ocupando espacio en Zona 2.

El manager tampoco tiene un método sistemático para proyectar cuánto se va a vender
ese día — usa intuición, no datos.

Este algoritmo le dice al cocinero, al inicio de cada turno, exactamente cuánto debe
sacar a preparación — y explica por qué.

---

## El problema real de los restaurantes colombianos pequeños

Antes de diseñar el algoritmo, hay que ser honesto sobre la realidad operativa:

> **La mayoría de restaurantes pequeños NO llevan control ordenado de lo que quedó ayer.**

Esto significa que el algoritmo no puede asumir que los datos de Zona 2 son perfectos.
Tiene que funcionar incluso cuando la información es incompleta, desactualizada o
simplemente no existe.

La solución: el sistema trabaja con **niveles de confianza**, no con certezas.
Cuando hay datos limpios, los usa. Cuando no los hay, usa promedios históricos y
lo deja claro en la recomendación.

---

## Los tres inputs del algoritmo

### Input 1 — Sobrante en Zona 2 (con incertidumbre)

El sistema calcula cuánto quedó ayer en Zona 2 por matemática:
```
sobrante_calculado = lo_que_entro - (platos_vendidos × gramos_por_receta)
```

Pero le asigna un **factor de confianza** según cuándo fue el último movimiento registrado:

| Tiempo sin movimiento en Zona 2 | Factor de confianza | Qué hace el algoritmo |
|--------------------------------|--------------------|-----------------------|
| Menos de 8 horas | 90% | Usa el sobrante casi completo |
| 8 – 24 horas | 70% | Aplica descuento por posible deterioro |
| 24 – 48 horas | 40% | Descuento fuerte — puede estar malo |
| Más de 48 horas | 10% | Ignora prácticamente el sobrante |

**Por qué esto importa**: Si el restaurante no registró movimientos ayer, el sistema
no asume que el sobrante está disponible — asume lo peor y recomienda más traslado.
Esto protege contra el error de confiar en datos que pueden estar desactualizados.

### Input 2 — Proyección de ventas del día

El sistema proyecta cuántos platos se van a vender basándose en historial:

```
proyeccion_base = promedio_movil_ponderado(
    ventas_mismo_dia_semana,     # peso: 40%
    ventas_semana_pasada,         # peso: 35%
    ventas_mes_pasado_mismo_dia   # peso: 25%
)
```

**Ajuste por contexto** (configurable):
- Día festivo: +20% (o el % que el manager configure)
- Evento local conocido: manual del manager
- Tendencia reciente (últimos 7 días arriba o abajo): ajuste automático

**Los primeros 30 días sin historial**: el sistema usa los promedios del sector
(configurables en onboarding) hasta tener datos propios.

### Input 3 — Caducidad del stock disponible

Antes de recomendar cuánto sacar de Zona 1 (bodega), el algoritmo revisa la fecha
de vencimiento de cada lote:

```
si dias_para_vencer <= lead_time_dias:
    prioridad = CRITICA — sacar este lote primero
    
si dias_para_vencer <= 3:
    flag = incluir en recomendacion — usar hoy
    
si dias_para_vencer > 7:
    puede esperar al siguiente turno
```

**La lógica FIFO real**: El sistema no solo ordena por fecha de entrada — ordena por
fecha de vencimiento. El lote más próximo a vencer sale primero, sin importar cuándo
llegó.

---

## El modelo Bayesiano simplificado

### La idea central (sin matemática compleja)

El modelo Bayesiano en este contexto significa: **cada turno nuevo actualiza lo que
el sistema cree que va a pasar.**

Ejemplo práctico:
- El sistema cree que los viernes se venden 40 bandejas paisas (ese es el "prior")
- El viernes pasado se vendieron 52
- El sistema actualiza: "probablemente los viernes son más cerca de 46 que de 40"
- El siguiente viernes, el prior ya es 46, no 40

No es magia — es aprendizaje sistemático. Cada turno enseña algo.

### La fórmula (versión legible)

```
estimacion_nueva = (peso_prior × estimacion_anterior) + (peso_dato × dato_real)

donde:
    peso_prior = 1 - (1 / (1 + turnos_registrados))
    peso_dato  = 1 / (1 + turnos_registrados)
```

Al principio (pocos turnos), el dato real pesa más que el prior histórico.
Con el tiempo (muchos turnos), el historial pesa más que un solo día atípico.

**Esto resuelve el problema del restaurante nuevo**: en los primeros días, el sistema
aprende rápido. Después de 30 días, ya es estable y no se desestabiliza por un martes
malo.

### Ajuste por incertidumbre de Zona 2

El modelo añade un margen de seguridad proporcional a la incertidumbre del sobrante:

```
margen_seguridad = proyeccion × (1 - factor_confianza_zona2) × 0.5
recomendacion_final = max(0, necesidad_neta) + margen_seguridad
```

Si los datos de Zona 2 son confiables (90%), el margen es mínimo.
Si los datos de Zona 2 son dudosos (40%), el sistema recomienda más por precaución.

---

## El output: lo que ve el cocinero

El cocinero nunca ve la matemática. Solo ve esto al inicio del turno:

```
📦 TRASLADO RECOMENDADO — Viernes noche

  Carne molida        →  2.5 kg
  Papa pastusa        →  3.0 kg   ⚠️ Lote vence en 2 días — usar hoy
  Frijoles cocidos    →  0 kg     (hay 800g del turno anterior — suficiente)
  Arroz               →  1.5 kg

¿Confirmas este traslado?  [SÍ]  [Ajustar]
```

Si el cocinero toca "Ajustar", puede cambiar las cantidades manualmente — ese ajuste
también alimenta el modelo para el siguiente turno.

---

## El output: lo que ve el manager

El manager ve la recomendación con el razonamiento:

```
RECOMENDACIÓN TURNO — Viernes 7pm
Proyección de ventas: 47 platos (±8)
Base del cálculo: promedio últimos 4 viernes noche

Ingrediente    Sobrante Z2   Necesidad   Traslado rec.   Confianza datos
────────────────────────────────────────────────────────────────────────
Carne molida   0g (0h)       2,800g      2,500g          Alta (95%)
Papa pastusa   1,200g (6h)   3,500g      2,500g          Alta (88%)
Frijoles       800g (4h)     800g        0g              Alta (91%)
Arroz          0g (0h)       1,600g      1,500g          Alta (95%)

⚠️ Papa pastusa: lote #2024-03-15 vence en 2 días — priorizado automáticamente
```

---

## Lo que el algoritmo NO hace

- No obliga al cocinero a seguir la recomendación — es una sugerencia, no una orden
- No asume que el restaurante tiene datos perfectos — trabaja con lo que hay
- No requiere que el manager haga proyecciones manuales — las hace solo
- No reemplaza el juicio del cocinero — lo complementa

---

## Evolución del algoritmo por fases

### Fase 1 — MVP (primeros 30 días por restaurante)
- Proyección basada en promedios simples
- Factor de confianza para Zona 2
- Caducidad de lotes
- Sin modelo Bayesiano real — usa prior fijo configurable en onboarding

### Fase 2 — Con historial (30+ días)
- Modelo Bayesiano activo — prior se actualiza con cada turno
- Ajustes por día de semana y franja horaria
- Detección de patrones estacionales básicos

### Fase 3 — Escala (20+ restaurantes)
- Modelo jerárquico: aprende de restaurantes similares
- "Restaurantes como el tuyo venden X% más los viernes festivos"
- Ajuste automático por eventos externos (si se integra con calendario)

---

## Tablas del modelo de datos que usa

| Tabla | Campo | Uso |
|-------|-------|-----|
| `zone_stock` | `qty_g`, `updated_at` | Sobrante Zona 2 y antigüedad |
| `purchases` | `expiry_date`, `lot_id` | Caducidad de lotes en Zona 1 |
| `order_items` | `recipe_id`, `qty` | Historial de ventas por plato |
| `shifts` | `started_at`, `type` | Proyección por tipo de turno |
| `shift_recommendations` | todos | Guardar recomendación y lo que confirmó el cocinero |
| `recipe_ingredients` | `qty_g_net`, `waste_pct` | Calcular gramos necesarios por plato |

---

## Parámetros configurables por restaurante

| Parámetro | Default | Descripción |
|-----------|---------|-------------|
| `confidence_decay_hours` | [8, 24, 48] | Umbrales de antigüedad para factor de confianza |
| `safety_margin_pct` | 15% | Margen adicional sobre la recomendación |
| `bayesian_learning_rate` | 0.3 | Qué tanto pesa el último turno vs el historial |
| `holiday_multiplier` | 1.20 | Factor de ajuste para días festivos |
| `expiry_alert_days` | 3 | Días antes de vencimiento para priorizar lote |
