ALTER TABLE wamo.venues ADD COLUMN weather_suitability text[]
 CHECK (weather_suitability <@ ARRAY['rain','sun','wind','snow']::text[]);
