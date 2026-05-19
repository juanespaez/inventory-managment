"""
FoodFlow — Algoritmo 2: Recomendación de Producción
=====================================================
Autor: FoodFlow / InventoryMar
Versión: 1.0

Responsabilidades:
  1. Calcular cuánto debe sacar el cocinero a preparación al inicio de cada turno
  2. Incorporar sobrante de Zona 2 con factor de confianza por antigüedad
  3. Proyectar ventas usando modelo Bayesiano simplificado (actualización por turno)
  4. Priorizar lotes próximos a vencer (lógica FIFO real por caducidad)
  5. Funcionar correctamente incluso cuando los datos no son perfectos

Tablas que usa: zone_stock, purchases, order_items, shifts,
                shift_recommendations, recipe_ingredients, recipes
"""

from dataclasses import dataclass, field
from datetime import datetime, date, timedelta
from typing import Optional
import math


# ---------------------------------------------------------------------------
# Modelos de datos
# ---------------------------------------------------------------------------

@dataclass
class Ingredient:
    ingredient_id: str
    name: str

@dataclass
class Lot:
    """
    Reflejo de un registro en 'purchases'.
    Un lote es una entrada de proveedor con su propia fecha de vencimiento.
    """
    lot_id: str
    ingredient_id: str
    qty_g: float
    received_at: datetime
    expiry_date: Optional[date]     # None = sin fecha de vencimiento registrada (no perecedero)
    cost_per_g: float = 0.0

    @property
    def days_until_expiry(self) -> Optional[int]:
        if self.expiry_date is None:
            return None
        return (self.expiry_date - date.today()).days

    @property
    def is_expired(self) -> bool:
        if self.expiry_date is None:
            return False
        return self.expiry_date < date.today()


@dataclass
class Zone2Stock:
    """
    Reflejo del stock de un ingrediente en Zona 2 (elaboración).
    La clave aquí es 'last_movement_at' — determina qué tan confiables son los datos.
    """
    ingredient_id: str
    qty_g: float
    last_movement_at: datetime      # Último registro de entrada o salida

    @property
    def hours_since_movement(self) -> float:
        return (datetime.now() - self.last_movement_at).total_seconds() / 3600

    def confidence_factor(self, decay_hours: list[float]) -> float:
        """
        Devuelve un factor 0.0–1.0 según qué tan reciente fue el último movimiento.
        Cuanto más viejo el dato, menos confiable es el stock registrado.

        decay_hours: [umbral_suave, umbral_medio, umbral_critico]
        Ejemplo: [8, 24, 48]
        """
        h = self.hours_since_movement
        if h < decay_hours[0]:
            return 0.90
        elif h < decay_hours[1]:
            return 0.70
        elif h < decay_hours[2]:
            return 0.40
        else:
            return 0.10     # Dato muy viejo — prácticamente ignorar


@dataclass
class RecipeIngredient:
    """Reflejo de recipe_ingredients."""
    recipe_id: str
    ingredient_id: str
    qty_g_net: float        # Gramos netos por plato (sin merma)
    waste_pct: float        # Porcentaje de merma esperada (0.0 – 1.0)

    @property
    def qty_g_gross(self) -> float:
        """Gramos totales incluyendo merma esperada."""
        return self.qty_g_net / (1 - self.waste_pct)


@dataclass
class SalesRecord:
    """Un registro de ventas de un turno pasado."""
    shift_id: str
    shift_date: date
    shift_type: str         # "manana" | "noche" | "unico"
    recipe_id: str
    qty_sold: int


@dataclass
class RestaurantConfig:
    """Configuración del restaurante para este algoritmo."""
    confidence_decay_hours: list[float] = field(default_factory=lambda: [8.0, 24.0, 48.0])
    safety_margin_pct: float = 0.15         # 15% de margen adicional
    bayesian_learning_rate: float = 0.30    # Cuánto pesa el último turno vs historial
    holiday_multiplier: float = 1.20        # Ajuste para festivos
    expiry_alert_days: int = 3              # Días antes de vencimiento para priorizar lote
    min_history_shifts: int = 4             # Mínimo de turnos para activar el modelo Bayesiano


# ---------------------------------------------------------------------------
# Módulo 1 — Proyección de ventas (Modelo Bayesiano simplificado)
# ---------------------------------------------------------------------------

