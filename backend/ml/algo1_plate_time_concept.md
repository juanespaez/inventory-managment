# Algoritmo 1 — Tiempo de Platos (Plate Time Algorithm)

## ¿Qué problema resuelve?

En una cocina activa el cocinero no puede estar mirando el reloj por cada plato.
El mesero tampoco sabe cuándo preguntar si el plato ya está.
El manager no tiene visibilidad de cuánto tiempo real toma cada plato vs lo que la receta dice.

Este algoritmo resuelve los tres problemas con un solo mecanismo.

---

## La lógica central

Cada receta tiene un `prep_time_minutes` — el tiempo estimado que definió el manager
en el onboarding. Ese número es el baseline. El algoritmo lo usa como referencia y
aprende con el tiempo.

### El flujo completo

```
Mesero confirma pedido
        ↓
Cocinero toca "Preparando" → timestamp de inicio registrado
        ↓
App calcula: tiempo_limite = timestamp_inicio + prep_time_minutes de cada plato
        ↓
A los 70% del tiempo estimado → alerta preventiva al cocinero
("Bandeja paisa en 4 min — ¿va bien?")
        ↓
Cocinero confirma "Listo" (opcional) o el tiempo vence y la app asume listo
        ↓
Timestamp de cierre registrado
        ↓
tiempo_real = timestamp_cierre - timestamp_inicio
        ↓
El sistema compara: tiempo_real vs prep_time_minutes
        ↓
Dashboard del manager se actualiza
```

---

## El 70%: por qué ese umbral

Si un plato tarda 20 minutos, la alerta sale a los 14 minutos — cuando el cocinero
todavía tiene tiempo de actuar si va atrasado. Una alerta a los 19 minutos es inútil.

El 70% es configurable por restaurante. Cocinas más caóticas pueden preferir 60%.
Cocinas más ordenadas pueden subir a 80%.

---

## Complejidad de platos: cómo se clasifica

La complejidad no es un número arbitrario — se deriva de `prep_time_minutes`:

| Rango de tiempo | Clasificación | Ejemplos colombianos |
|----------------|---------------|---------------------|
| 0 – 8 min | Simple | Salchipapa, jugo natural, café |
| 9 – 20 min | Medio | Hamburguesa, arroz con pollo, sopa |
| 21 – 40 min | Complejo | Bandeja paisa, sancocho, cazuela |
| 41+ min | Especial | Platos del día con cocción larga |

Esta clasificación la hace la app sola. El manager no tiene que categorizar nada —
solo pone el tiempo estimado al crear la receta.

---

## Qué ve cada rol

### Cocinero (durante el servicio)
- Alerta preventiva con tiempo restante
- El plato con mayor urgencia aparece primero en su cola
- Sin números, sin gráficas — solo: *"Bandeja paisa — 4 min"*

### Mesero
- Notificación automática cuando el plato está listo (por tiempo o por confirmación del cocinero)
- Si hay retraso significativo: *"Mesa 3 — sancocho con 8 min de retraso"*

### Manager (dashboard)
- Tiempo promedio real por plato vs tiempo estimado
- Eficiencia por cocinero: ¿quién cumple los tiempos? ¿quién se demora más?
- Platos con mayor desvío consistente (candidatos a ajustar el `prep_time_minutes`)
- Horas pico donde los tiempos se disparan (señal de cuello de botella)

---

## El módulo de eficiencia gerencial (versión avanzada)

Este módulo no requiere input del cocinero — se alimenta solo de los timestamps.

### Métricas que calcula

**Por plato:**
```
desvio_pct = ((tiempo_real - tiempo_estimado) / tiempo_estimado) × 100
```
Un desvío positivo constante en la bandeja paisa = la receta está mal calibrada.
Un desvío variable = problema de ejecución del cocinero.

**Por cocinero:**
```
eficiencia_cocinero = promedio(tiempo_estimado / tiempo_real) × 100
```
- 100% = perfecto
- >100% = más rápido que el estimado (posible riesgo de calidad)
- <80% = retraso sistemático (cuello de botella)

**Por franja horaria:**
```
tiempo_promedio_12pm_2pm vs tiempo_promedio_7pm_9pm
```
Si el sancocho tarda 25 min al mediodía y 38 min en la noche, la cocina está
colapsada en el turno nocturno.

### Qué puede hacer el manager con esto

1. **Ajustar `prep_time_minutes`**: Si la bandeja paisa siempre tarda 32 min y el
   estimado es 25, actualizar el estimado mejora las alertas para todos.

2. **Identificar cuellos de botella**: Si en horas pico todos los platos se retrasan
   igual, el problema es la capacidad total de la cocina, no un plato específico.

3. **Conversación con el cocinero basada en datos**: En vez de "se demora mucho",
   el manager puede decir "tu tiempo promedio en bandeja paisa es 34 min, el estimado
   es 25 — ¿qué está pasando en ese plato?"

---

## Lo que el algoritmo NO hace (deliberadamente)

- No penaliza al cocinero automáticamente — solo registra y muestra datos al manager
- No cancela pedidos por tiempo
- No ajusta `prep_time_minutes` solo — el manager decide si cambiarlos
- No mide calidad del plato — solo tiempo

---

## Tablas del modelo de datos que usa

| Tabla | Campo | Uso |
|-------|-------|-----|
| `recipes` | `prep_time_minutes` | Tiempo base por plato |
| `productions` | `started_at`, `closed_at` | Timestamps reales |
| `order_items` | `recipe_id`, `qty` | Qué platos y cuántos |
| `shifts` | `user_id` | Vincular tiempos al cocinero |
| `alerts` | — | Donde se escriben las alertas preventivas |

---

## Parámetros configurables por restaurante

| Parámetro | Default | Descripción |
|-----------|---------|-------------|
| `alert_threshold_pct` | 70% | A qué % del tiempo estimado se manda la alerta |
| `delay_alert_minutes` | 5 | Minutos de retraso antes de alertar al mesero |
| `efficiency_window_days` | 30 | Días de historial para calcular eficiencia |
