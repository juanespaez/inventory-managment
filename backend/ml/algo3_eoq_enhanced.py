"""
FoodFlow — Algoritmo 3: EOQ Enhanced — ¿Cuánto pedirle al proveedor?
======================================================================
Autor: FoodFlow / InventoryMar
Versión: 1.0

Responsabilidades:
  1. Calcular la cantidad óptima a pedir por ingrediente (EOQ ajustado)
  2. Determinar cuándo hacer el pedido según días de compra del manager
  3. Comparar proveedores por precio histórico con factor de confiabilidad
  4. Detectar oportunidades de compra anticipada por precio bajo
  5. Calcular costo real por proveedor incluyendo merma histórica

Tablas que usa: purchases, zone_stock, recipe_ingredients, order_items,
                shifts, suppliers, purchase_orders, supplier_prices
"""

from dataclasses import dataclass, field
from datetime import datetime, date, timedelta
from typing import Optional
import math
import statistics


# ---------------------------------------------------------------------------
# Enums y constantes
# ---------------------------------------------------------------------------

DAYS_ES = {0: "lunes", 1: "martes", 2: "miércoles",
           3: "jueves", 4: "viernes", 5: "sábado", 6: "domingo"}

PRICE_CONFIDENCE = [
    (3,  "alta",      ""),
    (7,  "media",     "⚠️ Puede haber variado — verificar"),
    (14, "baja",      "⚠️ Cotizar antes de pedir"),
    (999,"muy baja",  "⛔ Precio desactualizado — cotizar obligatorio"),
]


# ---------------------------------------------------------------------------
# Modelos de datos
# ---------------------------------------------------------------------------

@dataclass
class Supplier:
    """Reflejo de la tabla 'suppliers'."""
    supplier_id: str
    name: str
    lead_time_days: int         # Días entre pedido y entrega
    min_order_g: float          # Pedido mínimo en gramos
    pack_size_g: float          # Unidad de venta (ej: 500g, 1000g)
    contact: str = ""


@dataclass
class SupplierPrice:
    """Reflejo de la tabla 'supplier_prices'. Un precio registrado manualmente."""
    supplier_id: str
    ingredient_id: str
    price_per_g: float          # Precio en COP por gramo
    recorded_at: datetime

    @property
    def days_old(self) -> int:
        return (datetime.now() - self.recorded_at).days

    @property
    def confidence(self) -> tuple[str, str]:
        """Devuelve (nivel, mensaje) según antigüedad del precio."""
        for max_days, level, msg in PRICE_CONFIDENCE:
            if self.days_old <= max_days:
                return level, msg
        return "muy baja", "⛔ Precio desactualizado"

    @property
    def price_per_kg(self) -> float:
        return self.price_per_g  # price_per_g ya está en COP/g, ×1000 para kg display


@dataclass
class PurchaseRecord:
    """Un registro histórico de compra — reflejo de 'purchases'."""
    supplier_id: str
    ingredient_id: str
    qty_g: float
    cost_total: float
    received_at: datetime
    actual_waste_pct: Optional[float] = None    # Merma real observada de ese lote

    @property
    def price_per_g(self) -> float:
        return self.cost_total / self.qty_g if self.qty_g > 0 else 0.0


@dataclass
class IngredientProfile:
    """
    Perfil de un ingrediente con sus restricciones físicas.
    Combina datos de recipe_ingredients y configuración de onboarding.
    """
    ingredient_id: str
    name: str
    shelf_life_days: int            # Vida útil en días
    storage_capacity_g: float       # Capacidad máxima en Zona 1
    expected_waste_pct: float       # Merma esperada en elaboración (de receta)
    current_stock_g: float          # Stock total actual (Zona 1 + Zona 2)
    avg_daily_consumption_g: float  # Consumo diario promedio (del Algoritmo 2)
    demand_variability: float       # Coeficiente de variación (0.0 – 1.0)