class SalesProjector:
    """
    Proyecta cuántos platos se venderán en el próximo turno.

    El modelo Bayesiano simplificado funciona así:
      - Prior inicial: configurado en onboarding (estimado del manager)
      - Con cada turno, el prior se actualiza:
          nuevo_prior = (1 - lr) × prior_anterior + lr × dato_real
      - Cuando hay poco historial, el dato real pesa más (aprendizaje rápido)
      - Con mucho historial, el prior histórico pesa más (estabilidad)
    """

    def __init__(self, config: RestaurantConfig):
        self.config = config

    def project(
        self,
        recipe_id: str,
        shift_type: str,
        weekday: int,                           # 0=lunes ... 6=domingo
        sales_history: list[SalesRecord],
        prior_qty: int = 20,                    # Estimado inicial del manager en onboarding
        is_holiday: bool = False,
    ) -> dict:
        """
        Retorna la proyección de ventas con el nivel de confianza del modelo.

        Returns:
            {
                "projected_qty": int,
                "confidence": "alta" | "media" | "baja",
                "model": "bayesian" | "prior_only",
                "reasoning": str
            }
        """
        # Filtrar historial relevante: mismo día de semana y mismo tipo de turno
        relevant = [
            s for s in sales_history
            if s.recipe_id == recipe_id
            and s.shift_type == shift_type
            and s.shift_date.weekday() == weekday
        ]

        if len(relevant) < self.config.min_history_shifts:
            # Sin suficiente historial — usar prior del manager con baja confianza
            adjusted = prior_qty * (self.config.holiday_multiplier if is_holiday else 1.0)
            return {
                "projected_qty": math.ceil(adjusted),
                "confidence": "baja",
                "model": "prior_only",
                "reasoning": (
                    f"Historial insuficiente ({len(relevant)} turnos). "
                    f"Usando estimado inicial del manager: {prior_qty} platos."
                ),
            }

        # Actualización Bayesiana iterativa sobre el historial
        # Empezamos desde el prior y vamos actualizando con cada turno (orden cronológico)
        relevant_sorted = sorted(relevant, key=lambda s: s.shift_date)
        current_estimate = float(prior_qty)
        lr = self.config.bayesian_learning_rate

        for record in relevant_sorted:
            # nuevo_prior = (1 - lr) × anterior + lr × observacion_real
            current_estimate = (1 - lr) * current_estimate + lr * record.qty_sold

        # Ajuste por festivo si aplica
        if is_holiday:
            current_estimate *= self.config.holiday_multiplier

        # Confianza según cantidad de datos
        if len(relevant) >= 8:
            confidence = "alta"
        elif len(relevant) >= 4:
            confidence = "media"
        else:
            confidence = "baja"

        return {
            "projected_qty": math.ceil(current_estimate),
            "confidence": confidence,
            "model": "bayesian",
            "reasoning": (
                f"Modelo Bayesiano con {len(relevant)} turnos similares. "
                f"Proyección: {current_estimate:.1f} platos "
                f"({'festivo ×' + str(self.config.holiday_multiplier) if is_holiday else 'día normal'})."
            ),
        }


# ---------------------------------------------------------------------------
# Módulo 2 — Evaluación de stock Zona 2 con factor de confianza
# ---------------------------------------------------------------------------

class Zone2Evaluator:
    """
    Evalúa cuánto del stock de Zona 2 es realmente utilizable,
    considerando la antigüedad del dato y el posible deterioro del ingrediente.
    """

    def __init__(self, config: RestaurantConfig):
        self.config = config

    def usable_stock(self, zone2: Zone2Stock) -> dict:
        """
        Retorna el stock utilizable con su factor de confianza.

        Returns:
            {
                "raw_qty_g": float,       # Lo que dice el sistema
                "usable_qty_g": float,    # Lo que realmente se puede usar
                "confidence": float,      # 0.0 – 1.0
                "hours_old": float,
                "warning": str | None
            }
        """
        confidence = zone2.confidence_factor(self.config.confidence_decay_hours)
        usable = zone2.qty_g * confidence
        hours_old = zone2.hours_since_movement

        warning = None
        if confidence <= 0.40:
            warning = (
                f"Stock de Zona 2 con {hours_old:.0f}h sin movimiento — "
                f"confiabilidad baja. Verificar físicamente antes del turno."
            )
        elif confidence <= 0.70:
            warning = (
                f"Stock de Zona 2 con {hours_old:.0f}h — "
                f"aplicando descuento del {int((1-confidence)*100)}% por antigüedad."
            )

        return {
            "raw_qty_g": zone2.qty_g,
            "usable_qty_g": round(usable, 0),
            "confidence": confidence,
            "hours_old": round(hours_old, 1),
            "warning": warning,
        }


