"""
FoodFlow — Algoritmo 1: Tiempo de Platos (Plate Time Algorithm)
================================================================
Autor: FoodFlow / InventoryMar
Versión: 1.0

Responsabilidades:
  1. Disparar alertas preventivas al cocinero antes de que venza el tiempo de un plato
  2. Calcular tiempos reales vs estimados por plato
  3. Generar métricas de eficiencia por cocinero para el dashboard del manager

Tablas que usa: recipes, productions, order_items, shifts, alerts
"""

from dataclasses import dataclass, field
from datetime import datetime, timedelta
from enum import Enum
from typing import Optional
import statistics


# ---------------------------------------------------------------------------
# Enums y constantes
# ---------------------------------------------------------------------------

class PlateComplexity(str, Enum):
    SIMPLE   = "simple"    #  0 – 8 min
    MEDIO    = "medio"     #  9 – 20 min
    COMPLEJO = "complejo"  # 21 – 40 min
    ESPECIAL = "especial"  # 41+ min

class AlertType(str, Enum):
    PREVENTIVE_COOK    = "preventive_cook"    # Al cocinero: "te quedan X min"
    READY_WAITER       = "ready_waiter"       # Al mesero: "plato listo"
    DELAY_WAITER       = "delay_waiter"       # Al mesero: "plato retrasado"
    EFFICIENCY_MANAGER = "efficiency_manager" # Al manager: análisis de eficiencia


# ---------------------------------------------------------------------------
# Modelos de datos (reflejo simplificado de las tablas de Supabase)
# ---------------------------------------------------------------------------

@dataclass
class Recipe:
    recipe_id: str
    dish_name: str
    prep_time_minutes: int          # Tiempo estimado por el manager en onboarding

    @property
    def complexity(self) -> PlateComplexity:
        if self.prep_time_minutes <= 8:
            return PlateComplexity.SIMPLE
        elif self.prep_time_minutes <= 20:
            return PlateComplexity.MEDIO
        elif self.prep_time_minutes <= 40:
            return PlateComplexity.COMPLEJO
        else:
            return PlateComplexity.ESPECIAL


@dataclass
class Production:
    """
    Reflejo de la tabla 'productions'.
    Cada vez que el cocinero toca 'Preparando' se crea un registro.
    """
    production_id: str
    order_id: str
    recipe_id: str
    cook_user_id: str
    shift_id: str
    qty_plates: int
    started_at: datetime
    closed_at: Optional[datetime] = None  # None = todavía en preparación

    @property
    def is_open(self) -> bool:
        return self.closed_at is None

    @property
    def real_time_minutes(self) -> Optional[float]:
        if self.closed_at is None:
            return None
        delta = self.closed_at - self.started_at
        return delta.total_seconds() / 60


@dataclass
class Alert:
    """Reflejo simplificado de la tabla 'alerts'."""
    alert_type: AlertType
    target_user_id: str          # A quién va dirigida
    production_id: str
    recipe_name: str
    message: str
    minutes_remaining: Optional[float] = None
    created_at: datetime = field(default_factory=datetime.now)


@dataclass
class RestaurantConfig:
    """Parámetros configurables por restaurante."""
    alert_threshold_pct: float = 0.70   # Alerta a 70% del tiempo estimado
    delay_alert_minutes: float = 5.0    # Retraso en minutos antes de alertar al mesero
    efficiency_window_days: int = 30    # Días de historial para métricas


# ---------------------------------------------------------------------------
# Algoritmo 1A — Alertas en tiempo real durante el servicio
# ---------------------------------------------------------------------------

