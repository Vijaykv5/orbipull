CREATE TABLE wallets (
  address text PRIMARY KEY CHECK (address ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  roll_count integer NOT NULL DEFAULT 0 CHECK (roll_count >= 0)
);
CREATE TABLE login_challenges (
  nonce uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  address text NOT NULL,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '5 minutes'
);
CREATE INDEX challenge_expiry ON login_challenges(expires_at);
CREATE TABLE wallet_sessions (
  token_hash text PRIMARY KEY,
  address text NOT NULL REFERENCES wallets,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '24 hours'
);
CREATE INDEX session_expiry ON wallet_sessions(expires_at);
CREATE TABLE draws (
  ticket bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  address text NOT NULL REFERENCES wallets,
  request_id uuid NOT NULL,
  roll integer NOT NULL CHECK (roll > 0),
  round integer NOT NULL CHECK (round >= 0),
  prize text NOT NULL CHECK (length(prize)>0),
  color text NOT NULL CHECK (length(color)>0),
  drawn_at timestamptz NOT NULL,
  UNIQUE (address,request_id),
  UNIQUE (address,roll),
  UNIQUE (address,round,ticket)
);
CREATE TABLE round_results (
  address text NOT NULL,
  round integer NOT NULL,
  ticket bigint NOT NULL,
  selected_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(address,round),
  FOREIGN KEY(address,round,ticket) REFERENCES draws(address,round,ticket)
);
