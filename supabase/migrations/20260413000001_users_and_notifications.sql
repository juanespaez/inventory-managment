-- ============================================================
-- Phase 2: Users table (Python backend auth) + Notifications
-- Applied: 2026-04-13
-- ============================================================

-- BACKEND AUTH USERS -----------------------------------------
-- Separate from Supabase auth.users — used by the Python FastAPI backend
CREATE TABLE users (
    id            UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID    NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    username      TEXT    UNIQUE NOT NULL,
    password_hash TEXT    NOT NULL,
    role          TEXT    NOT NULL CHECK (role IN ('manager','waiter','chef')),
    display_name  TEXT    NOT NULL,
    active        BOOLEAN NOT NULL DEFAULT true,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_users_restaurant ON users(restaurant_id);
CREATE INDEX idx_users_username   ON users(username);

-- NOTIFICATIONS ----------------------------------------------
CREATE TABLE notifications (
    id            UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID    NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    type          TEXT    NOT NULL CHECK (type IN ('warning','error','info','success')),
    title         TEXT    NOT NULL,
    message       TEXT    NOT NULL,
    read          BOOLEAN NOT NULL DEFAULT false,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_notifications_restaurant ON notifications(restaurant_id);
CREATE INDEX idx_notifications_read       ON notifications(restaurant_id, read);
