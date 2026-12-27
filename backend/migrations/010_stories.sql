CREATE TABLE wamo.stories(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner text NOT NULL, pair uuid,
 audience text NOT NULL CHECK(audience IN ('private','pair','public')),
 body text NOT NULL, photo bytea, created timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX story_owner ON wamo.stories(owner,created DESC);
CREATE INDEX story_recent ON wamo.stories(created DESC);
CREATE TABLE wamo.reactions(
 story uuid REFERENCES wamo.stories ON DELETE CASCADE, owner text NOT NULL, PRIMARY KEY(story,owner)
);
CREATE TABLE wamo.replies(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), story uuid NOT NULL REFERENCES wamo.stories ON DELETE CASCADE,
 owner text NOT NULL, body text NOT NULL, created timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX replies_story ON wamo.replies(story,created);
CREATE TABLE wamo.suggestions(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner text NOT NULL, name text NOT NULL, address text NOT NULL,
 contact text NOT NULL, created timestamptz NOT NULL DEFAULT now(), status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','declined'))
);
GRANT SELECT,INSERT,DELETE ON wamo.stories,wamo.reactions,wamo.replies TO wamo_app;
GRANT SELECT,INSERT,UPDATE ON wamo.suggestions TO wamo_app;
