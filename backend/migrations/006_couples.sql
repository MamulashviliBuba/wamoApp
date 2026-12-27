CREATE TABLE wamo.invites (
 owner text PRIMARY KEY, target text NOT NULL, digest text UNIQUE NOT NULL,
 expires timestamptz NOT NULL
);
CREATE TABLE wamo.members (
 owner text PRIMARY KEY, pair uuid NOT NULL, label text NOT NULL,
 UNIQUE(owner,pair)
);
CREATE INDEX members_by_pair ON wamo.members(pair);
CREATE TABLE wamo.shared_dates (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), pair uuid NOT NULL,
 author text NOT NULL, version integer NOT NULL DEFAULT 1, plan jsonb NOT NULL,
 FOREIGN KEY(author,pair) REFERENCES wamo.members(owner,pair) ON DELETE CASCADE
);
CREATE INDEX dates_by_pair ON wamo.shared_dates(pair);
GRANT SELECT,INSERT,UPDATE,DELETE ON wamo.invites,wamo.members,wamo.shared_dates TO wamo_app;
