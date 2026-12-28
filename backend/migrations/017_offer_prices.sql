ALTER TABLE wamo.offers
 ADD COLUMN original_price_for_two numeric(12,2),
 ADD COLUMN sale_price_for_two numeric(12,2),
 ADD CONSTRAINT offer_price_pair CHECK (
  (original_price_for_two IS NULL AND sale_price_for_two IS NULL) OR
  (original_price_for_two IS NOT NULL AND sale_price_for_two IS NOT NULL
   AND original_price_for_two > 0 AND original_price_for_two <= 1000000000
   AND sale_price_for_two >= 0 AND sale_price_for_two < original_price_for_two
   AND sale_price_for_two = round(original_price_for_two * (100 - discount) / 100, 2))
 );

CREATE OR REPLACE VIEW wamo.directory AS
 SELECT v.id,v.name,v.city,v.address,v.category,v.source,v.checked_on,v.outreach='partner' AS partner,
 COALESCE((SELECT json_agg(json_build_object('id',o.id,'title',o.title,'terms',o.terms,'discount',o.discount,'starts_on',o.starts_on,'ends_on',o.ends_on,
  'original_price_for_two',o.original_price_for_two,'sale_price_for_two',o.sale_price_for_two) ORDER BY o.created_at DESC)
 FROM wamo.offers o WHERE v.outreach='partner' AND o.venue_id=v.id AND o.active
 AND (now() AT TIME ZONE 'Asia/Tbilisi')::date BETWEEN o.starts_on AND o.ends_on),'[]'::json) AS offers
 FROM wamo.venues v WHERE v.published AND v.outreach<>'removed';
