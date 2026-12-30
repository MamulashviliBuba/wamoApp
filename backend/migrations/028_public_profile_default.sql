-- Existing private profiles keep their current visibility.
ALTER TABLE wamo.profiles ALTER COLUMN is_public SET DEFAULT true;
