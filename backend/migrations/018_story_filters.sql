ALTER TABLE wamo.stories ADD COLUMN venue_id uuid REFERENCES wamo.venues(id) ON DELETE SET NULL;
CREATE INDEX stories_venue ON wamo.stories(venue_id) WHERE venue_id IS NOT NULL;
CREATE TABLE wamo.story_saves(
 owner text NOT NULL, story uuid NOT NULL REFERENCES wamo.stories(id) ON DELETE CASCADE,
 PRIMARY KEY(owner,story)
);
CREATE TABLE wamo.story_follows(
 owner text NOT NULL, author text NOT NULL, PRIMARY KEY(owner,author), CHECK(owner<>author)
);
GRANT SELECT,INSERT,DELETE ON wamo.story_saves,wamo.story_follows TO wamo_app;
