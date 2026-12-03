CREATE TABLE IF NOT EXISTS clinics (
  id text PRIMARY KEY,
  slug text UNIQUE NOT NULL,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS accounts (
  id text PRIMARY KEY,
  clinic_id text NOT NULL REFERENCES clinics(id),
  email text UNIQUE NOT NULL,
  name text NOT NULL,
  password_hash text NOT NULL
);
CREATE TABLE IF NOT EXISTS clinic_state (
  clinic_id text PRIMARY KEY REFERENCES clinics(id),
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  data jsonb NOT NULL CHECK (jsonb_typeof(data) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  account_id text NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions (expires_at);
CREATE TABLE IF NOT EXISTS share_links (
  token_hash text PRIMARY KEY,
  clinic_id text NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  access_id text NOT NULL,
  authorization_version text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE accounts ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'Administrador';
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS employee_id text;
CREATE UNIQUE INDEX IF NOT EXISTS accounts_employee_idx ON accounts(clinic_id,employee_id) WHERE employee_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS account_invites (
  token_hash text PRIMARY KEY,
  clinic_id text NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  role text NOT NULL,
  target_id text NOT NULL,
  email text NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS payment_intents (
  id text PRIMARY KEY,
  clinic_id text NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  order_id text NOT NULL,
  amount_cents bigint NOT NULL CHECK (amount_cents > 0),
  checkout_url text,
  reference text UNIQUE,
  approved_at timestamptz,
  expires_at timestamptz NOT NULL,
  UNIQUE(clinic_id,order_id)
);
