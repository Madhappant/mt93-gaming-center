CREATE TABLE bookings (
  ref TEXT PRIMARY KEY,
  player TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  zone TEXT NOT NULL CHECK (zone IN ('pc','ps','vr')),
  game TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL,
  minute INTEGER NOT NULL,
  duration INTEGER NOT NULL CHECK (duration IN (30,60,120)),
  created_at INTEGER NOT NULL,
  cancelled_at INTEGER,
  request_id TEXT NOT NULL UNIQUE,
  cancel_key TEXT NOT NULL UNIQUE,
  book_sent INTEGER,
  cancel_sent INTEGER,
  next_attempt INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE INDEX by_slot ON bookings (date, zone, minute) WHERE cancelled_at IS NULL;
--> statement-breakpoint
CREATE INDEX pending_email ON bookings (next_attempt)
  WHERE book_sent IS NULL OR (cancelled_at IS NOT NULL AND cancel_sent IS NULL);
--> statement-breakpoint
CREATE TABLE traffic (
  client TEXT PRIMARY KEY,
  expires INTEGER NOT NULL,
  hits INTEGER NOT NULL
);
