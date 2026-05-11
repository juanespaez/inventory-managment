CREATE TABLE inventory_lots (
  id                 UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id      UUID        NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  product_id         UUID        NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  source_purchase_id UUID        REFERENCES purchases(id) ON DELETE SET NULL,
  quantity_remaining NUMERIC     NOT NULL DEFAULT 0 CHECK (quantity_remaining >= 0),
  unit_cost          NUMERIC     NOT NULL DEFAULT 0,
  location           TEXT        NOT NULL DEFAULT 'vault' CHECK (location IN ('vault', 'process')),
  received_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_inventory_lots_restaurant ON inventory_lots(restaurant_id);
CREATE INDEX idx_inventory_lots_product    ON inventory_lots(restaurant_id, product_id);
CREATE INDEX idx_inventory_lots_fifo       ON inventory_lots(restaurant_id, product_id, received_at)
  WHERE quantity_remaining > 0;