@dataclass
class RestaurantConfig:
    """Configuración del restaurante para el EOQ Enhanced."""
    purchase_days: list[int]            # Días de compra (0=lunes...6=domingo)
    ordering_cost_cop: float = 15000.0  # Costo fijo por pedido en COP (tiempo del manager)
    holding_cost_pct: float = 0.02      # Costo de almacenamiento diario (% del valor del stock)
    safety_factor: float = 1.5          # Multiplicador del stock de seguridad
    price_validity_days: int = 7        # Días antes de marcar precio como no confiable
    opportunity_threshold_pct: float = 0.10  # Ahorro mínimo para alertar pedido anticipado


# ---------------------------------------------------------------------------
# Módulo 1 — Cálculo EOQ Enhanced
# ---------------------------------------------------------------------------

@dataclass
class EOQResult:
    ingredient_id: str
    ingredient_name: str
    current_stock_g: float
    days_to_next_purchase: int
    projected_consumption_g: float
    safety_stock_g: float
    net_need_g: float
    eoq_raw_g: float
    eoq_after_perishability_g: float
    eoq_after_capacity_g: float
    eoq_final_g: float              # Redondeado al pack del proveedor
    reorder_point_g: float
    should_order_now: bool
    is_critical: bool               # Stock por debajo del stock de seguridad
    reasoning: list[str]
    constraints_applied: list[str]


