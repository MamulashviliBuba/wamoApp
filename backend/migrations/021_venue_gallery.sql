CREATE TABLE wamo.venue_photos (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 venue_id uuid NOT NULL REFERENCES wamo.venues(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 photo bytea NOT NULL CHECK(octet_length(photo) BETWEEN 1 AND 600000)
);
CREATE INDEX venue_gallery_order ON wamo.venue_photos(venue_id,created_at,id);
GRANT SELECT,INSERT,DELETE ON wamo.venue_photos TO wamo_app;
