CREATE SCHEMA wamo;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
CREATE TABLE wamo.venues (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 150),
 city text NOT NULL, address text NOT NULL, category text NOT NULL,
 source text NOT NULL CHECK(source LIKE 'https://%'),
 checked_on date NOT NULL DEFAULT current_date,
 published boolean NOT NULL DEFAULT false,
 outreach text NOT NULL DEFAULT 'uncontacted' CHECK(outreach IN ('uncontacted','contacted','declined','partner','removed')),
 agreement text NOT NULL DEFAULT '',
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(outreach <> 'partner' OR length(trim(agreement))>0),
 CHECK(outreach <> 'removed' OR NOT published),
 UNIQUE(name,city,address)
);
CREATE TABLE wamo.offers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 venue_id uuid NOT NULL REFERENCES wamo.venues(id),
 title text NOT NULL, terms text NOT NULL,
 discount smallint NOT NULL CHECK(discount BETWEEN 1 AND 100),
 approval text NOT NULL CHECK(length(trim(approval))>0),
 starts_on date NOT NULL, ends_on date NOT NULL CHECK(ends_on>=starts_on),
 active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON wamo.offers(venue_id) WHERE active;
CREATE FUNCTION wamo.revoke_offers() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.outreach <> 'partner' OR NOT NEW.published OR OLD.agreement <> NEW.agreement THEN
  UPDATE wamo.offers SET active=false WHERE venue_id=NEW.id AND active;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER venue_changes AFTER UPDATE ON wamo.venues FOR EACH ROW EXECUTE FUNCTION wamo.revoke_offers();
CREATE VIEW wamo.directory AS
 SELECT v.id,v.name,v.city,v.address,v.category,v.source,v.checked_on,v.outreach='partner' AS partner,
 COALESCE((SELECT json_agg(json_build_object('id',o.id,'title',o.title,'terms',o.terms,'discount',o.discount,'starts_on',o.starts_on,'ends_on',o.ends_on) ORDER BY o.created_at DESC)
 FROM wamo.offers o WHERE v.outreach='partner' AND o.venue_id=v.id AND o.active
 AND (now() AT TIME ZONE 'Asia/Tbilisi')::date BETWEEN o.starts_on AND o.ends_on),'[]'::json) AS offers
 FROM wamo.venues v WHERE v.published AND v.outreach<>'removed';
GRANT USAGE ON SCHEMA wamo TO wamo_app;
GRANT SELECT,INSERT,UPDATE ON wamo.venues,wamo.offers TO wamo_app;
GRANT SELECT ON wamo.directory TO wamo_app;
