CREATE TABLE wamo.profiles (
 owner text PRIMARY KEY,
 version integer NOT NULL DEFAULT 1,
 data jsonb NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT,INSERT,UPDATE ON wamo.profiles TO wamo_app;
