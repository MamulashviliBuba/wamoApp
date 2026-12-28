ALTER TABLE wamo.venues
 ADD COLUMN created_at timestamptz,
 ADD COLUMN popularity_count integer CHECK(popularity_count >= 0),
 ADD COLUMN rating double precision CHECK(rating BETWEEN 0 AND 5),
 ADD COLUMN price_for_two double precision CHECK(price_for_two >= 0),
 ADD COLUMN latitude double precision CHECK(latitude BETWEEN -90 AND 90),
 ADD COLUMN longitude double precision CHECK(longitude BETWEEN -180 AND 180),
 ADD CONSTRAINT venue_coordinates_pair CHECK((latitude IS NULL) = (longitude IS NULL));

ALTER TABLE wamo.venues ALTER COLUMN created_at SET DEFAULT now();