# ---------------------------------------------------------------------------
# Módulo 3 — Priorización de lotes por caducidad (FIFO real)
# ---------------------------------------------------------------------------

class LotPrioritizer:
    """
    Ordena los lotes disponibles en Zona 1 (bodega) priorizando
    los que están más próximos a vencer.
    """

    def __init__(self, config: RestaurantConfig):
        self.config = config

    def prioritize(self, lots: list[Lot]) -> list[dict]:
        """
        Ordena los lotes y añade flags de urgencia.

        Returns lista de dicts con:
            lot_id, qty_g, days_until_expiry, priority_flag, expiry_warning
        """
        available = [l for l in lots if not l.is_expired and l.qty_g > 0]

        # Primero los que tienen fecha de vencimiento (más urgentes primero),
        # luego los que no tienen fecha (no perecederos, al final)
        with_expiry = sorted(
            [l for l in available if l.expiry_date is not None],
            key=lambda l: l.days_until_expiry,
        )
        without_expiry = [l for l in available if l.expiry_date is None]

        result = []
        for lot in with_expiry + without_expiry:
            days = lot.days_until_expiry

            if days is None:
                flag = "normal"
                warning = None
            elif days <= 0:
                flag = "vencido"
                warning = "⛔ VENCIDO — no usar"
            elif days <= self.config.expiry_alert_days:
                flag = "critico"
                warning = f"🔴 Vence en {days} día(s) — USAR HOY"
            elif days <= 7:
                flag = "proximo"
                warning = f"🟡 Vence en {days} días — priorizar esta semana"
            else:
                flag = "normal"
                warning = None

            result.append({
                "lot_id": lot.lot_id,
                "qty_g": lot.qty_g,
                "days_until_expiry": days,
                "priority_flag": flag,
                "expiry_warning": warning,
            })

        return result


# ---------------------------------------------------------------------------
# Motor principal — Recomendación de producción completa
# ---------------------------------------------------------------------------

@dataclass
class IngredientRecommendation:
    ingredient_id: str
    ingredient_name: str
    zone2_usable_g: float
    zone2_confidence: float
    zone2_warning: Optional[str]
    needed_for_projection_g: float
    transfer_recommended_g: float          # Lo que debe sacar de bodega
    transfer_with_margin_g: float          # Con el margen de seguridad
    lot_used: Optional[str]               # Lote prioritario a usar
    expiry_warning: Optional[str]

    @property
    def transfer_display(self) -> str:
        """Formato legible para mostrar al cocinero."""
        kg = self.transfer_with_margin_g / 1000
        if kg >= 1:
            return f"{kg:.1f} kg"
        else:
            return f"{self.transfer_with_margin_g:.0f} g"