class EOQCalculator:
    """
    Calcula la cantidad óptima a pedir para cada ingrediente.

    La fórmula EOQ clásica minimiza:
        Costo total = Costo de pedido + Costo de almacenamiento
        Q* = √(2 × D × S / H)
    donde:
        D = demanda en el período
        S = costo fijo por pedido
        H = costo de almacenamiento por unidad por período
    """

    def __init__(self, config: RestaurantConfig):
        self.config = config

    def days_to_next_purchase(self, today: Optional[date] = None) -> int:
        """Calcula cuántos días faltan para el próximo día de compra."""
        today = today or date.today()
        weekday = today.weekday()
        purchase_days_sorted = sorted(self.config.purchase_days)

        for pd in purchase_days_sorted:
            if pd > weekday:
                return pd - weekday

        # No hay día de compra esta semana — primer día de la próxima
        return 7 - weekday + purchase_days_sorted[0]

    def calculate(
        self,
        ingredient: IngredientProfile,
        supplier: Supplier,
        today: Optional[date] = None,
    ) -> EOQResult:
        """
        Calcula la cantidad óptima a pedir para un ingrediente.
        """
        reasoning: list[str] = []
        constraints: list[str] = []

        days_to_purchase = self.days_to_next_purchase(today)
        days_to_cover = days_to_purchase + supplier.lead_time_days
        reasoning.append(
            f"Próxima compra en {days_to_purchase} días. "
            f"Lead time: {supplier.lead_time_days} días. "
            f"Cubrir {days_to_cover} días en total."
        )

        # --- Consumo proyectado hasta la próxima entrega ---
        projected_consumption = ingredient.avg_daily_consumption_g * days_to_cover
        reasoning.append(f"Consumo proyectado: {projected_consumption:.0f}g "
                         f"({ingredient.avg_daily_consumption_g:.0f}g/día × {days_to_cover} días)")

        # --- Stock de seguridad ---
        # Cubre la variabilidad de la demanda durante el lead time
        safety_stock = (
            ingredient.avg_daily_consumption_g
            * supplier.lead_time_days
            * ingredient.demand_variability
            * self.config.safety_factor
        )
        reasoning.append(f"Stock de seguridad: {safety_stock:.0f}g "
                         f"(variabilidad demanda: {ingredient.demand_variability*100:.0f}%)")

        # --- Necesidad neta ---
        net_need = max(0, projected_consumption + safety_stock - ingredient.current_stock_g)
        reasoning.append(f"Stock actual: {ingredient.current_stock_g:.0f}g → "
                         f"Necesidad neta: {net_need:.0f}g")

        if net_need == 0:
            reasoning.append("✓ Stock suficiente — no es necesario pedir en este ciclo")
            return self._zero_result(ingredient, days_to_purchase, projected_consumption,
                                     safety_stock, reasoning)

        # --- EOQ raw ---
        # H = costo de almacenamiento diario por gramo
        # Estimamos el precio promedio como referencia para H
        price_per_g_ref = 0.020  # COP/g — se reemplaza con precio real del proveedor
        holding_cost_per_g_day = price_per_g_ref * self.config.holding_cost_pct
        eoq_raw = math.sqrt(
            (2 * net_need * self.config.ordering_cost_cop) / max(holding_cost_per_g_day, 0.0001)
        )
        reasoning.append(f"EOQ base: {eoq_raw:.0f}g")

        # --- Restricción 1: perecibilidad ---
        max_by_perishability = ingredient.avg_daily_consumption_g * ingredient.shelf_life_days
        eoq_after_perish = min(eoq_raw, max_by_perishability)
        if eoq_after_perish < eoq_raw:
            constraints.append(
                f"Perecibilidad: recortado de {eoq_raw:.0f}g a {eoq_after_perish:.0f}g "
                f"(vida útil: {ingredient.shelf_life_days} días)"
            )

        # --- Restricción 2: capacidad de almacenamiento ---
        available_capacity = ingredient.storage_capacity_g - ingredient.current_stock_g
        eoq_after_capacity = min(eoq_after_perish, max(0, available_capacity))
        if eoq_after_capacity < eoq_after_perish:
            constraints.append(
                f"Capacidad: recortado a {eoq_after_capacity:.0f}g "
                f"(espacio disponible en Zona 1)"
            )

        # --- Restricción 3: mínimo del proveedor ---
        if eoq_after_capacity < supplier.min_order_g and eoq_after_capacity > 0:
            if supplier.min_order_g <= available_capacity:
                eoq_after_capacity = supplier.min_order_g
                constraints.append(f"Mínimo de proveedor aplicado: {supplier.min_order_g:.0f}g")
            else:
                constraints.append(
                    f"⚠️ CONFLICTO: mínimo del proveedor ({supplier.min_order_g:.0f}g) "
                    f"excede capacidad disponible ({available_capacity:.0f}g). "
                    f"Considerar ampliar almacenamiento o negociar mínimo."
                )

        # --- Redondear al pack size del proveedor ---
        pack = supplier.pack_size_g
        eoq_final = math.ceil(eoq_after_capacity / pack) * pack
        # Verificar que el redondeo no exceda capacidad
        if eoq_final * 1.0 > available_capacity:
            eoq_final = math.floor(eoq_after_capacity / pack) * pack

        # --- Punto de reorden ---
        reorder_point = ingredient.avg_daily_consumption_g * supplier.lead_time_days + safety_stock

        # --- Flags ---
        should_order = ingredient.current_stock_g <= reorder_point
        is_critical = ingredient.current_stock_g <= safety_stock

        return EOQResult(
            ingredient_id=ingredient.ingredient_id,
            ingredient_name=ingredient.name,
            current_stock_g=ingredient.current_stock_g,
            days_to_next_purchase=days_to_purchase,
            projected_consumption_g=round(projected_consumption, 0),
            safety_stock_g=round(safety_stock, 0),
            net_need_g=round(net_need, 0),
            eoq_raw_g=round(eoq_raw, 0),
            eoq_after_perishability_g=round(eoq_after_perish, 0),
            eoq_after_capacity_g=round(eoq_after_capacity, 0),
            eoq_final_g=round(eoq_final, 0),
            reorder_point_g=round(reorder_point, 0),
            should_order_now=should_order,
            is_critical=is_critical,
            reasoning=reasoning,
            constraints_applied=constraints,
        )

    def _zero_result(self, ingredient, days_to_purchase, projected, safety, reasoning):
        return EOQResult(
            ingredient_id=ingredient.ingredient_id,
            ingredient_name=ingredient.name,
            current_stock_g=ingredient.current_stock_g,
            days_to_next_purchase=days_to_purchase,
            projected_consumption_g=round(projected, 0),
            safety_stock_g=round(safety, 0),
            net_need_g=0,
            eoq_raw_g=0,
            eoq_after_perishability_g=0,
            eoq_after_capacity_g=0,
            eoq_final_g=0,
            reorder_point_g=0,
            should_order_now=False,
            is_critical=False,
            reasoning=reasoning,
            constraints_applied=[],
        )


