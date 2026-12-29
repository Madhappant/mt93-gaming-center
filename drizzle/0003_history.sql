-- Keep a minimal schedule history. No names, numbers, access keys or queue data.
CREATE TABLE booking_events (
  id INTEGER PRIMARY KEY,
  booking_ref TEXT NOT NULL REFERENCES bookings(ref) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('created','moved','cancelled','snapshot')),
  date TEXT NOT NULL,
  minute INTEGER NOT NULL,
  duration INTEGER NOT NULL,
  revision INTEGER NOT NULL,
  occurred_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX booking_history ON booking_events(booking_ref,id DESC);
--> statement-breakpoint
-- Older time changes are unknown. Record the observed state at migration time.
INSERT INTO booking_events(booking_ref,kind,date,minute,duration,revision,occurred_at)
  SELECT ref,CASE WHEN cancelled_at IS NULL THEN 'snapshot' ELSE 'cancelled' END,
    date,minute,duration,revision,COALESCE(cancelled_at,CAST(strftime('%s','now') AS INTEGER)*1000)
  FROM bookings;
--> statement-breakpoint
CREATE TRIGGER booking_guard_insert
BEFORE INSERT ON bookings
WHEN NEW.cancelled_at IS NULL
BEGIN
  SELECT CASE WHEN NEW.zone NOT IN ('pc','ps') OR NEW.stations NOT IN (1,2)
    OR (NEW.zone='ps' AND NEW.stations<>1) OR NEW.duration NOT IN (30,60,120)
    OR typeof(NEW.minute)<>'integer' OR NEW.minute%30<>0 OR NEW.minute<600
    OR NEW.minute+NEW.duration>1380 OR length(NEW.date)<>10 OR date(NEW.date,'+0 days') IS NOT NEW.date
    THEN RAISE(ABORT,'CHECK booking time or setup') END;
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM (SELECT 0 AS delta UNION ALL SELECT 30 UNION ALL SELECT 60 UNION ALL SELECT 90) part
    WHERE part.delta<NEW.duration AND NEW.stations+(
      SELECT COALESCE(SUM(b.stations),0) FROM bookings b
      WHERE b.date=NEW.date AND b.zone=NEW.zone AND b.cancelled_at IS NULL
        AND b.minute<=NEW.minute+part.delta AND b.minute+b.duration>NEW.minute+part.delta
    )>CASE NEW.zone WHEN 'pc' THEN 2 ELSE 1 END
  ) THEN RAISE(ABORT,'CHECK booking capacity') END;
END;
--> statement-breakpoint
CREATE TRIGGER booking_guard_update
BEFORE UPDATE OF date, minute, duration, zone, stations, cancelled_at ON bookings
WHEN NEW.cancelled_at IS NULL
BEGIN
  SELECT CASE WHEN NEW.zone NOT IN ('pc','ps') OR NEW.stations NOT IN (1,2)
    OR (NEW.zone='ps' AND NEW.stations<>1) OR NEW.duration NOT IN (30,60,120)
    OR typeof(NEW.minute)<>'integer' OR NEW.minute%30<>0 OR NEW.minute<600
    OR NEW.minute+NEW.duration>1380 OR length(NEW.date)<>10 OR date(NEW.date,'+0 days') IS NOT NEW.date
    THEN RAISE(ABORT,'CHECK booking time or setup') END;
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM (SELECT 0 AS delta UNION ALL SELECT 30 UNION ALL SELECT 60 UNION ALL SELECT 90) part
    WHERE part.delta<NEW.duration AND NEW.stations+(
      SELECT COALESCE(SUM(b.stations),0) FROM bookings b
      WHERE b.date=NEW.date AND b.zone=NEW.zone AND b.cancelled_at IS NULL
        AND b.ref<>OLD.ref AND b.minute<=NEW.minute+part.delta AND b.minute+b.duration>NEW.minute+part.delta
    )>CASE NEW.zone WHEN 'pc' THEN 2 ELSE 1 END
  ) THEN RAISE(ABORT,'CHECK booking capacity') END;
END;
--> statement-breakpoint
CREATE TRIGGER record_booking AFTER INSERT ON bookings
BEGIN
  INSERT INTO booking_events(booking_ref,kind,date,minute,duration,revision,occurred_at)
    VALUES(NEW.ref,'created',NEW.date,NEW.minute,NEW.duration,NEW.revision,NEW.created_at);
END;
--> statement-breakpoint
CREATE TRIGGER record_booking_change AFTER UPDATE OF date,minute,duration,cancelled_at ON bookings
WHEN OLD.cancelled_at IS NULL AND (NEW.cancelled_at IS NOT NULL OR
  OLD.date<>NEW.date OR OLD.minute<>NEW.minute OR OLD.duration<>NEW.duration)
BEGIN
  INSERT INTO booking_events(booking_ref,kind,date,minute,duration,revision,occurred_at)
    VALUES(NEW.ref,CASE WHEN NEW.cancelled_at IS NULL THEN 'moved' ELSE 'cancelled' END,
      NEW.date,NEW.minute,NEW.duration,NEW.revision,COALESCE(NEW.cancelled_at,CAST(strftime('%s','now') AS INTEGER)*1000));
END;