class ProductionRecommendationEngine:
    """
    Motor principal que integra los tres módulos y genera la recomendación
    completa para el inicio de turno.
    """

    def __init__(self, config: RestaurantConfig):
        self.config = config
        self.projector = SalesProjector(config)
        self.zone2_evaluator = Zone2Evaluator(config)
        self.lot_prioritizer = LotPrioritizer(config)

    def generate_recommendation(
        self,
        shift_type: str,
        weekday: int,
        recipes_ingredients: list[RecipeIngredient],
        zone2_stocks: dict[str, Zone2Stock],       # {ingredient_id: Zone2Stock}
        zone1_lots: dict[str, list[Lot]],          # {ingredient_id: [Lot, ...]}
        sales_history: list[SalesRecord],
        priors: dict[str, int],                    # {recipe_id: prior_qty del manager}
        is_holiday: bool = False,
    ) -> dict:
        """
        Genera la recomendación completa de traslado para el inicio del turno.

        Returns:
            {
                "shift_type": str,
                "projections": {recipe_id: projection_dict},
                "recommendations": [IngredientRecommendation],
                "warnings": [str],
                "summary": str
            }
        """
        # Paso 1 — Proyectar ventas por receta
        recipe_ids = list({ri.recipe_id for ri in recipes_ingredients})
        projections = {}
        for recipe_id in recipe_ids:
            projections[recipe_id] = self.projector.project(
                recipe_id=recipe_id,
                shift_type=shift_type,
                weekday=weekday,
                sales_history=sales_history,
                prior_qty=priors.get(recipe_id, 20),
                is_holiday=is_holiday,
            )

        # Paso 2 — Calcular gramos necesarios por ingrediente
        ingredient_needs: dict[str, float] = {}
        for ri in recipes_ingredients:
            proj_qty = projections[ri.recipe_id]["projected_qty"]
            needed_g = ri.qty_g_gross * proj_qty
            ingredient_needs[ri.ingredient_id] = ingredient_needs.get(ri.ingredient_id, 0) + needed_g

        # Paso 3 — Descontar sobrante utilizable de Zona 2
        recommendations: list[IngredientRecommendation] = []
        global_warnings: list[str] = []

        for ing_id, needed_g in ingredient_needs.items():
            # Evaluar Zona 2
            zone2 = zone2_stocks.get(ing_id)
            if zone2:
                z2_eval = self.zone2_evaluator.usable_stock(zone2)
                usable_z2 = z2_eval["usable_qty_g"]
                z2_confidence = z2_eval["confidence"]
                z2_warning = z2_eval["warning"]
                if z2_warning:
                    global_warnings.append(z2_warning)
            else:
                usable_z2 = 0.0
                z2_confidence = 1.0
                z2_warning = None

            # Cuánto hay que sacar de Zona 1
            net_needed = max(0, needed_g - usable_z2)
            with_margin = net_needed * (1 + self.config.safety_margin_pct)

            # Priorizar lotes de Zona 1
            lots = zone1_lots.get(ing_id, [])
            prioritized = self.lot_prioritizer.prioritize(lots)

            lot_used = None
            expiry_warning = None
            if prioritized:
                top_lot = prioritized[0]
                lot_used = top_lot["lot_id"]
                expiry_warning = top_lot["expiry_warning"]
                if expiry_warning:
                    global_warnings.append(f"{ing_id}: {expiry_warning}")

            rec = IngredientRecommendation(
                ingredient_id=ing_id,
                ingredient_name=ing_id,          # En producción vendría de la tabla ingredients
                zone2_usable_g=usable_z2,
                zone2_confidence=z2_confidence,
                zone2_warning=z2_warning,
                needed_for_projection_g=round(needed_g, 0),
                transfer_recommended_g=round(net_needed, 0),
                transfer_with_margin_g=round(with_margin, 0),
                lot_used=lot_used,
                expiry_warning=expiry_warning,
            )
            recommendations.append(rec)

        # Ordenar: primero los que más hay que trasladar
        recommendations.sort(key=lambda r: r.transfer_with_margin_g, reverse=True)

        return {
            "shift_type": shift_type,
            "projections": projections,
            "recommendations": recommendations,
            "warnings": global_warnings,
            "summary": self._build_summary(recommendations, projections),
        }

    def _build_summary(
        self,
        recommendations: list[IngredientRecommendation],
        projections: dict,
    ) -> str:
        total_transfers = sum(r.transfer_with_margin_g for r in recommendations if r.transfer_with_margin_g > 0)
        proj_values = [p["projected_qty"] for p in projections.values()]
        total_plates = sum(proj_values)
        confidence_levels = [p["confidence"] for p in projections.values()]
        dominant_confidence = max(set(confidence_levels), key=confidence_levels.count)
        return (
            f"Proyección total: {total_plates} platos | "
            f"Confianza del modelo: {dominant_confidence} | "
            f"Total a trasladar: {total_transfers/1000:.1f} kg"
        )


