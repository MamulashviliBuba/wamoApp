CREATE TABLE wamo.incognito_progress (
 owner text NOT NULL,
 idea_id uuid NOT NULL REFERENCES wamo.ideas(id) ON DELETE CASCADE,
 revision timestamptz NOT NULL,
 revealed integer NOT NULL CHECK(revealed BETWEEN 1 AND 20),
 PRIMARY KEY(owner,idea_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON wamo.incognito_progress TO wamo_app;
