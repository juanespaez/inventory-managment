-- ============================================================
-- Phase 1: Foundation schema
-- Multi-tenant: restaurant_id on every table
-- RLS: tenant isolation + role-based write guards
-- Applied: 2026-04-13
-- ============================================================

-- CORE -------------------------------------------------------
CREATE TABLE restaurants (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name       TEXT        NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE user_profiles (
  id            UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  role          TEXT NOT NULL CHECK (role IN ('manager','waiter','chef')),
  display_name  TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE restaurant_categories (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  entity_type   TEXT NOT NULL CHECK (entity_type IN ('menu_item','product','recipe')),
  name          TEXT NOT NULL,
  sort_order    INT  NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE restaurant_units (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  abbreviation  TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE restaurant_portion_types (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- OPERATIONS -------------------------------------------------
CREATE TABLE tables (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  number        INT  NOT NULL,
  status        TEXT NOT NULL DEFAULT 'DISPONIBLE'
                  CHECK (status IN ('DISPONIBLE','ABIERTA','CON_PEDIDO','CUENTA_GENERADA','CERRADA')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(restaurant_id, number)
);

CREATE TABLE products (
  id                    UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id         UUID    NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  category_id           UUID    REFERENCES restaurant_categories(id) ON DELETE SET NULL,
  name                  TEXT    NOT NULL,
  unit_id               UUID    REFERENCES restaurant_units(id) ON DELETE SET NULL,
  price_per_unit        NUMERIC,
  price_per_gram        NUMERIC,
  quantity_purchased_kg NUMERIC,
  status                TEXT    NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE recipes (
  id             UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id  UUID    NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name           TEXT    NOT NULL,
  category_id    UUID    REFERENCES restaurant_categories(id) ON DELETE SET NULL,
  portions       INT     NOT NULL DEFAULT 1,
  cost_per_plate NUMERIC,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- restaurant_id denormalized for direct RLS (plan rule: restaurant_id on every table)
CREATE TABLE recipe_ingredients (
  id            UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID    NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  recipe_id     UUID    NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  product_id    UUID    NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  quantity      NUMERIC NOT NULL,
  unit_id       UUID    REFERENCES restaurant_units(id) ON DELETE SET NULL,
  role          TEXT    NOT NULL DEFAULT 'principal'
                  CHECK (role IN ('principal','acompañamiento')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE menu_items (
  id              UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id   UUID    NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  recipe_id       UUID    REFERENCES recipes(id) ON DELETE SET NULL,
  category_id     UUID    REFERENCES restaurant_categories(id) ON DELETE SET NULL,
  portion_type_id UUID    REFERENCES restaurant_portion_types(id) ON DELETE SET NULL,
  name            TEXT    NOT NULL,
  price           NUMERIC NOT NULL,
  description     TEXT,
  image_url       TEXT,
  allergens       TEXT[],
  prep_time       INT,
  tags            TEXT[],
  emoji           TEXT,
  story           TEXT,
  active          BOOLEAN NOT NULL DEFAULT true,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE orders (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  table_id      UUID NOT NULL REFERENCES tables(id) ON DELETE RESTRICT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  closed_at     TIMESTAMPTZ
);

-- restaurant_id denormalized for direct RLS
CREATE TABLE order_items (
  id                   UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id        UUID    NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  order_id             UUID    NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id         UUID    NOT NULL REFERENCES menu_items(id) ON DELETE RESTRICT,
  qty                  INT     NOT NULL DEFAULT 1 CHECK (qty > 0),
  status               TEXT    NOT NULL DEFAULT 'PENDIENTE'
                         CHECK (status IN ('PENDIENTE','EN_PREPARACION','LISTO','ENTREGADO','SIN_STOCK','CANCELADO')),
  special_price        NUMERIC,
  special_price_reason TEXT,
  picky_note           TEXT,
  allergy_note         TEXT,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- INVENTORY & SUPPLY -----------------------------------------
CREATE TABLE inventory (
  id            UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID    NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  product_id    UUID    NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  quantity      NUMERIC NOT NULL DEFAULT 0,
  min_stock     NUMERIC NOT NULL DEFAULT 0,
  type          TEXT    NOT NULL DEFAULT 'consumable'
                  CHECK (type IN ('consumable','tool','equipment')),
  condition     TEXT,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(restaurant_id, product_id)
);

CREATE TABLE providers (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  contact       TEXT,
  email         TEXT,
  address       TEXT,
  category      TEXT,
  status        TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE purchases (
  id            UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID    NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  provider_id   UUID    REFERENCES providers(id) ON DELETE SET NULL,
  product_id    UUID    NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  date          DATE    NOT NULL DEFAULT CURRENT_DATE,
  quantity      NUMERIC NOT NULL,
  unit_price    NUMERIC NOT NULL,
  total         NUMERIC NOT NULL,
  status        TEXT    NOT NULL DEFAULT 'pendiente'
                  CHECK (status IN ('pendiente','pagado','cancelado')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- FINANCIAL / AI / IMPORT ------------------------------------
CREATE TABLE cost_records (
  id            UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID    NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  label         TEXT    NOT NULL,
  amount        NUMERIC NOT NULL,
  category      TEXT    NOT NULL,
  date          DATE    NOT NULL DEFAULT CURRENT_DATE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE recommendations (
  id            UUID  PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID  NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  type          TEXT  NOT NULL CHECK (type IN ('reorder','shift','eod')),
  payload       JSONB NOT NULL DEFAULT '{}',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE import_templates (
  id             UUID  PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id  UUID  NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name           TEXT  NOT NULL,
  file_type      TEXT  NOT NULL CHECK (file_type IN ('cost_matrix','inventory','menu')),
  column_mapping JSONB NOT NULL DEFAULT '{}',
  parsing_rules  JSONB NOT NULL DEFAULT '{}',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE import_logs (
  id            UUID  PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID  NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  template_id   UUID  REFERENCES import_templates(id) ON DELETE SET NULL,
  file_name     TEXT  NOT NULL,
  rows_imported INT   NOT NULL DEFAULT 0,
  errors        JSONB NOT NULL DEFAULT '[]',
  imported_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- INDEXES ----------------------------------------------------
CREATE INDEX idx_user_profiles_restaurant         ON user_profiles(restaurant_id);
CREATE INDEX idx_restaurant_categories_restaurant ON restaurant_categories(restaurant_id);
CREATE INDEX idx_restaurant_categories_type       ON restaurant_categories(restaurant_id, entity_type);
CREATE INDEX idx_restaurant_units_restaurant      ON restaurant_units(restaurant_id);
CREATE INDEX idx_restaurant_portion_restaurant    ON restaurant_portion_types(restaurant_id);
CREATE INDEX idx_tables_restaurant                ON tables(restaurant_id);
CREATE INDEX idx_tables_status                    ON tables(restaurant_id, status);
CREATE INDEX idx_products_restaurant              ON products(restaurant_id);
CREATE INDEX idx_products_category                ON products(category_id);
CREATE INDEX idx_products_unit                    ON products(unit_id);
CREATE INDEX idx_recipes_restaurant               ON recipes(restaurant_id);
CREATE INDEX idx_recipes_category                 ON recipes(category_id);
CREATE INDEX idx_recipe_ing_restaurant            ON recipe_ingredients(restaurant_id);
CREATE INDEX idx_recipe_ing_recipe                ON recipe_ingredients(recipe_id);
CREATE INDEX idx_recipe_ing_product               ON recipe_ingredients(product_id);
CREATE INDEX idx_recipe_ing_unit                  ON recipe_ingredients(unit_id);
CREATE INDEX idx_menu_items_restaurant            ON menu_items(restaurant_id);
CREATE INDEX idx_menu_items_category              ON menu_items(category_id);
CREATE INDEX idx_menu_items_portion               ON menu_items(portion_type_id);
CREATE INDEX idx_menu_items_recipe                ON menu_items(recipe_id);
CREATE INDEX idx_menu_items_active                ON menu_items(restaurant_id, active);
CREATE INDEX idx_orders_restaurant                ON orders(restaurant_id);
CREATE INDEX idx_orders_table                     ON orders(table_id);
CREATE INDEX idx_orders_closed                    ON orders(restaurant_id, closed_at);
CREATE INDEX idx_order_items_restaurant           ON order_items(restaurant_id);
CREATE INDEX idx_order_items_order                ON order_items(order_id);
CREATE INDEX idx_order_items_menu_item            ON order_items(menu_item_id);
CREATE INDEX idx_order_items_status               ON order_items(restaurant_id, status);
CREATE INDEX idx_inventory_restaurant             ON inventory(restaurant_id);
CREATE INDEX idx_inventory_product                ON inventory(product_id);
CREATE INDEX idx_providers_restaurant             ON providers(restaurant_id);
CREATE INDEX idx_purchases_restaurant             ON purchases(restaurant_id);
CREATE INDEX idx_purchases_provider               ON purchases(provider_id);
CREATE INDEX idx_purchases_product                ON purchases(product_id);
CREATE INDEX idx_purchases_date                   ON purchases(restaurant_id, date);
CREATE INDEX idx_cost_records_restaurant          ON cost_records(restaurant_id);
CREATE INDEX idx_cost_records_date                ON cost_records(restaurant_id, date);
CREATE INDEX idx_recommendations_restaurant       ON recommendations(restaurant_id);
CREATE INDEX idx_recommendations_type             ON recommendations(restaurant_id, type);
CREATE INDEX idx_import_templates_restaurant      ON import_templates(restaurant_id);
CREATE INDEX idx_import_logs_restaurant           ON import_logs(restaurant_id);
CREATE INDEX idx_import_logs_template             ON import_logs(template_id);

-- RLS HELPER FUNCTIONS ---------------------------------------
-- SECURITY DEFINER: bypasses RLS on user_profiles to avoid
-- circular dependency (needed by all RLS policies below)
CREATE FUNCTION public.auth_restaurant_id()
RETURNS UUID LANGUAGE SQL SECURITY DEFINER STABLE
SET search_path = public AS $$
  SELECT restaurant_id FROM user_profiles WHERE id = auth.uid();
$$;

CREATE FUNCTION public.auth_role()
RETURNS TEXT LANGUAGE SQL SECURITY DEFINER STABLE
SET search_path = public AS $$
  SELECT role FROM user_profiles WHERE id = auth.uid();
$$;

REVOKE EXECUTE ON FUNCTION public.auth_restaurant_id() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.auth_role()          FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.auth_restaurant_id() TO authenticated;
GRANT  EXECUTE ON FUNCTION public.auth_role()          TO authenticated;

-- RLS --------------------------------------------------------
ALTER TABLE restaurants              ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles            ENABLE ROW LEVEL SECURITY;
ALTER TABLE restaurant_categories    ENABLE ROW LEVEL SECURITY;
ALTER TABLE restaurant_units         ENABLE ROW LEVEL SECURITY;
ALTER TABLE restaurant_portion_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE tables                   ENABLE ROW LEVEL SECURITY;
ALTER TABLE products                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE recipes                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE recipe_ingredients       ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_items               ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders                   ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items              ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory                ENABLE ROW LEVEL SECURITY;
ALTER TABLE providers                ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchases                ENABLE ROW LEVEL SECURITY;
ALTER TABLE cost_records             ENABLE ROW LEVEL SECURITY;
ALTER TABLE recommendations          ENABLE ROW LEVEL SECURITY;
ALTER TABLE import_templates         ENABLE ROW LEVEL SECURITY;
ALTER TABLE import_logs              ENABLE ROW LEVEL SECURITY;

-- POLICIES ---------------------------------------------------
CREATE POLICY "tenant_select" ON restaurants FOR SELECT TO authenticated
  USING (id = public.auth_restaurant_id());

-- own row always visible; managers see full team
CREATE POLICY "tenant_select" ON user_profiles FOR SELECT TO authenticated
  USING (
    id = (SELECT auth.uid())
    OR (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager')
  );

CREATE POLICY "tenant_select"  ON restaurant_categories FOR SELECT TO authenticated
  USING (restaurant_id = public.auth_restaurant_id());
CREATE POLICY "manager_insert" ON restaurant_categories FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');
CREATE POLICY "manager_update" ON restaurant_categories FOR UPDATE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager')
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');
CREATE POLICY "manager_delete" ON restaurant_categories FOR DELETE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');

CREATE POLICY "tenant_select"  ON restaurant_units FOR SELECT TO authenticated
  USING (restaurant_id = public.auth_restaurant_id());
CREATE POLICY "manager_insert" ON restaurant_units FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');
CREATE POLICY "manager_update" ON restaurant_units FOR UPDATE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager')
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');
CREATE POLICY "manager_delete" ON restaurant_units FOR DELETE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');

CREATE POLICY "tenant_select"  ON restaurant_portion_types FOR SELECT TO authenticated
  USING (restaurant_id = public.auth_restaurant_id());
CREATE POLICY "manager_insert" ON restaurant_portion_types FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');
CREATE POLICY "manager_update" ON restaurant_portion_types FOR UPDATE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager')
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');
CREATE POLICY "manager_delete" ON restaurant_portion_types FOR DELETE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');

CREATE POLICY "tenant_select"         ON tables FOR SELECT TO authenticated
  USING (restaurant_id = public.auth_restaurant_id());
CREATE POLICY "manager_waiter_insert" ON tables FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() IN ('manager','waiter'));
CREATE POLICY "manager_waiter_update" ON tables FOR UPDATE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() IN ('manager','waiter'))
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() IN ('manager','waiter'));
CREATE POLICY "manager_waiter_delete" ON tables FOR DELETE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() IN ('manager','waiter'));

CREATE POLICY "tenant_select"  ON products FOR SELECT TO authenticated
  USING (restaurant_id = public.auth_restaurant_id());
CREATE POLICY "manager_insert" ON products FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');
CREATE POLICY "manager_update" ON products FOR UPDATE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager')
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');
CREATE POLICY "manager_delete" ON products FOR DELETE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');

CREATE POLICY "tenant_select"  ON recipes FOR SELECT TO authenticated
  USING (restaurant_id = public.auth_restaurant_id());
CREATE POLICY "manager_insert" ON recipes FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');
CREATE POLICY "manager_update" ON recipes FOR UPDATE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager')
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');
CREATE POLICY "manager_delete" ON recipes FOR DELETE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');

CREATE POLICY "tenant_select"  ON recipe_ingredients FOR SELECT TO authenticated
  USING (restaurant_id = public.auth_restaurant_id());
CREATE POLICY "manager_insert" ON recipe_ingredients FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');
CREATE POLICY "manager_update" ON recipe_ingredients FOR UPDATE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager')
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');
CREATE POLICY "manager_delete" ON recipe_ingredients FOR DELETE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');

CREATE POLICY "tenant_select"  ON menu_items FOR SELECT TO authenticated
  USING (restaurant_id = public.auth_restaurant_id());
CREATE POLICY "manager_insert" ON menu_items FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');
CREATE POLICY "manager_update" ON menu_items FOR UPDATE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager')
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');
CREATE POLICY "manager_delete" ON menu_items FOR DELETE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');

CREATE POLICY "tenant_select"         ON orders FOR SELECT TO authenticated
  USING (restaurant_id = public.auth_restaurant_id());
CREATE POLICY "manager_waiter_insert" ON orders FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() IN ('manager','waiter'));
CREATE POLICY "manager_waiter_update" ON orders FOR UPDATE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() IN ('manager','waiter'))
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() IN ('manager','waiter'));
CREATE POLICY "manager_waiter_delete" ON orders FOR DELETE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() IN ('manager','waiter'));

CREATE POLICY "tenant_select"              ON order_items FOR SELECT TO authenticated
  USING (restaurant_id = public.auth_restaurant_id());
CREATE POLICY "waiter_insert"              ON order_items FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() IN ('manager','waiter'));
CREATE POLICY "chef_waiter_manager_update" ON order_items FOR UPDATE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() IN ('manager','waiter','chef'))
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() IN ('manager','waiter','chef'));
CREATE POLICY "manager_delete"             ON order_items FOR DELETE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');

CREATE POLICY "tenant_select"  ON inventory FOR SELECT TO authenticated
  USING (restaurant_id = public.auth_restaurant_id());
CREATE POLICY "manager_insert" ON inventory FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');
CREATE POLICY "manager_update" ON inventory FOR UPDATE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager')
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');
CREATE POLICY "manager_delete" ON inventory FOR DELETE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');

CREATE POLICY "tenant_select"  ON providers FOR SELECT TO authenticated
  USING (restaurant_id = public.auth_restaurant_id());
CREATE POLICY "manager_insert" ON providers FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');
CREATE POLICY "manager_update" ON providers FOR UPDATE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager')
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');
CREATE POLICY "manager_delete" ON providers FOR DELETE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');

CREATE POLICY "tenant_select"  ON purchases FOR SELECT TO authenticated
  USING (restaurant_id = public.auth_restaurant_id());
CREATE POLICY "manager_insert" ON purchases FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');
CREATE POLICY "manager_update" ON purchases FOR UPDATE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager')
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');
CREATE POLICY "manager_delete" ON purchases FOR DELETE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');

CREATE POLICY "tenant_select"  ON cost_records FOR SELECT TO authenticated
  USING (restaurant_id = public.auth_restaurant_id());
CREATE POLICY "manager_insert" ON cost_records FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');
CREATE POLICY "manager_update" ON cost_records FOR UPDATE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager')
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');
CREATE POLICY "manager_delete" ON cost_records FOR DELETE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');

-- Python service writes via service_role, frontend reads only
CREATE POLICY "tenant_select" ON recommendations FOR SELECT TO authenticated
  USING (restaurant_id = public.auth_restaurant_id());

CREATE POLICY "tenant_select"  ON import_templates FOR SELECT TO authenticated
  USING (restaurant_id = public.auth_restaurant_id());
CREATE POLICY "manager_insert" ON import_templates FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');
CREATE POLICY "manager_update" ON import_templates FOR UPDATE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager')
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');
CREATE POLICY "manager_delete" ON import_templates FOR DELETE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');

CREATE POLICY "tenant_select"  ON import_logs FOR SELECT TO authenticated
  USING (restaurant_id = public.auth_restaurant_id());
CREATE POLICY "manager_insert" ON import_logs FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');
CREATE POLICY "manager_update" ON import_logs FOR UPDATE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager')
  WITH CHECK (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');
CREATE POLICY "manager_delete" ON import_logs FOR DELETE TO authenticated
  USING (restaurant_id = public.auth_restaurant_id() AND public.auth_role() = 'manager');
