CREATE TABLE wamo.ideas (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 venue_id uuid NOT NULL REFERENCES wamo.venues(id),
 title text NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 150),
 description text NOT NULL CHECK(length(trim(description)) BETWEEN 1 AND 3000),
 minutes integer NOT NULL CHECK(minutes BETWEEN 5 AND 1440),
 budget integer CHECK(budget BETWEEN 0 AND 100000),
 image text NOT NULL,
 published boolean NOT NULL DEFAULT false,
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ideas_by_venue ON wamo.ideas (venue_id);
GRANT SELECT,INSERT,UPDATE ON wamo.ideas TO wamo_app;