class PlateTimeMonitor:
    """
    Corre en tiempo real durante el servicio.
    Revisa producciones abiertas y determina si hay que mandar alertas.

    Uso típico (loop del servidor, cada 30 segundos):
        monitor = PlateTimeMonitor(config, recipes_by_id)
        alerts = monitor.check_open_productions(open_productions, cook_id, waiter_id)
    """

    def __init__(self, config: RestaurantConfig, recipes: dict[str, Recipe]):
        self.config = config
        self.recipes = recipes  # {recipe_id: Recipe}

    def check_open_productions(
        self,
        open_productions: list[Production],
        cook_user_id: str,
        waiter_user_id: str,
        now: Optional[datetime] = None,
    ) -> list[Alert]:
        """
        Evalúa todas las producciones abiertas y retorna las alertas que
        deben dispararse en este momento.
        """
        now = now or datetime.now()
        alerts: list[Alert] = []

        for prod in open_productions:
            recipe = self.recipes.get(prod.recipe_id)
            if recipe is None:
                continue

            elapsed_minutes = (now - prod.started_at).total_seconds() / 60
            estimated_minutes = recipe.prep_time_minutes
            alert_at_minutes = estimated_minutes * self.config.alert_threshold_pct

            # --- Alerta preventiva al cocinero ---
            if elapsed_minutes >= alert_at_minutes and elapsed_minutes < estimated_minutes:
                minutes_left = estimated_minutes - elapsed_minutes
                alerts.append(Alert(
                    alert_type=AlertType.PREVENTIVE_COOK,
                    target_user_id=cook_user_id,
                    production_id=prod.production_id,
                    recipe_name=recipe.dish_name,
                    message=(
                        f"{recipe.dish_name} — quedan {minutes_left:.0f} min. "
                        f"¿Va bien? (×{prod.qty_plates} platos)"
                    ),
                    minutes_remaining=minutes_left,
                ))

            # --- Alerta de retraso al mesero ---
            overdue_minutes = elapsed_minutes - estimated_minutes
            if overdue_minutes >= self.config.delay_alert_minutes:
                alerts.append(Alert(
                    alert_type=AlertType.DELAY_WAITER,
                    target_user_id=waiter_user_id,
                    production_id=prod.production_id,
                    recipe_name=recipe.dish_name,
                    message=(
                        f"{recipe.dish_name} lleva {overdue_minutes:.0f} min de retraso. "
                        f"El cocinero está en ello."
                    ),
                    minutes_remaining=-overdue_minutes,
                ))

        # Ordenar por urgencia: primero las alertas con menos tiempo restante
        alerts.sort(key=lambda a: a.minutes_remaining or 0)
        return alerts

    def plate_ready_alert(
        self,
        production: Production,
        waiter_user_id: str,
    ) -> Alert:
        """
        Alerta al mesero cuando el plato está listo
        (por tiempo vencido o por confirmación manual del cocinero).
        """
        recipe = self.recipes[production.recipe_id]
        return Alert(
            alert_type=AlertType.READY_WAITER,
            target_user_id=waiter_user_id,
            production_id=production.production_id,
            recipe_name=recipe.dish_name,
            message=f"✓ {recipe.dish_name} listo — llevar a la mesa.",
        )


# ---------------------------------------------------------------------------
# Algoritmo 1B — Métricas de eficiencia gerencial
# ---------------------------------------------------------------------------

@dataclass
class PlateEfficiencyReport:
    """Reporte de eficiencia para un plato específico."""
    recipe_id: str
    dish_name: str
    complexity: PlateComplexity
    estimated_minutes: int
    avg_real_minutes: float
    deviation_pct: float           # Positivo = más lento, negativo = más rápido
    total_productions: int
    is_miscalibrated: bool         # True si el estimado está consistentemente mal

    @property
    def diagnosis(self) -> str:
        if abs(self.deviation_pct) <= 10:
            return "✓ Calibrado correctamente"
        elif self.deviation_pct > 25:
            return "⚠ Subestimado — actualizar prep_time_minutes"
        elif self.deviation_pct > 10:
            return "↑ Ligeramente lento"
        elif self.deviation_pct < -15:
            return "↓ Posible riesgo de calidad (demasiado rápido)"
        else:
            return "↓ Más rápido de lo estimado"


@dataclass
class CookEfficiencyReport:
    """Reporte de eficiencia para un cocinero específico."""
    cook_user_id: str
    efficiency_score: float        # 100% = perfecto, >100% = rápido, <100% = lento
    total_productions: int
    avg_deviation_minutes: float
    worst_plate: Optional[str]     # Plato donde más se demora
    best_plate: Optional[str]      # Plato donde más eficiente es
    shift_breakdown: dict[str, float]  # eficiencia por franja horaria


