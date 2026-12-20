-- Existing tickets reserved a single station. No data is rewritten.
ALTER TABLE bookings ADD COLUMN stations INTEGER NOT NULL DEFAULT 1
  CHECK (stations = 1 OR (stations = 2 AND zone = 'pc'));
