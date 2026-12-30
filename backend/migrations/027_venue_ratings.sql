CREATE TABLE wamo.venue_ratings (
 venue_id uuid NOT NULL REFERENCES wamo.venues(id) ON DELETE CASCADE,
 owner text NOT NULL,
 stars smallint NOT NULL CHECK (stars BETWEEN 1 AND 5),
 PRIMARY KEY (venue_id,owner)
);
GRANT SELECT,INSERT,UPDATE,DELETE ON wamo.venue_ratings TO wamo_app;

-- Only carry forward scores that can be attributed to a single venue.
WITH visits AS (
 SELECT p.owner,d,
  CASE jsonb_array_length(CASE WHEN jsonb_typeof(d->'stops')='array' THEN d->'stops' ELSE '[]'::jsonb END)
   WHEN 1 THEN d#>>'{stops,0,venue_id}' WHEN 0 THEN d->>'key' END AS venue
 FROM wamo.profiles p CROSS JOIN LATERAL jsonb_array_elements(
  CASE WHEN jsonb_typeof(data->'dates')='array' THEN data->'dates' ELSE '[]'::jsonb END
 ) AS d
 WHERE d->>'done'='true' AND d->>'rating' ~ '^[1-5]$'
)
INSERT INTO wamo.venue_ratings(venue_id,owner,stars)
SELECT DISTINCT ON (v.id,visits.owner) v.id,visits.owner,(d->>'rating')::smallint
FROM visits JOIN wamo.venues v ON v.id::text=visits.venue
ORDER BY v.id,visits.owner,d->>'when' DESC;