# ---------------------------------------------------------------------------
# Módulo 2 — Comparación de proveedores
# ---------------------------------------------------------------------------

@dataclass
class SupplierComparison:
    supplier_id: str
    supplier_name: str
    price_per_g: float
    price_per_kg: float
    days_old: int
    confidence_level: str
    confidence_message: str
    total_cost_estimated: float
    avg_historical_waste_pct: Optional[float]
    effective_cost_per_g: float     # Precio ajustado por merma histórica real
    is_cheapest: bool = False
    is_most_reliable: bool = False


class SupplierSelector:
    """
    Compara proveedores disponibles para un ingrediente y recomienda
    el más conveniente considerando precio, confiabilidad y merma histórica.
    """

    def __init__(self, config: RestaurantConfig):
        self.config = config

    def compare(
        self,
        ingredient_id: str,
        qty_needed_g: float,
        supplier_prices: list[SupplierPrice],       # Precios registrados manualmente
        purchase_history: list[PurchaseRecord],      # Historial de compras
        suppliers: dict[str, Supplier],
    ) -> list[SupplierComparison]:
        """
        Genera el comparativo de proveedores para mostrar al manager.
        """
        # Filtrar precios relevantes para este ingrediente
        relevant_prices = [
            p for p in supplier_prices
            if p.ingredient_id == ingredient_id
        ]

        if not relevant_prices:
            return []

        # Calcular merma histórica real por proveedor
        waste_by_supplier: dict[str, list[float]] = {}
        for record in purchase_history:
            if record.ingredient_id == ingredient_id and record.actual_waste_pct is not None:
                waste_by_supplier.setdefault(record.supplier_id, []).append(record.actual_waste_pct)

        comparisons: list[SupplierComparison] = []

        for sp in relevant_prices:
            supplier = suppliers.get(sp.supplier_id)
            if supplier is None:
                continue

            confidence_level, confidence_msg = sp.confidence
            total_cost = sp.price_per_g * qty_needed_g

            # Costo efectivo ajustado por merma real del proveedor
            waste_records = waste_by_supplier.get(sp.supplier_id, [])
            avg_waste = statistics.mean(waste_records) if waste_records else None

            if avg_waste is not None:
                # Si la merma real es mayor a la esperada, el costo efectivo sube
                effective_cost = sp.price_per_g / (1 - avg_waste)
            else:
                effective_cost = sp.price_per_g

            comparisons.append(SupplierComparison(
                supplier_id=sp.supplier_id,
                supplier_name=supplier.name,
                price_per_g=sp.price_per_g,
                price_per_kg=sp.price_per_kg,
                days_old=sp.days_old,
                confidence_level=confidence_level,
                confidence_message=confidence_msg,
                total_cost_estimated=round(total_cost, 0),
                avg_historical_waste_pct=round(avg_waste * 100, 1) if avg_waste else None,
                effective_cost_per_g=round(effective_cost, 4),
            ))

        # Ordenar por costo efectivo (no solo precio nominal)
        comparisons.sort(key=lambda c: c.effective_cost_per_g)

        # Marcar el más barato y el más confiable
        if comparisons:
            comparisons[0].is_cheapest = True
            most_reliable = min(comparisons, key=lambda c: c.days_old)
            most_reliable.is_most_reliable = True

        return comparisons

    def detect_opportunity(
        self,
        ingredient_id: str,
        current_best_price_g: float,
        new_price_g: float,
        qty_needed_g: float,
    ) -> Optional[dict]:
        """
        Detecta si un precio ingresado manualmente representa una oportunidad
        de compra anticipada (fuera del día de compra normal).
        """
        if current_best_price_g <= 0:
            return None

        saving_pct = (current_best_price_g - new_price_g) / current_best_price_g
        if saving_pct >= self.config.opportunity_threshold_pct:
            saving_cop = (current_best_price_g - new_price_g) * qty_needed_g
            return {
                "ingredient_id": ingredient_id,
                "saving_pct": round(saving_pct * 100, 1),
                "saving_cop": round(saving_cop, 0),
                "new_price_per_kg": round(new_price_g * 1000, 0),
                "reference_price_per_kg": round(current_best_price_g * 1000, 0),
                "message": (
                    f"💡 OPORTUNIDAD: precio {saving_pct*100:.0f}% por debajo del mejor "
                    f"precio reciente. Ahorro estimado: ${saving_cop:,.0f} COP. "
                    f"¿Hacer pedido anticipado?"
                ),
            }
        return None