# ---------------------------------------------------------------------------
# Ejemplo de uso completo
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    config = RestaurantConfig(
        confidence_decay_hours=[8.0, 24.0, 48.0],
        safety_margin_pct=0.15,
        bayesian_learning_rate=0.30,
        holiday_multiplier=1.20,
        expiry_alert_days=3,
        min_history_shifts=4,
    )

    # Recetas con sus ingredientes
    recipes_ings = [
        RecipeIngredient("r_bandeja", "carne_molida", qty_g_net=200, waste_pct=0.12),
        RecipeIngredient("r_bandeja", "frijoles",     qty_g_net=150, waste_pct=0.05),
        RecipeIngredient("r_bandeja", "papa",         qty_g_net=180, waste_pct=0.18),
        RecipeIngredient("r_salchi",  "papa",         qty_g_net=200, waste_pct=0.18),
        RecipeIngredient("r_salchi",  "salchicha",    qty_g_net=100, waste_pct=0.02),
    ]

    # Stock actual en Zona 2 — frijoles quedaron de ayer, papa está fresca
    zone2_stocks = {
        "frijoles": Zone2Stock("frijoles", qty_g=600.0,
                               last_movement_at=datetime.now() - timedelta(hours=6)),   # confianza alta
        "papa":     Zone2Stock("papa",     qty_g=300.0,
                               last_movement_at=datetime.now() - timedelta(hours=30)),  # confianza media
    }

    # Lotes disponibles en Zona 1 (bodega)
    zone1_lots = {
        "carne_molida": [
            Lot("lot_cm_1", "carne_molida", 3000.0, datetime.now() - timedelta(days=2),
                expiry_date=date.today() + timedelta(days=2), cost_per_g=0.025),
            Lot("lot_cm_2", "carne_molida", 5000.0, datetime.now() - timedelta(days=1),
                expiry_date=date.today() + timedelta(days=5), cost_per_g=0.025),
        ],
        "frijoles": [
            Lot("lot_fr_1", "frijoles", 4000.0, datetime.now() - timedelta(days=3),
                expiry_date=date.today() + timedelta(days=10), cost_per_g=0.008),
        ],
        "papa": [
            Lot("lot_pa_1", "papa", 8000.0, datetime.now() - timedelta(days=1),
                expiry_date=date.today() + timedelta(days=4), cost_per_g=0.004),
        ],
        "salchicha": [
            Lot("lot_sa_1", "salchicha", 2000.0, datetime.now() - timedelta(days=5),
                expiry_date=date.today() + timedelta(days=1), cost_per_g=0.015),
        ],
    }

    # Historial de ventas de turnos similares (viernes noche)
    hoy = date.today()
    sales_history = [
        SalesRecord("s1", hoy - timedelta(days=7),  "noche", "r_bandeja", 18),
        SalesRecord("s2", hoy - timedelta(days=7),  "noche", "r_salchi",  12),
        SalesRecord("s3", hoy - timedelta(days=14), "noche", "r_bandeja", 22),
        SalesRecord("s4", hoy - timedelta(days=14), "noche", "r_salchi",  10),
        SalesRecord("s5", hoy - timedelta(days=21), "noche", "r_bandeja", 20),
        SalesRecord("s6", hoy - timedelta(days=21), "noche", "r_salchi",  14),
    ]

    # Priors del manager (estimados en onboarding)
    priors = {"r_bandeja": 18, "r_salchi": 12}

    engine = ProductionRecommendationEngine(config)
    result = engine.generate_recommendation(
        shift_type="noche",
        weekday=4,  # viernes
        recipes_ingredients=recipes_ings,
        zone2_stocks=zone2_stocks,
        zone1_lots=zone1_lots,
        sales_history=sales_history,
        priors=priors,
        is_holiday=False,
    )

    print("=" * 60)
    print("RECOMENDACIÓN DE TRASLADO — Turno noche (viernes)")
    print("=" * 60)

    print("\n📊 Proyecciones de ventas:")
    for recipe_id, proj in result["projections"].items():
        print(f"  {recipe_id:15} → {proj['projected_qty']:3} platos "
              f"(confianza: {proj['confidence']}, modelo: {proj['model']})")
        print(f"    └─ {proj['reasoning']}")

    print(f"\n📦 Traslados recomendados:")
    for rec in result["recommendations"]:
        z2_info = (f"Z2: {rec.zone2_usable_g:.0f}g disponibles "
                   f"(conf: {rec.zone2_confidence*100:.0f}%)")
        transfer = rec.transfer_display if rec.transfer_with_margin_g > 0 else "— (Z2 suficiente)"
        print(f"  {rec.ingredient_name:15} → {transfer:10}  |  {z2_info}")
        if rec.expiry_warning:
            print(f"    └─ {rec.expiry_warning}")

    if result["warnings"]:
        print(f"\n⚠️  Advertencias:")
        for w in result["warnings"]:
            print(f"  {w}")

    print(f"\n📋 Resumen: {result['summary']}")
