ALTER TABLE wamo.ideas ADD COLUMN stops jsonb, ADD COLUMN guide jsonb NOT NULL DEFAULT '{}';
UPDATE wamo.ideas SET stops=jsonb_build_array(jsonb_build_object(
 'venue_id',venue_id,'activity',description,'minutes',minutes,'budget',budget,'travel',0));
ALTER TABLE wamo.ideas ALTER COLUMN stops SET NOT NULL,
 ADD CHECK(jsonb_typeof(stops)='array' AND jsonb_array_length(stops) BETWEEN 1 AND 20);
CREATE VIEW wamo.public_dates AS
 SELECT i.id,i.venue_id,i.title,i.description,i.minutes,i.budget,i.image,i.stops,i.guide,i.updated_at,octet_length(i.photo) photo_size
 FROM wamo.ideas i WHERE i.published AND NOT EXISTS(
 SELECT 1 FROM jsonb_array_elements(i.stops) s WHERE NOT EXISTS(
 SELECT 1 FROM wamo.directory d WHERE d.id=(s->>'venue_id')::uuid));
GRANT SELECT ON wamo.public_dates TO wamo_app;