# ---------------------------------------------------------------------------
# Motor principal — Orden de compra completa
# ---------------------------------------------------------------------------

@dataclass
class PurchaseOrderRecommendation:
    """La recomendación completa para un ingrediente."""
    ingredient_name: str
    eoq: EOQResult
    supplier_comparison: list[SupplierComparison]
    recommended_supplier: Optional[SupplierComparison]
    opportunity_alert: Optional[dict]
    final_qty_display: str
    urgency: str                    # "normal" | "proximo" | "critico"

    @property
    def total_cost_recommended(self) -> float:
        if self.recommended_supplier and self.eoq.eoq_final_g > 0:
            return self.recommended_supplier.price_per_g * self.eoq.eoq_final_g
        return 0.0


class PurchaseOrderEngine:
    """
    Motor principal que integra EOQ + selección de proveedor
    y genera la orden de compra recomendada completa.
    """

    def __init__(self, config: RestaurantConfig):
        self.config = config
        self.eoq_calc = EOQCalculator(config)
        self.supplier_sel = SupplierSelector(config)

    def generate_purchase_order(
        self,
        ingredients: list[IngredientProfile],
        suppliers: dict[str, Supplier],
        supplier_prices: list[SupplierPrice],
        purchase_history: list[PurchaseRecord],
        preferred_supplier_id: Optional[str] = None,
        today: Optional[date] = None,
    ) -> list[PurchaseOrderRecommendation]:
        """
        Genera la recomendación completa de compra para todos los ingredientes.
        Solo incluye ingredientes que necesitan pedido.
        """
        recommendations: list[PurchaseOrderRecommendation] = []
        today = today or date.today()

        for ingredient in ingredients:
            # Usar el proveedor preferido o el primero disponible para el EOQ
            preferred = suppliers.get(preferred_supplier_id) if preferred_supplier_id else None
            supplier_for_eoq = preferred or (list(suppliers.values())[0] if suppliers else None)

            if supplier_for_eoq is None:
                continue

            eoq = self.eoq_calc.calculate(ingredient, supplier_for_eoq, today)

            # Solo incluir si hay que pedir
            if not eoq.should_order_now and eoq.eoq_final_g == 0:
                continue

            # Comparar proveedores
            comparison = self.supplier_sel.compare(
                ingredient_id=ingredient.ingredient_id,
                qty_needed_g=eoq.eoq_final_g,
                supplier_prices=supplier_prices,
                purchase_history=purchase_history,
                suppliers=suppliers,
            )

            recommended = comparison[0] if comparison else None

            # Detectar oportunidad de precio si hay comparativo
            opportunity = None
            if len(comparison) >= 2 and recommended:
                second_best = comparison[1]
                opportunity = self.supplier_sel.detect_opportunity(
                    ingredient_id=ingredient.ingredient_id,
                    current_best_price_g=second_best.price_per_g,
                    new_price_g=recommended.price_per_g,
                    qty_needed_g=eoq.eoq_final_g,
                )

            # Urgencia
            if eoq.is_critical:
                urgency = "critico"
            elif eoq.should_order_now:
                urgency = "proximo"
            else:
                urgency = "normal"

            # Display
            qty_kg = eoq.eoq_final_g / 1000
            qty_display = f"{qty_kg:.1f} kg" if qty_kg >= 1 else f"{eoq.eoq_final_g:.0f} g"

            recommendations.append(PurchaseOrderRecommendation(
                ingredient_name=ingredient.name,
                eoq=eoq,
                supplier_comparison=comparison,
                recommended_supplier=recommended,
                opportunity_alert=opportunity,
                final_qty_display=qty_display,
                urgency=urgency,
            ))

        # Ordenar por urgencia: críticos primero
        urgency_order = {"critico": 0, "proximo": 1, "normal": 2}
        recommendations.sort(key=lambda r: urgency_order[r.urgency])

        return recommendations