class EfficiencyAnalyzer:
    """
    Analiza tiempos históricos y genera reportes para el manager.
    Se corre al cierre de cada turno y en el resumen diario.
    """

    def __init__(self, recipes: dict[str, Recipe]):
        self.recipes = recipes

    def analyze_plate(
        self,
        recipe_id: str,
        closed_productions: list[Production],
    ) -> PlateEfficiencyReport:
        """
        Analiza el rendimiento de un plato específico a través de todas
        sus producciones cerradas.
        """
        recipe = self.recipes[recipe_id]
        relevant = [p for p in closed_productions if p.recipe_id == recipe_id]

        if not relevant:
            return PlateEfficiencyReport(
                recipe_id=recipe_id,
                dish_name=recipe.dish_name,
                complexity=recipe.complexity,
                estimated_minutes=recipe.prep_time_minutes,
                avg_real_minutes=0.0,
                deviation_pct=0.0,
                total_productions=0,
                is_miscalibrated=False,
            )

        real_times = [p.real_time_minutes for p in relevant if p.real_time_minutes is not None]
        avg_real = statistics.mean(real_times)
        deviation_pct = ((avg_real - recipe.prep_time_minutes) / recipe.prep_time_minutes) * 100
        is_miscalibrated = abs(deviation_pct) > 20 and len(real_times) >= 5

        return PlateEfficiencyReport(
            recipe_id=recipe_id,
            dish_name=recipe.dish_name,
            complexity=recipe.complexity,
            estimated_minutes=recipe.prep_time_minutes,
            avg_real_minutes=round(avg_real, 1),
            deviation_pct=round(deviation_pct, 1),
            total_productions=len(real_times),
            is_miscalibrated=is_miscalibrated,
        )

    def analyze_cook(
        self,
        cook_user_id: str,
        closed_productions: list[Production],
    ) -> CookEfficiencyReport:
        """
        Analiza la eficiencia de un cocinero específico.
        """
        cook_prods = [p for p in closed_productions if p.cook_user_id == cook_user_id]

        if not cook_prods:
            return CookEfficiencyReport(
                cook_user_id=cook_user_id,
                efficiency_score=100.0,
                total_productions=0,
                avg_deviation_minutes=0.0,
                worst_plate=None,
                best_plate=None,
                shift_breakdown={},
            )

        scores = []
        deviations_by_plate: dict[str, list[float]] = {}

        for prod in cook_prods:
            recipe = self.recipes.get(prod.recipe_id)
            if recipe is None or prod.real_time_minutes is None:
                continue
            ratio = recipe.prep_time_minutes / prod.real_time_minutes
            scores.append(ratio * 100)

            dish = recipe.dish_name
            deviation = prod.real_time_minutes - recipe.prep_time_minutes
            deviations_by_plate.setdefault(dish, []).append(deviation)

        efficiency_score = statistics.mean(scores) if scores else 100.0
        avg_deviation = statistics.mean(
            [p.real_time_minutes - self.recipes[p.recipe_id].prep_time_minutes
             for p in cook_prods
             if p.real_time_minutes is not None and p.recipe_id in self.recipes]
        )

        # Plato con mayor retraso promedio
        avg_dev_by_plate = {dish: statistics.mean(devs) for dish, devs in deviations_by_plate.items()}
        worst_plate = max(avg_dev_by_plate, key=avg_dev_by_plate.get) if avg_dev_by_plate else None
        best_plate = min(avg_dev_by_plate, key=avg_dev_by_plate.get) if avg_dev_by_plate else None

        # Eficiencia por franja horaria
        shift_breakdown = self._efficiency_by_hour_block(cook_prods)

        return CookEfficiencyReport(
            cook_user_id=cook_user_id,
            efficiency_score=round(efficiency_score, 1),
            total_productions=len(cook_prods),
            avg_deviation_minutes=round(avg_deviation, 1),
            worst_plate=worst_plate,
            best_plate=best_plate,
            shift_breakdown=shift_breakdown,
        )

    def _efficiency_by_hour_block(
        self,
        productions: list[Production],
    ) -> dict[str, float]:
        """Desglosa la eficiencia por bloque horario (mañana / mediodía / noche)."""
        blocks: dict[str, list[float]] = {
            "mañana (6-11h)": [],
            "mediodia (11-15h)": [],
            "tarde (15-19h)": [],
            "noche (19-23h)": [],
        }

        for prod in productions:
            recipe = self.recipes.get(prod.recipe_id)
            if recipe is None or prod.real_time_minutes is None:
                continue
            ratio = recipe.prep_time_minutes / prod.real_time_minutes * 100
            hour = prod.started_at.hour

            if 6 <= hour < 11:
                blocks["mañana (6-11h)"].append(ratio)
            elif 11 <= hour < 15:
                blocks["mediodia (11-15h)"].append(ratio)
            elif 15 <= hour < 19:
                blocks["tarde (15-19h)"].append(ratio)
            elif 19 <= hour < 23:
                blocks["noche (19-23h)"].append(ratio)

        return {
            block: round(statistics.mean(vals), 1)
            for block, vals in blocks.items()
            if vals
        }