# ---------------------------------------------------------------------------
# Ejemplo de uso completo
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    config = RestaurantConfig(
        purchase_days=[0, 3],           # Lunes y jueves
        ordering_cost_cop=15_000,
        holding_cost_pct=0.02,
        safety_factor=1.5,
        price_validity_days=7,
        opportunity_threshold_pct=0.10,
    )

    # Proveedores registrados
    suppliers = {
        "sup_a": Supplier("sup_a", "Distribuidora A",   lead_time_days=1, min_order_g=1000, pack_size_g=500),
        "sup_b": Supplier("sup_b", "Carnes del Valle",  lead_time_days=2, min_order_g=2000, pack_size_g=1000),
        "sup_c": Supplier("sup_c", "Frigorífico Norte", lead_time_days=1, min_order_g=500,  pack_size_g=500),
    }

    # Ingredientes con su perfil actual
    ingredients = [
        IngredientProfile(
            ingredient_id="carne_molida",
            name="Carne Molida",
            shelf_life_days=3,
            storage_capacity_g=15_000,
            expected_waste_pct=0.12,
            current_stock_g=1_200,          # Stock bajo — debería disparar pedido
            avg_daily_consumption_g=2_500,
            demand_variability=0.25,
        ),
        IngredientProfile(
            ingredient_id="papa",
            name="Papa Pastusa",
            shelf_life_days=7,
            storage_capacity_g=20_000,
            expected_waste_pct=0.18,
            current_stock_g=8_000,          # Stock suficiente
            avg_daily_consumption_g=3_000,
            demand_variability=0.15,
        ),
        IngredientProfile(
            ingredient_id="frijoles",
            name="Frijoles",
            shelf_life_days=5,
            storage_capacity_g=10_000,
            expected_waste_pct=0.05,
            current_stock_g=800,            # Crítico
            avg_daily_consumption_g=1_200,
            demand_variability=0.20,
        ),
    ]

    # Precios ingresados manualmente por el manager
    # Nota: price_per_g en COP — carne a $18.500/kg = 18.5 COP/g
    now = datetime.now()
    supplier_prices = [
        SupplierPrice("sup_a", "carne_molida", price_per_g=18.5,  recorded_at=now - timedelta(days=2)),
        SupplierPrice("sup_b", "carne_molida", price_per_g=17.2,  recorded_at=now - timedelta(days=6)),
        SupplierPrice("sup_c", "carne_molida", price_per_g=19.1,  recorded_at=now - timedelta(days=12)),
        SupplierPrice("sup_a", "frijoles",     price_per_g=8.2,   recorded_at=now - timedelta(days=1)),
        SupplierPrice("sup_b", "frijoles",     price_per_g=7.9,   recorded_at=now - timedelta(days=4)),
        SupplierPrice("sup_a", "papa",         price_per_g=4.1,   recorded_at=now - timedelta(days=3)),
    ]

    # Historial de compras con merma real observada
    purchase_history = [
        PurchaseRecord("sup_a", "carne_molida", 5000, 92_500_000, now - timedelta(days=7),  actual_waste_pct=0.11),
        PurchaseRecord("sup_b", "carne_molida", 5000, 86_000_000, now - timedelta(days=14), actual_waste_pct=0.15),
        PurchaseRecord("sup_c", "carne_molida", 3000, 57_300_000, now - timedelta(days=21), actual_waste_pct=0.14),
        PurchaseRecord("sup_a", "frijoles",     4000, 32_800_000, now - timedelta(days=10), actual_waste_pct=0.04),
        PurchaseRecord("sup_b", "frijoles",     4000, 31_600_000, now - timedelta(days=20), actual_waste_pct=0.07),
    ]

    engine = PurchaseOrderEngine(config)
    recommendations = engine.generate_purchase_order(
        ingredients=ingredients,
        suppliers=suppliers,
        supplier_prices=supplier_prices,
        purchase_history=purchase_history,
        today=date.today(),
    )

    print("=" * 65)
    print("ORDEN DE COMPRA RECOMENDADA")
    today_name = DAYS_ES[date.today().weekday()]
    next_days = [DAYS_ES[d] for d in sorted(config.purchase_days)]
    print(f"Hoy: {today_name} | Días de compra: {' y '.join(next_days)}")
    print("=" * 65)

    if not recommendations:
        print("✓ Stock suficiente en todos los ingredientes — no hay pedidos urgentes.")
    else:
        for rec in recommendations:
            urgency_icon = {"critico": "🔴", "proximo": "🟡", "normal": "🟢"}[rec.urgency]
            print(f"\n{urgency_icon} {rec.ingredient_name.upper()} — Pedir: {rec.final_qty_display}")
            print(f"   Stock actual: {rec.eoq.current_stock_g:.0f}g | "
                  f"Punto de reorden: {rec.eoq.reorder_point_g:.0f}g | "
                  f"Stock seguridad: {rec.eoq.safety_stock_g:.0f}g")

            if rec.supplier_comparison:
                print(f"\n   Comparativo de proveedores (cantidad: {rec.final_qty_display}):")
                print(f"   {'Proveedor':<22} {'$/kg':>8} {'Confianza':<10} {'Total':>12} {'Merma real':>11} {'Costo efectivo/kg':>18}")
                print(f"   {'-'*85}")
                for sc in rec.supplier_comparison:
                    cheapest_tag = " ← recomendado" if sc.is_cheapest else ""
                    waste_str = f"{sc.avg_historical_waste_pct:.1f}%" if sc.avg_historical_waste_pct else "sin datos"
                    conf_icon = {"alta": "✓", "media": "⚠", "baja": "⚠⚠", "muy baja": "⛔"}.get(sc.confidence_level, "?")
                    print(f"   {sc.supplier_name:<22} "
                          f"${sc.price_per_g*1000:>7,.0f} "
                          f"{conf_icon} {sc.confidence_level:<8} "
                          f"${sc.total_cost_estimated:>11,.0f} "
                          f"{waste_str:>11} "
                          f"${sc.effective_cost_per_g*1000:>16,.1f}"
                          f"{cheapest_tag}")
                    if sc.confidence_message:
                        print(f"   {'':22}   {sc.confidence_message}")

            if rec.opportunity_alert:
                print(f"\n   {rec.opportunity_alert['message']}")

            print(f"\n   Razonamiento EOQ:")
            for r in rec.eoq.reasoning:
                print(f"   · {r}")
            if rec.eoq.constraints_applied:
                print(f"   Restricciones aplicadas:")
                for c in rec.eoq.constraints_applied:
                    print(f"   ⚡ {c}")

            if rec.recommended_supplier and rec.eoq.eoq_final_g > 0:
                print(f"\n   💰 Costo total estimado: ${rec.total_cost_recommended:,.0f} COP "
                      f"con {rec.recommended_supplier.supplier_name}")