# ---------------------------------------------------------------------------
# Ejemplo de uso
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    from datetime import timedelta

    # --- Setup ---
    config = RestaurantConfig(
        alert_threshold_pct=0.70,
        delay_alert_minutes=5.0,
        efficiency_window_days=30,
    )

    recipes = {
        "r1": Recipe("r1", "Bandeja Paisa", prep_time_minutes=30),
        "r2": Recipe("r2", "Salchipapa",    prep_time_minutes=8),
        "r3": Recipe("r3", "Sancocho",      prep_time_minutes=40),
    }

    print("=== Complejidad de platos ===")
    for r in recipes.values():
        print(f"  {r.dish_name:20} → {r.complexity.value:10} ({r.prep_time_minutes} min)")

    # --- Simulación de producciones en curso ---
    now = datetime.now()

    open_prods = [
        Production("p1", "o1", "r1", "cook_1", "shift_1", qty_plates=2,
                   started_at=now - timedelta(minutes=22)),  # Bandeja: 22/30 min (73%) → ALERTA
        Production("p2", "o1", "r2", "cook_1", "shift_1", qty_plates=1,
                   started_at=now - timedelta(minutes=3)),   # Salchipapa: 3/8 min → sin alerta
        Production("p3", "o2", "r3", "cook_1", "shift_1", qty_plates=1,
                   started_at=now - timedelta(minutes=47)),  # Sancocho: retrasado 7 min → RETRASO
    ]

    monitor = PlateTimeMonitor(config, recipes)
    alerts = monitor.check_open_productions(open_prods, cook_user_id="cook_1", waiter_user_id="waiter_1", now=now)

    print("\n=== Alertas activas ===")
    for a in alerts:
        print(f"  [{a.alert_type.value}] → {a.message}")

    # --- Simulación de métricas históricas ---
    base = now - timedelta(days=10)
    closed_prods = [
        Production("c1", "o3", "r1", "cook_1", "shift_1", 2, base, base + timedelta(minutes=34)),
        Production("c2", "o4", "r1", "cook_1", "shift_1", 1, base + timedelta(hours=2), base + timedelta(hours=2, minutes=28)),
        Production("c3", "o5", "r1", "cook_1", "shift_1", 2, base + timedelta(hours=4), base + timedelta(hours=4, minutes=33)),
        Production("c4", "o6", "r2", "cook_1", "shift_1", 3, base + timedelta(hours=1), base + timedelta(hours=1, minutes=7)),
        Production("c5", "o7", "r3", "cook_1", "shift_1", 1, base + timedelta(hours=3), base + timedelta(hours=3, minutes=38)),
    ]

    analyzer = EfficiencyAnalyzer(recipes)

    print("\n=== Eficiencia por plato ===")
    for recipe_id in recipes:
        report = analyzer.analyze_plate(recipe_id, closed_prods)
        if report.total_productions > 0:
            print(f"  {report.dish_name:20} | Real: {report.avg_real_minutes} min | "
                  f"Est: {report.estimated_minutes} min | "
                  f"Desvío: {report.deviation_pct:+.1f}% | {report.diagnosis}")

    print("\n=== Eficiencia del cocinero cook_1 ===")
    cook_report = analyzer.analyze_cook("cook_1", closed_prods)
    print(f"  Score: {cook_report.efficiency_score}%")
    print(f"  Desvío promedio: {cook_report.avg_deviation_minutes:+.1f} min")
    print(f"  Plato más lento: {cook_report.worst_plate}")
    print(f"  Plato más rápido: {cook_report.best_plate}")
    print(f"  Por franja horaria: {cook_report.shift_breakdown}")
